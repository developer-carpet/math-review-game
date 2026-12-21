// 문제 생성기 독립 검증: node test_gen.js <html 경로>
const fs = require('fs'), { check } = require('./check_types.js');
const html = fs.readFileSync(process.argv[2], 'utf8');
const code = html.match(/<script id="gen">([\s\S]*?)<\/script>/)[1];
const Gen = new Function(code + '; return Gen;')();

let fails = 0, count = 0;
const bad = (msg, p) => { fails++; if (fails < 40) console.log('FAIL', msg, JSON.stringify(p && (p.check || p)).slice(0, 300)); };
const strip = (s) => s.replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<');
const nextH = (h) => (h === 12 ? 1 : h + 1), prevH = (h) => (h === 1 ? 12 : h - 1);
const fmt = (h, m) => (m ? `${h}시 ${m}분` : `${h}시`);

function clockHands(svg) {
  const get = (cls) => { const m = svg.match(new RegExp(`class="${cls}"[^>]*x2="([\\d.\\-]+)" y2="([\\d.\\-]+)"`)); const x = +m[1] - 100, y = 100 - +m[2]; let a = Math.atan2(x, y) * 180 / Math.PI; if (a < 0) a += 360; return a; };
  return { hh: get('hh'), mh: get('mh') };
}
function checkClock(svg, h, m, p) {
  const { hh, mh } = clockHands(svg);
  const eh = ((h % 12) * 30 + m * 0.5) % 360, em = (m * 6) % 360;
  const d = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  if (d(hh, eh) > 0.3 || d(mh, em) > 0.3) bad(`clock hands ${h}:${m} got ${hh.toFixed(1)},${mh.toFixed(1)}`, p);
}

const typesSeen = {};
/* 표 그림(덧셈표·곱셈표) 확인: 칸의 수가 맞는지, ★의 답 */
function tableAns(V) { const op = V.includes('class="op">+') ? '+' : '×', rows = V.split('<tr>').slice(1).map((r) => [...r.matchAll(/<t[hd][^>]*>([^<]*)<\/t[hd]>/g)].map((m) => m[1]));
  const cols = rows[0].slice(1).map(Number); let ok = true, ans = null;
  rows.slice(1).forEach((r) => { const rv = +r[0]; r.slice(1).forEach((v, k) => { const e = op === '+' ? rv + cols[k] : rv * cols[k]; if (v === '★') ans = e; else if (+v !== e) ok = false; }); });
  return ok ? ans : NaN; }
