// 폭탄 돌리기 짧은 문제 + 말판 지도 독립 검증: node test_quick.js <게임판 html>
// 짧은 문제는 문제 글을 다시 읽어 답을 따로 계산해 보고, 말판은 길·사다리·뱀·함정 자리가 규칙에 맞는지 봐요.
const fs = require('fs');
const Gen = new Function(fs.readFileSync(process.argv[2], 'utf8').match(/<script id="gen">([\s\S]*?)<\/script>/)[1] + '; return Gen;')();
let n = 0, fails = 0; const bad = (m, x) => { if (++fails < 40) console.log('FAIL', m, JSON.stringify(x).slice(0, 260)); };
const strip = (s) => s.replace(/<span class="sq"><\/span>/g, '□').replace(/<br>/g, ' ').replace(/<[^>]+>/g, '');
const hand = (v, c) => { const m = v.match(new RegExp(`class="${c}"[^>]*x2="([\\d.\\-]+)" y2="([\\d.\\-]+)"`)); return (Math.atan2(m[1] - 100, 100 - m[2]) * 180 / Math.PI + 360) % 360; };
const P = { 천: 0, 백: 1, 십: 2, 일: 3 }, FACT = { '1시간은 몇 분?': '60분', '하루는 몇 시간?': '24시간', '1주일은 며칠?': '7일', '1년은 몇 개월?': '12개월', '2시간은 몇 분?': '120분', '2주일은 며칠?': '14일' };
const RULE = [
  [/^(\d+) \+ (\d+) = □$/, (a, b) => a + b], [/^(\d+) − (\d+) = □$/, (a, b) => a - b], [/^(\d) × (\d) = □$/, (a, b) => a * b], [/^(\d) × □ = (\d+)$/, (a, b) => b / a],
  [/^(\d+)시 (\d+)분은 (\d+)시 몇 분 전\?$/, (h, m, g) => (g === h % 12 + 1 ? `${60 - m}분 전` : 'x')], [/^긴바늘이 숫자 (\d+)에 있으면 몇 분\?$/, (x) => `${x * 5}분`], [/^1시간 (\d+)분은 몇 분\?$/, (m) => `${60 + m}분`], [/^(\d+)분은 몇 시간 몇 분\?$/, (m) => `${Math.floor(m / 60)}시간 ${m % 60}분`],
  [/^(\d+), (\d+), (\d+), □$/, (a, b, c) => (b - a === c - b ? c + c - b : 'x')], [/^(\d+)보다 (\d+) 큰 수는\?$/, (a, b) => a + b], [/^(\d+)보다 (\d+) 작은 수는\?$/, (a, b) => a - b],
  [/^1000이 (\d)개인 수는\?$/, (a) => a * 1000], [/^1000이 (\d)개, (100|10|1)이 (\d)개인 수는\?$/, (a, u, b) => a * 1000 + u * b], [/^(\d+), (\d+) 더 큰 수는\?$/, (a, b) => Math.max(a, b)], [/^(\d+), (\d+) 더 작은 수는\?$/, (a, b) => Math.min(a, b)],
  [/^(\d) m는 몇 cm\?$/, (m) => `${m * 100} cm`], [/^(\d+) cm는 몇 m\?$/, (c) => `${c / 100} m`], [/^(\d) m (\d+) cm는 몇 cm\?$/, (m, c) => `${m * 100 + c} cm`], [/^(\d+) cm는 몇 m 몇 cm\?$/, (c) => `${Math.floor(c / 100)} m ${c % 100} cm`]];
