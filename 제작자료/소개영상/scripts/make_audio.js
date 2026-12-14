// 소개 영상용 8비트 배경음과 효과음을 코드로 만들어 public 폴더에 저장해요.
// 실행: node scripts/make_audio.js
const fs = require('fs');
const path = require('path');
const SR = 44100;
const OUT = path.join(__dirname, '..', 'public');

function wav(file, data) {
  const buf = Buffer.alloc(44 + data.length * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + data.length * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(data.length * 2, 40);
  for (let i = 0; i < data.length; i++) buf.writeInt16LE(Math.max(-1, Math.min(1, data[i])) * 32000 | 0, 44 + i * 2);
  fs.writeFileSync(path.join(OUT, file), buf);
}
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI 번호 → 주파수
const sq = (t, f, duty = 0.5) => ((t * f) % 1 < duty ? 1 : -1);
const tri = (t, f) => { const p = (t * f) % 1; return 4 * Math.abs(p - 0.5) - 1; };
let seed = 7; const noise = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed / 0x3fffffff) - 1; };

function add(out, start, dur, fn, vol) {
  const s0 = Math.floor(start * SR), n = Math.floor(dur * SR);
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / SR, env = Math.min(1, i / 200) * Math.min(1, (n - i) / 600);
    out[s0 + i] += fn(t, i / n) * vol * env;
  }
}

/* 배경음: 밝은 C장조 칩튠, 4마디 반복 */
const BPM = 128, BEAT = 60 / BPM, LEN = 72;
const bgm = new Float32Array(Math.floor(LEN * SR));
const chords = [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]]; // C Am F G
const mel = [
  [72, 1], [76, 1], [79, 1], [76, 1], [77, .5], [76, .5], [74, 1], [72, 2],
  [69, 1], [72, 1], [76, 1], [72, 1], [74, .5], [72, .5], [71, 1], [69, 2],
  [65, 1], [69, 1], [72, 1], [77, 1], [76, .5], [74, .5], [72, 1], [69, 2],
  [67, 1], [71, 1], [74, 1], [79, 1], [77, .5], [76, .5], [74, 1], [71, 2],
];
const bar = 4 * BEAT * 2; // 한 화음은 8박
for (let loop = 0; loop * bar * 4 < LEN; loop++) {
  const base = loop * bar * 4;
  chords.forEach((ch, ci) => {
    const t0 = base + ci * bar;
    for (let b = 0; b < 8; b++) { // 베이스: 근음과 5음 번갈아
      const note = b % 2 ? ch[0] + 7 : ch[0];
      add(bgm, t0 + b * BEAT, BEAT * 0.9, (t) => tri(t, hz(note - 12)), 0.22);
    }
    for (let b = 0; b < 16; b++) { // 분산 화음
      const note = ch[b % 3] + 12;
      add(bgm, t0 + b * BEAT / 2, BEAT / 2 * 0.8, (t) => sq(t, hz(note), 0.25), 0.035);
    }
    for (let b = 0; b < 16; b++) { // 하이햇
      add(bgm, t0 + b * BEAT / 2, 0.03, () => noise(), b % 2 ? 0.03 : 0.05);
    }
  });
  let t = base; // 멜로디
  for (const [n, d] of mel) { add(bgm, t, d * BEAT * 0.92, (tt) => sq(tt, hz(n), 0.5), 0.07); t += d * BEAT; }
}
// 처음과 끝을 부드럽게
for (let i = 0; i < bgm.length; i++) { const t = i / SR; bgm[i] *= Math.min(1, t / 1.0) * Math.min(1, (LEN - t) / 2.5); }
wav('bgm.wav', bgm);

/* 효과음 */
const blip = new Float32Array(Math.floor(0.12 * SR));
add(blip, 0, 0.05, (t) => sq(t, 988), 0.25); add(blip, 0.05, 0.07, (t) => sq(t, 1319), 0.25);
wav('blip.wav', blip);

const ok = new Float32Array(Math.floor(0.5 * SR));
[72, 76, 79, 84].forEach((n, i) => add(ok, i * 0.08, 0.16, (t) => sq(t, hz(n), 0.5), 0.22));
wav('ok.wav', ok);

const boom = new Float32Array(Math.floor(0.7 * SR));
add(boom, 0, 0.7, (t, p) => noise() * Math.pow(1 - p, 2) + 0.6 * sq(t, 60 - 30 * p) * (1 - p), 0.45);
wav('boom.wav', boom);

const tada = new Float32Array(Math.floor(1.2 * SR));
[[72, 0], [76, .1], [79, .2], [84, .3]].forEach(([n, s]) => add(tada, s, 0.12, (t) => sq(t, hz(n), 0.5), 0.2));
add(tada, 0.45, 0.7, (t) => sq(t, hz(84), 0.5) * 0.5 + sq(t, hz(79), 0.25) * 0.5, 0.22);
wav('tada.wav', tada);

console.log('만든 파일: bgm.wav, blip.wav, ok.wav, boom.wav, tada.wav');