const evalE = (s) => Function('return ' + s.replace(/−/g, '-').replace(/×/g, '*'))();
const hm = (h, m) => h * 60 + (m || 0);
/* 모든 난이도 × (형태 고르지 않음 + 형태 하나씩) */
const FL = [null, ...Object.keys(Gen.FORMS).map((f) => [f])];
for (const unit of ['add', 'time', 'mul']) for (const lv of [1, 2, 3]) for (const fl of FL) for (let i = 0; i < 1200; i++) {
  const p = Gen.make(unit, lv, fl); count++;
  if (p.level !== lv || !Gen.FORMS[p.form]) bad('level/form tag', p);
  if (fl && p.form !== fl[0] && p.formAlt !== p.form) bad('form filter ' + fl + ' got ' + p.form, p); const c = p.check, A = strip(p.a); typesSeen[p.type] = (typesSeen[p.type] || 0) + 1;
  if (!p.q || !p.a) bad('empty', p);
  if (/undefined|NaN/.test(p.q + p.a + p.ex + p.visual)) bad('undefined/NaN text', p);
  switch (p.type) {
    case 'a1': case 'a2': case 'a3': case 'a4': case 'a6': case 'a7': {
      const s = c.op === '+' ? c.x + c.y : c.x - c.y; if (A !== String(s) || c.ans !== s) bad('calc', p);
      const ox = c.x % 10, oy = c.y % 10;
      if (p.type === 'a1' && !(c.y < 10 && ox + oy >= 10 && s <= 99 && c.x >= 10)) bad('a1 range', p);
      if (p.type === 'a2' && !(c.y < 10 && ox < oy && c.x >= 20)) bad('a2 range', p);
      if (p.type === 'a3' && !(c.x >= 10 && c.y >= 10 && ox + oy >= 10 && s <= 99)) bad('a3 range', p);
      if (p.type === 'a4' && !(ox === 0 && c.y >= 10 && s > 0)) bad('a4 range', p);
      if (p.type === 'a6' && !(ox + oy >= 10 && s >= 100 && s <= 198)) bad('a6 range', p);
      if (p.type === 'a7' && !(c.y >= 10 && ox < oy && s >= 1)) bad('a7 range', p);
      if (!strip(p.ex).includes('답: ' + s)) bad('ex answer', p);
      break; }
    case 'a8': { const [a, b, cc] = c.nums; const m = c.ops[0] === '+' ? a + b : a - b; const r = c.ops[1] === '+' ? m + cc : m - cc; if (r !== c.ans || A !== String(r) || m < 1 || m > 99 || r < 1 || r > 99) bad('a8', p); break; }
    case 'a5': case 'a9': { const L = c.L == null ? c.ans : c.L, Rr = c.Rr == null ? c.ans : c.Rr; const v = c.op === '+' ? L + Rr : L - Rr; if (v !== c.C || A !== String(c.ans) || c.ans <= 0 || c.C <= 0) bad('a9', p); break; }
    case 'as1': case 'as2': case 'as3': { const s = c.op === '+' ? c.x + c.y : c.x - c.y; if (s !== c.ans || A !== `${s}${c.u}` || s <= 0) bad('story', p); break; }
    case 'a11': if (c.x + c.y !== c.c || !A.includes(`${c.c} − ${c.y} = ${c.x}`) || !A.includes(`${c.c} − ${c.x} = ${c.y}`)) bad('a11', p); break;
    case 't1': case 't6': if (A !== fmt(c.h, c.m)) bad('t1/t6', p); checkClock(p.visual, c.h, c.m, p); if (p.type === 't1' ? c.m % 5 : !(c.m % 5)) bad('minute step', p); break;
    case 't2': if (A !== String(c.m / 5) || c.m % 5 || c.m < 5 || c.m > 55) bad('t2', p); break;
    case 't3': checkClock(p.a, c.h, c.m, p); if (!A.endsWith(fmt(c.h, c.m))) bad('t3 text', p); break;
    case 't4': if (A !== c.ans) bad('t4', p); if (c.v === 0 && c.ans !== `${60 + c.k}분`) bad('t4a', p); if (c.v === 1 && !p.q.startsWith(`${60 + c.k}분`)) bad('t4b', p); if (c.v === 2 && c.ans !== `${c.k * 60}분`) bad('t4c', p); break;
    case 't5': break;
    case 't7': if (c.v === 0) { if (A !== `${60 - c.m}분 전`) bad('t7a', p); checkClock(p.visual, c.h, c.m, p); if (!p.q.includes(`${nextH(c.h)}시 몇 분 전`)) bad('t7a q', p); }
      else if (A !== `${prevH(c.H)}시 ${60 - c.k}분`) bad('t7b', p); break;
    case 't8': { const d = (c.h2 * 60 + c.m2) - (c.h1 * 60 + c.m1); if (d !== c.d || !A.startsWith(`${d}분`) || c.h2 > 11) bad('t8', p);
      const svgs = p.visual.split('</svg>'); checkClock(svgs[0], c.h1, c.m1, p); checkClock(svgs[1], c.h2, c.m2, p);
      if (!p.q.includes(fmt(c.h1, c.m1)) || !p.q.includes(fmt(c.h2, c.m2))) bad('t8 q', p); break; }
    case 't9': if (c.v === 0) { if (A !== `${12 - c.a + c.b}시간`) bad('t9a', p); } else { const r = c.a + c.k - 12; if (A !== `오후 ${r}시` || r < 1 || r > 6) bad('t9b', p); } break;
    case 't10': { let tot = c.h * 60 + c.m + c.k; let nh = Math.floor(tot / 60), nm = tot % 60; if (nh > 12) nh -= 12; if (A !== fmt(nh, nm)) bad('t10', p); checkClock(p.visual, c.h, c.m, p); break; }
    case 'm1': case 'm5': if (c.x * c.y !== c.ans || A !== String(c.ans) || (p.type === 'm1' ? c.x > 5 : c.x < 6)) bad('mul', p); break;
    case 'm2': { const n = (p.visual.match(/<i>/g) || []).length; if (n !== c.x * c.y || A !== `${c.x} × ${c.y} = ${c.x * c.y}`) bad('m2', p); break; }
    case 'm3': if (c.x * c.y !== c.ans || A !== String(c.ans)) bad('m3', p); break;
    case 'm6': if (lv === 1 && c.a > 5) bad('m6 lv1 range', p); if (c.a * c.b !== c.p || A !== String(c.ans)) bad('m6', p); break;
    case 'ac1': case 'ac2': case 'ac3': case 'mc': { const it = c.items, vals = it.map((e) => evalE(e.s)); if (vals.some((v, k) => v !== it[k].v)) bad('choice calc', p);
      const t = c.big ? Math.max(...vals) : Math.min(...vals), k = vals.indexOf(t); if (vals.filter((v) => v === t).length !== 1) bad('choice unique', p);
      if (!A.startsWith('①②③'[k]) || !A.includes(it[k].s)) bad('choice answer', p); it.forEach((e) => { if (!strip(p.visual).includes(e.s.replace(/&gt;/g, '>'))) bad('choice shown', p); });
      if (p.type === 'mc' && it.some((e) => !/^[2-9] × [2-9]$/.test(e.s))) bad('mc range', p);
      if (/^ac/.test(p.type) && vals.some((v) => v < 1 || v > 198)) bad('ac range', p); break; }
    case 'ts': { const Q = strip(p.q); let m;
      if ((m = Q.match(/낮잠을 1시간 (\d+)분/))) { if (A !== `${60 + +m[1]}분`) bad('ts0', p); }
      else if ((m = Q.match(/(\d+)시(?: (\d+)분)?부터 (\d+)시(?: (\d+)분)?까지 놀았/))) { const d = hm(+m[3], +m[4]) - hm(+m[1], +m[2]); if (A !== `${d}분` || d <= 0 || d > 60) bad('ts1', p); }
      else if ((m = Q.match(/(\d+)시 (\d+)분에 학교 앞에 도착했어요\. (\d+)시가 되려면/))) { if (A !== `${60 - m[2]}분` || +m[3] !== nextH(+m[1])) bad('ts2', p); }
      else if ((m = Q.match(/(\d+)시(?: (\d+)분)?에 시작해서 (\d+)분 동안 했어요/))) { const t = hm(+m[1], +m[2]) + +m[3]; let H = Math.floor(t / 60); if (H > 12) bad('ts over 12', p); if (A !== fmt(H, t % 60)) bad('ts3/5', p); }
      else if ((m = Q.match(/오전 (\d+)시에 소풍을 떠나서 오후 (\d+)시에/))) { if (A !== `${12 - m[1] + +m[2]}시간`) bad('ts4', p); }
      else bad('ts form', p); break; }
    case 'ms1': if (c.x * c.y !== c.ans || A !== `${c.ans}${c.u}` || c.x > 5 || !strip(p.q).includes(String(c.y))) bad('ms1', p); break;
    case 'ms3': { const Q = strip(p.q), m = Q.match(/(\d)개씩 (\d)(봉지|접시)/), z = +Q.match(/(남은 구슬|그중에서) (\d+)개/)[2]; const t = /먹었어요/.test(Q) ? m[1] * m[2] - z : m[1] * m[2] + z;
      if (A !== `${t}개` || t < 1 || (/구슬/.test(Q) && z >= +m[1])) bad('ms3', p); break; }
    case 'mt': if (+A !== tableAns(p.visual)) bad('mt table', p); break;
    case 'm7': if (c.x * c.y !== c.ans || A !== `${c.ans}${c.u}`) bad('m7', p); break;
    case 'm8': { const exp = []; for (let x = 2; x <= 9; x++) for (let y = 2; y <= 9; y++) if (x * y === c.p) exp.push(`${x} × ${y}`); if (A !== exp.join(', ')) bad('m8', p); break; }
    case 'm9': { const x = c.a * c.b, y = c.c * c.d, s = x > y ? '>' : x < y ? '<' : '='; if (A !== `${c.a} × ${c.b} ${s} ${c.c} × ${c.d}`) bad('m9', p); break; }
    default: { const r = check(p); if (r !== '') bad(r === null ? 'unknown type ' + p.type : p.type + ' ' + r, p); }
  }
}
console.log('types:', JSON.stringify(typesSeen));

