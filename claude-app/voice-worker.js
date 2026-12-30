// Background worker for voice.js: turns recorded audio into text on this device.
// It runs apart from the page so that loading the model can't disturb the recording.
// Main model: Parakeet TDT-CTC 110M by NVIDIA NeMo and Suno (CTC head, converted to int8 by
// the sherpa-onnx project), split into big0-4.ort.
// Backup for phones without the memory for it: Moonshine tiny (model-license.txt).
const WASM = ['ort.wasm', 13479978];
const BIG = [0, 1, 2, 3, 4].map(i => ['big' + i + '.ort', i < 4 ? 30000000 : 11652171]);
const SMALL = [['encoder.ort', 13281600], ['decoder.ort', 30412256]];
const LAYERS = 6, HEADS = 8, DIM = 36, START = 1, END = 2;
let engine = null;
let useBig = true;

async function fetchFile(name, onBytes) {
  const url = new URL(name, import.meta.url).href;
  let cache = null, r = null;
  try { cache = await caches.open('voice-1'); r = await cache.match(url); } catch (e) {}
  if (!r) {
    r = await fetch(url);
    if (!r.ok) throw new Error('download ' + r.status);
    if (cache) cache.put(url, r.clone()).catch(() => {});
  }
  const parts = [], reader = r.body.getReader();
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); size += value.length; onBytes(value.length);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

// Downloads and starts the model once. onProgress gets 0 to 1.
function load(onProgress) {
  if (engine) return engine;
  let got = 0;
  const TOTAL = [WASM, ...(useBig ? BIG : SMALL)].reduce((n, f) => n + f[1], 0);
  const step = n => { got += n; onProgress(Math.min(1, got / TOTAL)); };
  engine = (async () => {
    const json = n => fetch(new URL(n, import.meta.url)).then(r => r.json());
    const [ort, tokens] = await Promise.all([import('./ort.js'), json(useBig ? 'tokens-big.json' : 'tokens.json')]);
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmBinary = (await fetchFile(WASM[0], step)).buffer;
    const opt = { executionProviders: ['wasm'] };
    if (useBig) {
      let all = new Uint8Array(BIG.reduce((n, f) => n + f[1], 0)), at = 0;
      for (const f of BIG) { const part = await fetchFile(f[0], step); all.set(part, at); at += part.length; }
      postMessage({ flag: 'trying' });
      try {
        const big = await ort.InferenceSession.create(all, { ...opt, enableCpuMemArena: false });
        postMessage({ flag: 'ok' });
        return { ort, tokens, big };
      } catch (e) { postMessage({ flag: 'no' }); throw new Error('larger voice model did not start; reload to use the smaller one. ' + e.message); }
    }
    const encoder = await ort.InferenceSession.create(await fetchFile(SMALL[0][0], step), opt);
    const decoder = await ort.InferenceSession.create(await fetchFile(SMALL[1][0], step), opt);
    return { ort, tokens, encoder, decoder };
  })();
  engine.catch(() => { engine = null; });
  return engine;
}

// tokens.json holds each token's bytes in base64
function toText(ids, tokens) {
  const bytes = [];
  for (const i of ids) {
    const t = atob(tokens[i] || '');
    if (!/^<.+>$/.test(t)) for (const c of t) bytes.push(c.charCodeAt(0));
  }
  return new TextDecoder().decode(new Uint8Array(bytes)).replace(/▁/g, ' ').trim();
}