for (const k of Object.keys(Gen.QUICK)) for (const lv of [1, 2, 3]) for (let i = 0; i < 2500; i++) {
  const q = Gen.quick(k, lv), t = strip(q.q); n++; let want = null, m;
  if (/undefined|NaN/.test(t + q.a + q.t)) bad('글', q);
  if (q.v) { const hh = hand(q.v, 'hh'), mh = Math.round(hand(q.v, 'mh') / 6) % 60, h = Math.floor(((hh - mh * 0.5 + 360.01) % 360) / 30) || 12; want = mh ? `${h}시 ${mh}분` : `${h}시`; if (lv === 1 && mh % 30) bad('쉬움 시계', q); }
  else if (FACT[t]) want = FACT[t];
  else if ((m = t.match(/^(\d{4})의 (.)의 자리 숫자는\?$/))) want = m[1][P[m[2]]];
  else if ((m = t.match(/^(\d{4})에서 숫자 (\d)(은|는) 얼마를 나타낼까요\?$/))) { want = m[2] * 10 ** (3 - m[1].indexOf(m[2])); if (m[1].split(m[2]).length !== 2) bad('같은 숫자 두 번', q); if (('013678'.includes(m[2]) ? '은' : '는') !== m[3]) bad('조사', q); }
  else for (const [re, f] of RULE) if ((m = t.match(re))) { want = f(...m.slice(1).map(Number)); break; }
  if (want == null || String(want) !== strip(q.a)) bad('답', { t, a: q.a, want });
  if (!strip(q.t).replace(/ /g, '').includes(strip(q.a).replace(/ /g, '')) && !/나타내요/.test(q.t)) bad('한 줄 답', q);
  const nums = (t + ' ' + q.a).match(/\d+/g).map(Number); if (nums.some((x) => x > 9999 || x < 0)) bad('수 범위', q); if (k === 'add' && want > 99) bad('더한 값이 100 넘음', q); if (k === 'sub' && want < 1) bad('뺀 값', q); if (t.length > 24) bad('긴 문제', t);
}
for (const d of [2, 5, 9]) for (let i = 0; i < 300; i++) { n++; if (!strip(Gen.quick('mul', 1 + i % 3, [d]).q).startsWith(d + ' ×')) bad('고른 단', d); }
/* 말판 지도 */
const cnt = {};
for (const L of Object.values(Gen.RACE_LEN)) for (let C = 6; C <= 12; C++) for (const lv of [1, 2, 3]) for (let i = 0; i < 150; i++) {
  const M = Gen.raceMap(L, C, lv), last = L - 1, q = (x) => x > 0 && x < last && M.sq[x].kind === 'q'; n++;
  if (M.sq.length !== L || M.sq[0].kind !== 'start' || M.sq[last].kind !== 'goal' || M.sq[0].hole) bad('출발·도착', { L, C });
  if (new Set(M.cells.map(String)).size !== L) bad('겹친 칸', { L, C });
  M.cells.forEach(([r, c], x) => { if (c < 0 || c >= C) bad('밖', { L, C }); if (x && Math.abs(r - M.cells[x - 1][0]) + Math.abs(c - M.cells[x - 1][1]) !== 1) bad('끊긴 길', { L, C, x }); });
  M.sq.forEach((s, x) => { const w = s.hole ? 'hole' : s.kind; if (L === 44) (cnt[lv] = cnt[lv] || {})[w] = ((cnt[lv] || {})[w] || 0) + 1 / 1050;
    if (s.to == null) { if (w !== 'q' && w !== 'start' && w !== 'goal' && w !== 'box') bad('가는 곳 없음', s); if (w === 'box') for (let j = 0; j < 12; j++) { const b = Gen.raceBox(M, x); if (b.to != null && ((b.k === 'rocket') !== (b.to > x) || !(b.to === last || (q(b.to) && !M.sq[b.to].hole)))) bad('상자', b); } return; }
    const up = w === 'ladder'; if (up !== (s.to > x)) bad('방향', { w, x, to: s.to }); if (!q(s.to) || M.sq[s.to].hole) bad('도착한 칸이 보통 칸이 아님', { w, x, to: s.to });
    if (['ladder', 'snake'].includes(w) && Math.abs(M.cells[x][0] - M.cells[s.to][0]) !== 2) bad('줄', { w, x }); if (['slip', 'hole'].includes(w) && (x - s.to < 2 || x - s.to > 3)) bad('함정 칸 수', { x, to: s.to }); });
}
for (const lv in cnt) console.log('44칸 난이도' + lv, Object.entries(cnt[lv]).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));
console.log(`checked ${n}, failures: ${fails}`); process.exit(fails ? 1 : 0);
