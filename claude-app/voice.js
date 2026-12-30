// On-device voice input. This file records from the microphone; voice-worker.js
// turns the audio into text. The sound never leaves the device.
const flag = v => { try { if (v === undefined) return localStorage.getItem('bigModel'); localStorage.setItem('bigModel', v); } catch (e) {} };
// 'trying' left over from an earlier visit means the page died while starting the big model
const useBig = flag() !== 'trying' && flag() !== 'no';
export const megabytes = useBig ? 145 : 57;
let worker = null, ready = null, onText = null, onFail = null;

// Downloads and starts the model once. onProgress gets 0 to 1.
export function load(onProgress) {
  if (ready) return ready;
  ready = new Promise((ok, bad) => {
    worker = new Worker(new URL('voice-worker.js', import.meta.url), { type: 'module' });
    const fail = e => { bad(e); if (onFail) onFail(e); };
    worker.onerror = e => fail(new Error(e.message || 'voice worker did not start'));
    worker.onmessage = ({ data }) => {
      if (data.flag) flag(data.flag);
      else if ('progress' in data) onProgress(data.progress);
      else if (data.ready) ok();
      else if (data.error) fail(new Error(data.error));
      else if ('text' in data && onText) onText(data.text);
    };
    worker.postMessage({ load: true, big: useBig });
  });
  ready.catch(() => { ready = null; if (worker) worker.terminate(); });
  return ready;
}

// audio: Float32Array at 16 kHz
export const transcribe = audio => new Promise((ok, bad) => { onText = ok; onFail = bad; worker.postMessage({ audio }, [audio.buffer]); });

export function to16k(chunks, rate) {
  const n = chunks.reduce((s, c) => s + c.length, 0), all = new Float32Array(n);
  let at = 0;
  for (const c of chunks) { all.set(c, at); at += c.length; }
  // low-pass below 8 kHz, then resample, so that crisp sounds such as k, t and s stay clear
  const step = rate / 16000, out = new Float32Array(Math.floor(n / step));
  const cut = Math.min(1, .95 / step), half = Math.ceil(16 * Math.max(1, step));
  let peak = 0;
  for (let i = 0; i < out.length; i++) {
    const mid = i * step;
    let s = 0;
    for (let j = Math.max(0, Math.ceil(mid - half)); j <= Math.min(n - 1, mid + half); j++) {
      const d = j - mid, x = Math.PI * d * cut;
      s += all[j] * (Math.abs(x) < 1e-6 ? 1 : Math.sin(x) / x) * (.5 + .5 * Math.cos(Math.PI * d / half));
    }
    out[i] = s * cut; peak = Math.max(peak, Math.abs(out[i]));
  }
  if (peak > .001) for (let i = 0; i < out.length; i++) out[i] *= Math.min(20, .7 / peak);
  // a trace of noise, so that digital silence can't upset the model
  for (let i = 0; i < out.length; i++) out[i] += (Math.random() - .5) * .002;
  return out;
}

// Call straight from a tap. Resolves to a recorder: {stop(), result}, where result
// is a promise for 16 kHz audio, or null when nobody spoke.
export async function record(ctx) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  let finish;
  const result = new Promise(r => finish = r), chunks = [];
  await Promise.race([ctx.resume().catch(() => {}), new Promise(r => setTimeout(r, 500))]);
  const src = ctx.createMediaStreamSource(stream);
  let node, old = null;
  try {
    await ctx.audioWorklet.addModule(new URL('recorder.js', import.meta.url));
    node = new AudioWorkletNode(ctx, 'recorder');
  } catch (e) { node = old = ctx.createScriptProcessor(4096, 1, 1); }
  const chunkSec = 4096 / ctx.sampleRate;
  let floor = 1, loud = 0, spoke = 0, quiet = 0, time = 0, over = false;
  const stop = () => {
    if (over) return;
    over = true; clearTimeout(guard);
    if (old) old.onaudioprocess = null; else node.port.onmessage = null;
    src.disconnect(); node.disconnect();
    stream.getTracks().forEach(t => t.stop());
    const rate = ctx.sampleRate; ctx.close().catch(() => {});
    finish(!chunks.length || loud < .002 ? null : to16k(chunks, rate));
  };
  const guard = setTimeout(stop, 25000);
  const take = d => {
    chunks.push(d);
    let s = 0;
    for (let i = 0; i < d.length; i++) s += d[i] * d[i];
    const rms = Math.sqrt(s / d.length);
    time += chunkSec; loud = Math.max(loud, rms);
    if (rms > 1e-5) floor = Math.min(floor * 1.01, rms);
    if (rms > Math.max(.004, floor * 3, loud * .12)) { spoke += chunkSec; quiet = 0; } else quiet += chunkSec;
    if ((spoke > .25 && quiet > 1.5) || (spoke <= .25 && time > 9) || time > 20) stop();
  };
  if (old) old.onaudioprocess = e => take(new Float32Array(e.inputBuffer.getChannelData(0)));
  else node.port.onmessage = e => take(e.data);
  src.connect(node); node.connect(ctx.destination);
  return { stop, result };
}
