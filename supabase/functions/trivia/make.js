// Makes quiz questions on the spot from tables of facts, so that there are far more than anyone could write out.
// Each maker returns [question, right answer, [three wrong ones], fact].
const any = (l, rnd) => l[Math.floor(rnd() * l.length)];
const some = (l, n, rnd) => { const c = [...l], out = []; while (out.length < n && c.length) out.push(c.splice(Math.floor(rnd() * c.length), 1)[0]); return out; };
const others = (o, k, rnd) => any(Object.keys(o).filter(x => x !== k), rnd);

// Stations on one line only
const LINE = {
  'North South Line': 'Yishun,Khatib,Sembawang,Canberra,Admiralty,Marsiling,Kranji,Yew Tee,Bukit Gombak,Novena,Somerset,Braddell,Toa Payoh',
  'East West Line': 'Bedok,Simei,Eunos,Kembangan,Aljunied,Kallang,Lavender,Tanjong Pagar,Tiong Bahru,Redhill,Queenstown,Commonwealth,Dover,Chinese Garden,Lakeside,Joo Koon',
  'North East Line': 'Farrer Park,Boon Keng,Potong Pasir,Woodleigh,Kovan,Buangkok,Clarke Quay',
  'Circle Line': 'Bartley,Lorong Chuan,Marymount,Farrer Road,Holland Village,one-north,Kent Ridge,Haw Par Villa,Labrador Park,Telok Blangah,Pasir Panjang,Mountbatten,Dakota,Tai Seng,Esplanade,Nicoll Highway',
  'Downtown Line': 'Beauty World,Hillview,Cashew,Sixth Avenue,Tan Kah Kee,Rochor,Bendemeer,Geylang Bahru,Mattar,Ubi,Kaki Bukit,Bedok North,Bedok Reservoir,Tampines East,Tampines West,Upper Changi,Jalan Besar,Bencoolen,Fort Canning,Telok Ayer',
  'Thomson-East Coast Line': 'Springleaf,Lentor,Mayflower,Upper Thomson,Napier,Orchard Boulevard,Great World,Havelock,Maxwell,Shenton Way,Tanjong Rhu,Katong Park,Tanjong Katong,Marine Parade,Marine Terrace,Siglap,Bayshore' };
for (const k in LINE) LINE[k] = LINE[k].split(',');
const COLOUR = { 'North South Line': 'red', 'East West Line': 'green', 'North East Line': 'purple', 'Circle Line': 'orange', 'Downtown Line': 'blue', 'Thomson-East Coast Line': 'brown' };
// Stations in order
const ORDER = {
  'North South Line': 'Yishun,Khatib,Yio Chu Kang,Ang Mo Kio,Bishan,Braddell,Toa Payoh,Novena,Newton,Orchard,Somerset,Dhoby Ghaut,City Hall,Raffles Place',
  'East West Line': 'Tampines,Simei,Tanah Merah,Bedok,Kembangan,Eunos,Paya Lebar,Aljunied,Kallang,Lavender,Bugis,City Hall,Raffles Place,Tanjong Pagar,Outram Park,Tiong Bahru,Redhill,Queenstown,Commonwealth,Buona Vista,Dover,Clementi,Jurong East,Chinese Garden,Lakeside,Boon Lay,Pioneer,Joo Koon',
  'North East Line': 'Outram Park,Chinatown,Clarke Quay,Dhoby Ghaut,Little India,Farrer Park,Boon Keng,Potong Pasir,Woodleigh,Serangoon,Kovan,Hougang,Buangkok,Sengkang,Punggol' };
for (const k in ORDER) ORDER[k] = ORDER[k].split(',');
const TOWNS = { east: ['Bedok', 'Tampines', 'Pasir Ris', 'Changi'], north: ['Woodlands', 'Yishun', 'Sembawang', 'Mandai'], 'north-east': ['Hougang', 'Sengkang', 'Punggol', 'Serangoon', 'Ang Mo Kio'], west: ['Boon Lay', 'Clementi', 'Bukit Batok', 'Choa Chu Kang', 'Bukit Panjang', 'Tuas'] };
const EVENTS = [
  [1819, 'Raffles landed in Singapore'], [1826, 'The Straits Settlements were formed'], [1859, 'The Botanic Gardens were founded'], [1867, 'The Straits Settlements became a Crown Colony'], [1887, 'Raffles Hotel opened'], [1924, 'The Causeway was officially opened'], [1937, 'Kallang Airport opened'],
  [1942, 'Singapore fell to Japan'], [1945, 'The Japanese Occupation ended'], [1955, 'The CPF was set up'], [1956, 'Merdeka Bridge opened'], [1959, 'Singapore gained self-government'], [1960, 'HDB was set up'], [1963, 'Singapore joined Malaysia'], [1965, 'Singapore became independent'],
  [1966, 'The first National Day Parade was held'], [1967, 'The first Singapore dollar notes were issued'], [1971, 'Jurong Bird Park opened'], [1973, 'The Singapore Zoo opened'], [1974, 'The cable car to Sentosa opened'], [1979, 'The Speak Mandarin Campaign began'], [1981, 'Changi Airport opened'], [1982, 'Singa the Courtesy Lion appeared'],
  [1987, 'The first MRT trains ran'], [1990, 'Goh Chok Tong became Prime Minister'], [1994, 'The Night Safari opened'], [1998, 'Electronic Road Pricing began'], [2002, 'The Esplanade opened'], [2003, 'The North East Line opened'], [2004, 'Lee Hsien Loong became Prime Minister'], [2008, 'Singapore held its first Formula One race'],
  [2010, 'Marina Bay Sands opened'], [2012, 'Gardens by the Bay opened'], [2015, 'The National Gallery opened'], [2016, 'Joseph Schooling won Olympic gold'], [2018, 'Singapore hosted the Trump–Kim summit'], [2019, 'Jewel Changi Airport opened'], [2020, 'Hawker culture joined a UNESCO list'], [2024, 'Lawrence Wong became Prime Minister']];