// 인간 시계
for (const lv of [1, 2, 3]) for (let i = 0; i < 3000; i++) { const h = Gen.human(lv); count++;
  if (h.h < 1 || h.h > 12 || h.m < 0 || h.m > 55 || h.m % 5) bad('human range', h);
  const say = strip(h.say);
  if (lv < 3 && say !== fmt(h.h, h.m)) bad('human say', h);
  if (lv === 1 && ![0, 30].includes(h.m)) bad('human lv1', h);
  if (lv === 3) { let mm = say.match(/^(\d+)시 (\d+)분 전$/); if (mm) { const H = +mm[1], k = +mm[2]; if (h.h !== prevH(H) || h.m !== 60 - k) bad('human before', h); }
    else { mm = say.match(/^(\d+)시(?: (\d+)분)?에서(\d+)분 뒤$/); if (!mm) { bad('human parse ' + say, h); continue; } const t = +mm[1] * 60 + (+mm[2] || 0) + +mm[3]; let nh = Math.floor(t / 60); if (nh > 12) nh -= 12; if (nh !== h.h || t % 60 !== h.m) bad('human after', h); } }
}

// 징검다리
const UN = { add: ['add', 'sub'], time: ['min2num', 'num2min', 'before', 'hm2m', 'm2hm'], mul: ['mul', 'div'] };
const sets = [['add', 'time', 'mul'], ['add', 'time'], ['add', 'mul'], ['time', 'mul'], ['add'], ['time'], ['mul']];
let chainNull = 0, chainUnitsShort = 0;
for (const us of sets) for (const len of [3, 4, 5]) for (let i = 0; i < 400; i++) {
  const t0 = Date.now(); const ch = Gen.chain(us, len); count++;
  if (Date.now() - t0 > 300) bad(`chain slow ${Date.now() - t0}ms ${us} ${len}`);
  if (!ch) { chainNull++; continue; }
  if (ch.length !== len) bad('chain len', ch);
  const vals = [ch[0].x];
  ch.forEach((s, k) => {
    if (!us.includes(s.unit)) bad('chain unit', s);
    if (k > 0 && s.x !== ch[k - 1].a) bad('chain link', s);
    const x = s.x; let e;
    switch (s.op) { case '+': e = x + s.y; break; case '-': e = x - s.y; break; case '/5': e = x / 5; break; case '*5': e = x * 5; break; case '60-': e = 60 - x; break; case '60+': e = 60 + x; break; case '-60': e = x - 60; break; case '*': e = x * s.y; break; case 'div': e = x / s.y; break; }
    if (e !== s.a || !Number.isInteger(e) || e < 1 || e > 99 && s.op !== '60+') bad(`chain calc ${s.op}`, s);
    if (s.op === '/5' && (x % 5 || x < 5 || x > 55)) bad('min2num input', s);
    if (s.op === '*5' && (x < 1 || x > 11)) bad('num2min input', s);
    if (s.op === '60-' && ![45, 50, 55].includes(x)) bad('before input', s);
    if (s.op === 'div' && (x / s.y < 2 || x / s.y > 9)) bad('div input', s);
    if ((s.op === '*') && (x < 2 || x > 9 || s.y < 2 || s.y > 9)) bad('mul input', s);
    if ((s.op === '+' || s.op === '-') && (s.a > 99 || s.a < 1)) bad('addsub out', s);
    if (k === 0 && !strip(s.q).includes(String(x))) bad('first shows x', s);
    if (k > 0 && !s.q.includes(`${'①②③④⑤'[k - 1]}의 답`)) bad('ref chip', s);
    vals.push(s.a);
  });
  if (new Set(vals).size !== vals.length) bad('chain repeats', vals);
  const nu = new Set(ch.map((s) => s.unit)).size; if (nu < Math.min(us.length, len, 3)) chainUnitsShort++;
}
console.log('chain null:', chainNull, ' chain with fewer units than wanted:', chainUnitsShort);

