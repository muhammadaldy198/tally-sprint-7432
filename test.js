const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
function run(text) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wf-'));
  fs.mkdirSync(d + '/in'); fs.mkdirSync(d + '/out');
  fs.writeFileSync(d + '/in/x.in', text);
  cp.execFileSync('node', [__dirname + '/main.ts'], { env: { ...process.env, WF_INPUT_DIR: d + '/in', WF_OUTPUT_DIR: d + '/out' } });
  return fs.readFileSync(d + '/out/x.out', 'utf8');
}
function oracle(text) {
  const m = new Map();
  for (const w of text.match(/[a-z]+/g) || []) m.set(w, (m.get(w) || 0) + 1);
  return [...m].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)).slice(0, 10)
    .map(([w, c]) => w + ' ' + c).join('\n') + (m.size ? '\n' : '');
}
let seed = 42;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
for (let t = 0; t < 300; t++) {
  const words = [];
  const nw = 1 + (rnd() * 400 | 0);
  for (let i = 0; i < nw; i++) {
    const len = 1 + (rnd() * (rnd() < 0.05 ? 60 : 12) | 0);
    let w = '';
    for (let j = 0; j < len; j++) w += String.fromCharCode(97 + (rnd() * (rnd() < 0.5 ? 3 : 26) | 0));
    words.push(w);
  }
  if (t % 10 === 0) words.push('constructor', 'constructor', 'a', 'ab', 'aba', 'abb', 'b');
  const sep = [' ', '\n', '\t', '\r\n', '  ', '\r'][t % 6];
  const text = (t % 3 ? ' ' : '') + words.join(sep) + (t % 2 ? '\n' : '');
  const got = run(text), want = oracle(text);
  if (got !== want) { console.error('FAIL', t, JSON.stringify(got), JSON.stringify(want)); process.exit(1); }
}
console.log('300 fuzz OK');