const MALAY = {
  place: { bukit: 'hill', pulau: 'island', sungei: 'river', tanjong: 'cape', telok: 'bay', kampong: 'village', pasir: 'sand', batu: 'stone', jalan: 'road', lorong: 'lane', paya: 'swamp', taman: 'garden', pasar: 'market', laut: 'sea' },
  food: { ayam: 'chicken', ikan: 'fish', nasi: 'cooked rice', telur: 'egg', susu: 'milk', roti: 'bread', gula: 'sugar', garam: 'salt', udang: 'prawn', sayur: 'vegetables', kopi: 'coffee', teh: 'tea', pisang: 'banana', kelapa: 'coconut', daging: 'meat' },
  colour: { merah: 'red', putih: 'white', hitam: 'black', kuning: 'yellow', hijau: 'green', biru: 'blue' },
  number: { satu: 'one', dua: 'two', tiga: 'three', empat: 'four', lima: 'five', enam: 'six', tujuh: 'seven', lapan: 'eight', sembilan: 'nine', sepuluh: 'ten' },
  describing: { besar: 'big', kecil: 'small', panas: 'hot', sejuk: 'cold', manis: 'sweet', pedas: 'spicy', baru: 'new', lama: 'old', cepat: 'fast', cantik: 'beautiful', panjang: 'long' },
  animal: { kucing: 'cat', anjing: 'dog', burung: 'bird', harimau: 'tiger', singa: 'lion', ular: 'snake', gajah: 'elephant', kuda: 'horse', buaya: 'crocodile', monyet: 'monkey' } };
const LIVING = {
  bird: ['black-naped oriole', 'Javan myna', 'Asian koel', 'olive-backed sunbird', 'white-bellied sea eagle', 'collared kingfisher', 'red junglefowl', 'common iora', 'little egret', 'buffy fish owl'], snake: ['reticulated python', 'equatorial spitting cobra', 'Wagler’s pit viper', 'banded krait'],
  mammal: ['Malayan colugo', 'Sunda pangolin', 'lesser mousedeer', 'common palm civet', 'Sunda slow loris', 'Raffles’ banded langur', 'smooth-coated otter', 'dugong'], tree: ['tembusu', 'angsana', 'banyan', 'casuarina', 'sea almond', 'saga', 'yellow flame'], fish: ['mudskipper', 'toman', 'halfbeak', 'snakehead'] };
const ABOUT = { bird: 'It is one of about 400 kinds of birds recorded in Singapore.', snake: 'Leave it alone and it will leave you alone. Call a rescue group if it is indoors.', mammal: 'Our forests and waters still shelter many wild mammals.', tree: 'You can see it along many roads, parks and beaches.', fish: 'It lives in our streams, reservoirs or mangroves.' };

