const fs = require('fs');
try {
  require('v8').setFlagsFromString('--allow-natives-syntax --no-turbofan --no-maglev-loop-peeling');
} catch (e) {}

const TC = new Int32Array(10), TO = new Int32Array(10), TL = new Int32Array(10);
let NT = 0, BUF = null;
function better(cnt, off, len, j) {
  if (cnt !== TC[j]) return cnt > TC[j];
  const o2 = TO[j], l2 = TL[j];
  const m = len < l2 ? len : l2;
  for (let x = 0; x < m; x++) {
    const d = BUF[off + x] - BUF[o2 + x];
    if (d !== 0) return d < 0;
  }
  return len < l2;
}
function consider(cnt, off, len) {
  if (NT === 10 && !better(cnt, off, len, 9)) return;
  let j = NT < 10 ? NT : 9;
  while (j > 0 && better(cnt, off, len, j - 1)) {
    TC[j] = TC[j - 1]; TO[j] = TO[j - 1]; TL[j] = TL[j - 1]; j--;
  }
  TC[j] = cnt; TO[j] = off; TL[j] = len;
  if (NT < 10) NT++;
}
function solve(buf) {
  BUF = buf; NT = 0;
  const n = buf.length;
  // direct table for words of <=3 letters: key = ((c0)*27+c1)*27+c2 style pack
  const DC = new Int32Array(33792);
  const DO = new Int32Array(33792);
  const du = new Int32Array(19683);
  let nd = 0;
  // hash index + dense records [a,b,count,off,len]
  let bits = 15;
  while ((1 << bits) < n >> 3 && bits < 18) bits++;
  let size = 1 << bits;
  let mask = size - 1;
  let I = new Int32Array(size);
  let R = new Int32Array(1 << 16);
  let nr = 0;
  let i = 0;
  while (i < n) {
    let c = buf[i];
    if (c < 97 || c > 122) { i++; continue; }
    const start = i;
    let a = 0, b = 0, len = 0;
    while (i < n) {
      c = buf[i];
      if (c < 97 || c > 122) break;
      const v = c - 96;
      if (len < 6) a = (a << 5) | v;
      else if (len < 12) b = (b << 5) | v;
      len++; i++;
    }
    if (len <= 3) {
      const k = a + (len === 1 ? 0 : len === 2 ? 32 : 1056);
      if (DC[k] === 0) { DO[k] = start; du[nd++] = (k << 2) | (len - 1); }
      DC[k]++;
      continue;
    }
    let h = (Math.imul(a,2654435761) ^ Math.imul(b,40503) ^ len*65599) | 0;
    let q = h & mask;
    for (;;) {
      const idx = I[q];
      if (idx === 0) {
        if (nr * 5 + 5 > R.length) {
          const R2 = new Int32Array(R.length * 2); R2.set(R); R = R2;
        }
        const o = nr * 5;
        R[o] = a; R[o + 1] = b; R[o + 2] = 1; R[o + 3] = start; R[o + 4] = len;
        I[q] = nr + 1; nr++;
        if (nr * 4 > size * 3) {
          // grow index
          bits++; size = 1 << bits; mask = size - 1;
          const I2 = new Int32Array(size);
          for (let j = 0; j < nr; j++) {
            const oo = j * 5;
            let hh = (Math.imul(R[oo],2654435761) ^ Math.imul(R[oo+1],40503) ^ R[oo+4]*65599) | 0;
            let qq = hh & mask;
            while (I2[qq] !== 0) qq = (qq + 1) & mask;
            I2[qq] = j + 1;
          }
          I = I2;
        }
        break;
      }
      const o = (idx - 1) * 5;
      if (R[o] === a && R[o + 1] === b && R[o + 4] === len) {
        if (len <= 12) { R[o + 2]++; break; }
        // exact compare for long words
        const off = R[o + 3];
        let same = 1;
        for (let j = 12; j < len; j++) if (buf[off + j] !== buf[start + j]) { same = 0; break; }
        if (same) { R[o + 2]++; break; }
      }
      q = (q + 1) & mask;
    }
  }
  for (let j = 0; j < nd; j++) {
    const k = du[j];
    consider(DC[k >> 2], DO[k >> 2], (k & 3) + 1);
  }
  for (let j = 0; j < nr; j++) {
    const o = j * 5;
    consider(R[o + 2], R[o + 3], R[o + 4]);
  }
  let out = '';
  for (let j = 0; j < NT; j++)
    out += buf.toString('latin1', TO[j], TO[j] + TL[j]) + ' ' + TC[j] + '\n';
  return out;
}

// warm-up so Maglev compiles solve with complete feedback
const warm = Buffer.from(
  'a ab abc abcd abcde abcdef abcdefg abcdefgh abcdefghi abcdefghij abcdefghijk abcdefghijkl ' +
  'abcdefghijklm abcdefghijklmnop constructor zebra abck abcl abcm abcn abco abcp abcq abcr ' +
  'abcs abct abcu abcv abcx abcy abcz a ab abc abcd constructor ' +
  'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa ' +
  'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaab ' +
  'word word word other other thing thing thing thing\n');
solve(warm);
try { eval('%OptimizeMaglevOnNextCall(solve)'); } catch (e) {}

const inDir = process.env.WF_INPUT_DIR || '/input';
const outDir = process.env.WF_OUTPUT_DIR || '/output';
for (const f of fs.readdirSync(inDir)) {
  if (!f.endsWith('.in')) continue;
  const buf = fs.readFileSync(inDir + '/' + f);
  const out = solve(buf);
  fs.writeFileSync(outDir + '/' + f.slice(0, -3) + '.out', out);
}
process.reallyExit(0);