// 숫자 카드
for (const k of ['maxSum', 'minSum', 'maxDiff', 'minDiff', 'near', 'exact', 'mul']) for (let i = 0; i < 1500; i++) {
  const r = Gen.cards(k); count++; const d = r.digits;
  if (new Set(d).size !== 4 || d.some((x) => x < 1 || x > 9)) bad('digits', r);
  const usesAll = (s) => { const nums = s.split('=')[0].match(/\d+/g).join('').split('').map(Number).sort(); return nums.join() === d.slice().sort().join(); };
  // 독립 전수 계산
  const all = []; for (const a of d) for (const b of d) for (const c of d) for (const e of d) if (new Set([a, b, c, e]).size === 4) all.push([a * 10 + b, c * 10 + e]);
  const sums = all.map(([x, y]) => x + y), diffs = all.filter(([x, y]) => x > y).map(([x, y]) => x - y);
  const evalS = (s) => { const [l, rr] = s.split('='); return { l: Function('return ' + l.replace('−', '-').replace('×', '*'))(), r: +rr }; };
  if (!r.list.length) bad('empty list', r);
  r.list.forEach((s) => { const v = evalS(s); if (v.l !== v.r) bad('card expr wrong ' + s, r); if (!r.kind.startsWith('mul') && !usesAll(s)) bad('card uses all ' + s, r); });
  const vals = r.list.map((s) => evalS(s).r);
  if (r.kind === 'maxSum' && vals.some((v) => v !== Math.max(...sums))) bad('maxSum', r);
  if (r.kind === 'minSum' && vals.some((v) => v !== Math.min(...sums))) bad('minSum', r);
  if (r.kind === 'maxDiff' && vals.some((v) => v !== Math.max(...diffs))) bad('maxDiff', r);
  if (r.kind === 'minDiff' && vals.some((v) => v !== Math.min(...diffs))) bad('minDiff', r);
  if (r.kind === 'near') { const dist = Math.min(...sums.map((v) => Math.abs(v - r.target))); if (vals.some((v) => Math.abs(v - r.target) !== dist)) bad('near', r); const cnt = new Set(all.filter(([x, y]) => Math.abs(x + y - r.target) === dist).map(([x, y]) => [Math.max(x, y), Math.min(x, y)].join())).size; if (cnt !== r.list.length) bad('near count', r); }
  if (r.kind === 'exact') { if (vals.some((v) => v !== r.target)) bad('exact', r); const cnt = new Set(all.filter(([x, y]) => x + y === r.target).map(([x, y]) => [Math.max(x, y), Math.min(x, y)].join())).size; if (cnt !== r.list.length) bad('exact count', r); }
  if (r.kind === 'mulMax' || r.kind === 'mulMin') { const ps = []; for (const a of d) for (const b of d) if (a !== b) ps.push(a * b); const t = r.kind === 'mulMax' ? Math.max(...ps) : Math.min(...ps); if (vals.some((v) => v !== t)) bad('mul cards', r); }
}