// Log-mel features as NeMo makes them: 80 bands, 25 ms Hann window, 10 ms step,
// 512-point FFT, each band normalised over the clip.
const MEL = 80, FFT = 512, HOP = 160, WIN = 400;
let bank = null;
function melBank() {
  const hz = m => m < 15 ? m * 200 / 3 : 1000 * Math.exp((m - 15) * Math.log(6.4) / 27);
  const top = 15 + Math.log(8) / Math.log(6.4) * 27;
  const pt = Array.from({ length: MEL + 2 }, (_, i) => hz(top * i / (MEL + 1)));
  return Array.from({ length: MEL }, (_, m) => {
    const [a, b, c] = pt.slice(m, m + 3), w = [];
    for (let k = 0; k <= FFT / 2; k++) {
      const f = k * 16000 / FFT, v = Math.min((f - a) / (b - a), (c - f) / (c - b));
      if (v > 0) w.push([k, v * 2 / (c - a)]);
    }
    return w;
  });
}
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1;
    for (let k = 0; k < h; k++) {
      const c = Math.cos(2 * Math.PI * k / len), s = -Math.sin(2 * Math.PI * k / len);
      for (let i = k; i < n; i += len) {
        const x = re[i + h] * c - im[i + h] * s, y = re[i + h] * s + im[i + h] * c;
        re[i + h] = re[i] - x; im[i + h] = im[i] - y; re[i] += x; im[i] += y;
      }
    }
  }
}
function features(x) {
  bank = bank || melBank();
  const T = Math.floor(x.length / HOP) + 1, out = new Float32Array(MEL * T);
  const pre = i => i < 0 || i >= x.length ? 0 : i ? x[i] - .97 * x[i - 1] : x[0];
  for (let t = 0; t < T; t++) {
    const re = new Float64Array(FFT), im = new Float64Array(FFT), from = t * HOP - WIN / 2;
    for (let i = 0; i < WIN; i++) re[i] = pre(from + i) * (.5 - .5 * Math.cos(2 * Math.PI * i / (WIN - 1)));
    fft(re, im);
    for (let m = 0; m < MEL; m++) {
      let e = 0;
      for (const [k, w] of bank[m]) e += w * (re[k] * re[k] + im[k] * im[k]);
      out[m * T + t] = Math.log(e + 2 ** -24);
    }
  }
  for (let m = 0; m < MEL; m++) {
    const r = out.subarray(m * T, (m + 1) * T);
    let mean = 0, v = 0;
    for (const a of r) mean += a / T;
    for (const a of r) v += (a - mean) * (a - mean);
    const sd = Math.sqrt(v / Math.max(1, T - 1)) + 1e-5;
    for (let t = 0; t < T; t++) r[t] = (r[t] - mean) / sd;
  }
  return { data: out, frames: T };
}
async function bigText(ort, session, tokens, audio) {
  const f = features(audio), names = session.inputNames;
  const out = await session.run({
    [names[0]]: new ort.Tensor('float32', f.data, [1, MEL, f.frames]),
    [names[1]]: new ort.Tensor('int64', BigInt64Array.of(BigInt(f.frames)), [1]) });
  const { data, dims } = out[session.outputNames[0]], V = dims[2], blank = V - 1;
  let last = blank, text = '';
  for (let t = 0; t < dims[1]; t++) {
    let best = 0;
    for (let i = 1; i < V; i++) if (data[t * V + i] > data[t * V + best]) best = i;
    if (best !== last && best !== blank && !/^<.*>$/.test(tokens[best])) text += tokens[best];
    last = best;
  }
  return text.replace(/▁/g, ' ').trim();
}

// audio: Float32Array at 16 kHz
async function transcribe(audio) {
  const { ort, tokens, encoder, decoder, big } = await engine;
  if (big) return bigText(ort, big, tokens, audio);
  const ones = n => new ort.Tensor('int64', new BigInt64Array(n).fill(1n), [1, n]);
  const { last_hidden_state: hidden } = await encoder.run({
    input_values: new ort.Tensor('float32', audio, [1, audio.length]), attention_mask: ones(audio.length) });
  const mask = ones(hidden.dims[1]), past = {}, ids = [];
  for (let l = 0; l < LAYERS; l++) for (const a of ['decoder', 'encoder']) for (const b of ['key', 'value'])
    past[`past_key_values.${l}.${a}.${b}`] = new ort.Tensor('float32', new Float32Array(0), [1, HEADS, 0, DIM]);
  let next = START;
  const max = Math.ceil(audio.length / 16000 * 6.5) + 6;
  for (let n = 0; n < max; n++) {
    const out = await decoder.run({ ...past, encoder_hidden_states: hidden, encoder_attention_mask: mask,
      input_ids: new ort.Tensor('int64', BigInt64Array.of(BigInt(next)), [1, 1]),
      use_cache_branch: new ort.Tensor('bool', [n > 0], [1]) });
    const all = out.logits.data, row = all.subarray(all.length - 32768);
    next = 0;
    for (let i = 1; i < row.length; i++) if (row[i] > row[next]) next = i;
    if (next === END) break;
    ids.push(next);
    for (const k in out) if (k.startsWith('present.') && (n === 0 || k.includes('.decoder.')))
      past[k.replace('present', 'past_key_values')] = out[k];
  }
  return toText(ids, tokens);
}


self.onmessage = async ({ data }) => {
  try {
    if (data.load) { useBig = data.big; let last = -1;
      await load(p => { const v = Math.floor(p * 100); if (v !== last) postMessage({ progress: (last = v) / 100 }); });
      postMessage({ ready: true });
    } else postMessage({ text: await transcribe(data.audio) });
  } catch (e) { postMessage({ error: String(e && e.message || e) }); }
};