const line = rnd => { const k = any(Object.keys(LINE), rnd), s = any(LINE[k], rnd); return [`Which MRT line is ${s} station on?`, k, some(Object.keys(LINE).filter(x => x !== k), 3, rnd), `It is ${COLOUR[k]} on the map.`]; };
const station = rnd => { const k = any(Object.keys(LINE), rnd), s = any(LINE[k], rnd), w = some(Object.keys(LINE).filter(x => x !== k), 3, rnd).map(x => [x, any(LINE[x], rnd)]); return [`Which of these stations is on the ${k}?`, s, w.map(x => x[1]), w.map(x => `${x[1]} is on the ${x[0]}`).join('. ') + '.', s]; };
const between = rnd => { const k = any(Object.keys(ORDER), rnd), l = ORDER[k], i = 1 + Math.floor(rnd() * (l.length - 2)); const near = l.filter((_, j) => Math.abs(j - i) > 1 && Math.abs(j - i) < 6); return [`On the ${k}, which station is between ${l[i - 1]} and ${l[i + 1]}?`, l[i], some(near, 3, rnd), `The order is ${l[i - 1]}, ${l[i]}, ${l[i + 1]}.`]; };
const town = rnd => { const k = any(Object.keys(TOWNS), rnd), bad = Object.keys(TOWNS).filter(x => x !== k && !(k.includes('north') && x.includes('north')) && !(k.includes('east') && x.includes('east'))), t = any(TOWNS[k], rnd), w = some(bad.flatMap(x => TOWNS[x].map(y => [y, x])), 3, rnd); return [`Which of these is in the ${k} of Singapore?`, t, w.map(x => x[0]), w.map(x => `${x[0]} is in the ${x[1]}`).join('. ') + '.', t]; };
const year = rnd => { const [y, t] = any(EVENTS, rnd), w = []; while (w.length < 3) { const n = y + Math.round((rnd() * 2 - 1) * 14); if (n !== y && Math.abs(n - y) > 1 && n <= 2025 && !w.includes(String(n))) w.push(String(n)); } return [`${t}. In which year?`, String(y), w, `${t} in ${y}.`]; };
const first = rnd => { const last = rnd() < .4; let p; do p = some(EVENTS, 4, rnd).sort((a, b) => last ? b[0] - a[0] : a[0] - b[0]); while (Math.abs(p[0][0] - p[1][0]) < 3); return [`Which of these happened ${last ? 'last' : 'first'}?`, p[0][1], p.slice(1).map(x => x[1]), `In order of years: ${p.map(x => x[0]).sort().join(', ')}. The answer was in ${p[0][0]}.`, p.map(x => x[0]).sort().join()]; };
const word = (kinds, rnd) => { const m = MALAY[any(kinds, rnd)], k = any(Object.keys(m), rnd), back = rnd() < .5, w = some(Object.keys(m).filter(x => x !== k), 3, rnd); return back ? [`What is the Malay word for “${m[k]}”?`, k, w, w.map(x => `${x} means ${m[x]}`).join(', ') + '.'] : [`What does “${k}” mean in Malay?`, m[k], w.map(x => m[x]), w.map(x => `${x} means ${m[x]}`).join(', ') + '.']; };
const kopi = rnd => {
  const milk = { '': 'condensed milk', ' O': 'no milk', ' C': 'evaporated milk' }, sweet = { '': '', ' kosong': 'no sugar', ' siew dai': 'less sweet', ' gah dai': 'extra sweet' }, ice = { '': '', ' peng': 'iced' };
  const tell = o => [o[0] + (o[1] === ' O' ? ', no milk' : ' with ' + milk[o[1]]), sweet[o[2]], ice[o[3]]].filter(Boolean).join(', ');
  const roll = () => { const m = any(Object.keys(milk), rnd); return [any(['Coffee', 'Tea'], rnd), m, any(Object.keys(sweet).filter(s => m || s !== ' kosong'), rnd), any(Object.keys(ice), rnd)]; };
  let o; do o = roll(); while (!o[1] && !o[2] && !o[3]); const right = tell(o), w = []; while (w.length < 3) { const x = [...o], r = roll(); for (const j of some([0, 1, 2, 3], 2, rnd)) x[j] = r[j]; if (!x[1] && x[2] === ' kosong') continue; const t = tell(x); if (t !== right && !w.includes(t)) w.push(t); }
  return [`At the kopitiam, what is a “${(o[0] === 'Tea' ? 'teh' : 'kopi') + o.slice(1).join('')}”?`, right, w, 'O means no milk, C means evaporated milk, siew dai means less sweet and peng means iced.']; };
const kind = rnd => { const k = any(Object.keys(LIVING), rnd), t = any(LIVING[k], rnd); return rnd() < .4 ? [`What is a ${t}?`.replace('a A', 'an A').replace('a o', 'an o').replace('a a', 'an a').replace('a e', 'an e'), 'A ' + k, some(Object.keys(LIVING).filter(x => x !== k), 3, rnd).map(x => 'A ' + x), ABOUT[k]] : [`Which of these is a ${k}?`, cap(t), some(Object.keys(LIVING).filter(x => x !== k), 3, rnd).map(x => cap(any(LIVING[x], rnd))), ABOUT[k], t]; };
const odd = rnd => { const k = any(Object.keys(LIVING), rnd), x = others(LIVING, k, rnd), t = any(LIVING[x], rnd); return [`Which of these is not a ${k}?`, cap(t), some(LIVING[k], 3, rnd).map(cap), `${cap(t)} is a ${x}.`, t]; };
const cap = t => t[0].toUpperCase() + t.slice(1);
const MAKERS = { Food: [kopi, kopi, r => word(['food'], r)], Places: [town, station, r => word(['place'], r)], History: [year, first, first], 'Singlish and words': [r => word(['colour', 'number', 'describing', 'animal'], r)], 'Everyday life': [line, between, station], Nature: [kind, odd] };
// The id is what a phone remembers: the question, plus its answer where the same question has many
const mark = t => { let h = 5381; for (const c of t) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return 'm' + h.toString(36); };
export const make = (cat, rnd) => { const [text, right, wrong, fact, extra] = any(MAKERS[cat], rnd)(rnd); return { id: mark(text + (extra || '')), text, all: [right, ...wrong], fact }; };