// 폭탄 미션
for (const t of ['2', '3', '4', '5', '6', '7', '8', '9', 'clock']) for (const blv of [1, 2, 3]) for (let i = 0; i < 300; i++) { const m = Gen.bombMission(t, null, blv); count++;
  const q = strip(m.q), a = strip(m.a);
  if (/undefined|NaN/.test(q + a)) bad('bomb text', m);
  let mm;
  if ((mm = q.match(/^(\d) × (\d) = $/))) { if (+a !== mm[1] * mm[2]) bad('bomb mul', m); }
  else if ((mm = q.match(/^(\d) ×  = (\d+)$/))) { if (+mm[1] * +a !== +mm[2]) bad('bomb div', m); }
  else if ((mm = q.match(/^(\d) × (\d)의 곱보다(\d)만큼/))) { if (parseInt(a) !== mm[1] * mm[2] + +mm[3]) bad('bomb plus', m); }
  else if ((mm = q.match(/^(\d)단을 거꾸로/))) { const n = +mm[1]; if (a !== [9, 8, 7, 6, 5, 4, 3, 2, 1].map((k) => n * k).join(', ')) bad('bomb rev', m); }
  else if ((mm = q.match(/^긴바늘이 숫자 (\d+)에/))) { if (a !== `${mm[1] * 5}분`) bad('bomb clock', m); }
  else if ((mm = q.match(/^(\d+)시 (\d+)분은 (\d+)시 몇 분 전/))) { if (a !== `${60 - mm[2]}분 전` || +mm[3] !== +mm[1] + 1) bad('bomb before', m); }
  else if ((mm = q.match(/^1시간 (\d+)분은/))) { if (a !== `${60 + +mm[1]}분`) bad('bomb hm', m); }
}

// 조사 확인
const J = [[2, '를'], [3, '을'], [4, '를'], [5, '를'], [6, '을'], [7, '을'], [8, '을'], [9, '를'], [10, '을'], [12, '를'], [24, '를'], [36, '을'], [100, '을'], [1, '을']];
J.forEach(([n, j]) => { if (Gen.eul(n) !== n + j) bad('josa ' + n); });

console.log(`checked ${count} items, failures: ${fails}`);
process.exit(fails ? 1 : 0);
