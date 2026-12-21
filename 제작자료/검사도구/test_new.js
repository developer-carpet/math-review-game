// 새 단원 문제 생성기 독립 검증: node test_new.js <html 경로>
const fs = require('fs'), { check } = require('./check_types.js');
const html = fs.readFileSync(process.argv[2], 'utf8');
const Gen = new Function(html.match(/<script id="gen">([\s\S]*?)<\/script>/)[1] + '; return Gen;')();
let fails = 0, count = 0;
const bad = (msg, p) => { fails++; if (fails < 40) console.log('FAIL', msg, JSON.stringify(p && (p.check || p)).slice(0, 260), p && p.q ? strip(p.q).slice(0, 120) : ''); };
const strip = (s) => String(s).replace(/<span class="sq"><\/span>/g, '□').replace(/<br>/g, ' ').replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/\s+/g, ' ').trim();

/* 독립 구현: 수 읽기 */
function myRead(n) {
  const names = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'], s = String(n).split('').map(Number), place = ['천', '백', '십', ''];
  return s.map((d, i) => (d === 0 ? '' : (d === 1 && i < 3 ? '' : names[d]) + place[i])).join('');
}
const toCm = (t) => { let m = t.match(/(\d+) m(?: (\d+) cm)?/); if (m) return +m[1] * 100 + (+m[2] || 0); m = t.match(/(\d+) cm/); return +m[1]; };
const lens = (t) => [...t.matchAll(/(\d+) m(?: (\d+) cm)?|(\d+) cm/g)].map((m) => (m[3] ? +m[3] : +m[1] * 100 + (+m[2] || 0)));
const fmtL = (cm) => { const m = Math.floor(cm / 100), c = cm % 100; return m && c ? `${m} m ${c} cm` : m ? `${m} m` : `${c} cm`; };
const Q0 = (p) => strip(p.q);
const fmtT = (h, m) => (m ? h + '시 ' + m + '분' : h + '시');
const tableNums = (v) => { const tds = [...v.matchAll(/<td(?: class="([^"]*)")?>([\s\S]*?)<\/td>/g)].map((m) => (m[1] === 'miss' ? null : +strip(m[2]))); return tds; };
const graphCounts = (v) => { const n = +v.match(/--n:(\d+)/)[1]; const cells = [...v.matchAll(/<span class="(o|)"><\/span>/g)].map((m) => m[1] === 'o'); const c = Array(n).fill(0); cells.forEach((o, i) => { if (o) c[i % n]++; }); return c; };
const graphItems = (v) => [...v.matchAll(/<span class="gx">([^<]+)<\/span>/g)].map((m) => m[1]);
const tableItems = (v) => [...v.matchAll(/<th>([^<]+)<\/th>/g)].map((m) => m[1]).slice(1, 5);
const UNIT_OK = { 연필: 'cm', '교실 문': 'm', 버스: 'm', 지우개: 'cm', '교실 긴 쪽': 'm', '내 키': 'cm', 책상: 'cm', 수영장: 'm', 숟가락: 'cm', 기린: 'm', '칠판 긴 쪽': 'm', 운동화: 'cm', '학교 건물': 'm', 필통: 'cm' };

const seenT = {};
/* 표 그림 읽기: [{r, c, v, cls}] 와 행·열 머리 */
function readTable(V) {
  const op = V.includes('class="op">+') ? '+' : '×', trs = V.split('<tr>').slice(1).map((r) => [...r.matchAll(/<t([hd])(?: class="([^"]*)")?>([^<]*)<\/t[hd]>/g)].map((m) => ({ tag: m[1], cls: m[2] || '', t: m[3] })));
  const cols = trs[0].slice(1).map((x) => +x.t), cells = []; let ok = true;
  trs.slice(1).forEach((r) => { const rv = +r[0].t; r.slice(1).forEach((x, k) => { const e = op === '+' ? rv + cols[k] : rv * cols[k]; if (x.t !== '★' && +x.t !== e) ok = false; cells.push({ r: rv, c: cols[k], v: x.t === '★' ? null : +x.t, e, cls: x.cls }); }); });
  return { op, ok, cells, cols, rows: trs.slice(1).map((r) => ({ h: +r[0].t, cls: r[0].cls })) };
}
const FL = [null, ...Object.keys(Gen.FORMS).map((f) => [f])];
const ORDS = ['첫째', '둘째', '셋째', '넷째', '다섯째'];
for (const unit of ['num4', 'len', 'graph', 'rule']) for (const lv of [1, 2, 3]) for (const fl of FL) for (let i = 0; i < 900; i++) {
  const p = Gen.make(unit, lv, fl); count++;
  if (p.level !== lv || !Gen.FORMS[p.form]) bad('level/form tag', p);
  if (fl && p.form !== fl[0] && p.formAlt !== p.form) bad('form filter ' + fl + ' got ' + p.form, p); const c = p.check, A = strip(p.a), Q = strip(p.q), V = p.visual; seenT[p.type] = (seenT[p.type] || 0) + 1;
  if (!p.q || !p.a) bad('empty', p);
  if (/undefined|NaN|\[object/.test(p.q + p.a + p.ex + p.visual + p.sub)) bad('undefined text', p);
  try {
    switch (p.type) {
      case 'n1': {
        if (/^100이 10개/.test(Q)) { if (A !== '1000') bad('n1 a', p); }
        else if (/^1000은 (\d+)보다/.test(Q)) { const x = +Q.match(/^1000은 (\d+)/)[1]; if (+A !== 1000 - x) bad('n1 b', p); }
        else if (/^1000이 (\d)개이면/.test(Q)) { const k = +Q.match(/1000이 (\d)/)[1]; if (+A !== k * 1000 || !strip(p.ex).includes(myRead(k * 1000))) bad('n1 c', p); }
        else if (/^(\d)000은 1000이 몇 개/.test(Q)) { if (A !== `${Q[0]}개`) bad('n1 d', p); }
        else if (/^1000원짜리 지폐 (\d)장은/.test(Q)) { if (A !== `${Q.match(/지폐 (\d)/)[1]}000원`) bad('n1 e', p); }
        else if (/^(\d)000원이 되려면/.test(Q)) { if (A !== `${Q[0]}장`) bad('n1 f', p); }
        else bad('n1 form', p); break; }
      case 'n2': { const n = c.n, s = String(n);
        if (c.v === 0) { const m = Q.match(/1000이 (\d)개, 100이 (\d)개, 10이 (\d)개, 1이 (\d)개/); if (+A !== m[1] * 1000 + m[2] * 100 + m[3] * 10 + +m[4]) bad('n2 a', p); }
        else if (A !== `1000이 ${s[0]}개, 100이 ${s[1]}개, 10이 ${s[2]}개, 1이 ${s[3]}개` || !Q.startsWith(s)) bad('n2 b', p);
        if ((s.match(/0/g) || []).length > 1) bad('n2 zeros', p); break; }
      case 'n3': if (c.v === 0) { if (A !== myRead(+Q.match(/^(\d{4})/)[1])) bad('n3 read', p); } else if (myRead(+A) !== Q.match(/^(\S+?)(을|를) 수로/)[1]) bad('n3 write', p);
        if (/일천|일백|일십/.test(A + Q)) bad('n3 일', p); break;
      case 'n4': { const s = String(c.n);
        if (c.v === 0) { const pl = Q.match(/(천|백|십|일)의 자리/)[1], i = ['천', '백', '십', '일'].indexOf(pl); if (A !== s[i]) bad('n4 a', p); }
        else { const u = p.q.match(/<u>(\d)<\/u>/)[1], i = p.q.replace(/<span class="nw">|<\/span>.*/g, '').indexOf('<u>'); if (u !== s[i] || +A !== +u * 10 ** (3 - i)) bad('n4 b', p); }
        if (s.includes('0')) bad('n4 zero digit', p); break; }
      case 'n5': { const nums = Q.match(/[\d□]+/g).slice(0, 5);
        if (c.v === 0) { const known = nums.map((x, k) => [x, k]).filter(([x]) => x !== '□').map(([x, k]) => [+x, k]); const st = (known[1][0] - known[0][0]) / (known[1][1] - known[0][1]);
          const bi = nums.indexOf('□'); if (+A !== known[0][0] + st * (bi - known[0][1]) || ![1, 10, 100, 1000].includes(Math.abs(st))) bad('n5 a', p);
          known.forEach(([x, k]) => { if (x !== known[0][0] + st * (k - known[0][1])) bad('n5 seq', p); }); if (!strip(p.sub).startsWith(`${Math.abs(st)}씩 ${st < 0 ? '거꾸로 ' : ''}뛰어`)) bad('n5 sub', p); }
        else { const st = nums[1] - nums[0]; for (let k = 1; k < 4; k++) if (nums[k] - nums[k - 1] !== st) bad('n5 b seq', p); if (A !== `${Math.abs(st)}씩${st < 0 ? ' 거꾸로' : ''}`) bad('n5 b', p); }
        break; }
      case 'n6': { const [a, b] = Q.match(/\d{4}/g).map(Number); if (A !== `${a} ${a > b ? '>' : '<'} ${b}` || a === b || b < 1000) bad('n6', p); break; }
      case 'n7': { const nums = V.match(/\d{4}/g).map(Number); if (new Set(nums).size !== 3) bad('n7 distinct', p); const want = /큰/.test(Q) ? Math.max(...nums) : Math.min(...nums); if (+A !== want) bad('n7', p); break; }
      case 'n8': {
        let m;
        if ((m = Q.match(/지폐 (\d)장, 100원짜리 동전 (\d)개, 10원짜리 동전 (\d)개/))) { if (A !== `${m[1] * 1000 + m[2] * 100 + m[3] * 10}원`) bad('n8 a', p); }
        else if ((m = Q.match(/^100원짜리 동전 (\d+)개/))) { if (A !== `${m[1] * 100}원`) bad('n8 b', p); }
        else { m = Q.match(/저금통에 (\d+)원.*?(두|세|네) 달/); const k = { 두: 2, 세: 3, 네: 4 }[m[2]]; if (A !== `${+m[1] + 1000 * k}원`) bad('n8 c', p); }
        break; }
      case 'n9': { const [l, r] = Q.split(' < '); const valid = []; for (let x = 1; x <= 9; x++) { const L = +l.replace('□', x), Rr = +r.replace('□', x); if (L < Rr) valid.push(x); }
        if (A !== valid.join(', ') || valid.length < 2 || valid.length > 7) bad('n9', p); if (!/□/.test(Q) || [l, r].some((s) => s.replace('□', '0').length !== 4)) bad('n9 form', p); break; }
      case 'l1': { if (/^1 m는/.test(Q)) { if (A !== '100 cm') bad('l1 a', p); } else if (/^(\d) m는 몇 cm/.test(Q)) { if (toCm(A) !== +Q[0] * 100 || !A.endsWith('cm')) bad('l1 b', p); } else { const n = +Q.match(/^(\d+) cm/)[1]; if (A !== `${n / 100} m`) bad('l1 c', p); } break; }
      case 'l2': { const L = lens(Q)[0]; if (toCm(A) !== L) bad('l2 value', p); if (/몇 m 몇 cm/.test(Q) ? A !== fmtL(L) : A !== `${L} cm`) bad('l2 form', p); break; }
      case 'l3': { const v = c.v, xs = [...V.matchAll(/<text x="([\d.]+)"[^>]*>(\d+)<\/text>/g)].map((m) => [+m[1], +m[2]]); const ptr = +V.match(/<rect x="([\d.-]+)" y="6"/)[1] + 3;
        const at = xs.find(([x]) => Math.abs(x - ptr) < 1.5); if (!at || at[1] !== v || !A.startsWith(`${v} cm`) || !A.includes(fmtL(v))) bad('l3', p); break; }
      case 'l4': { const key = Object.keys(UNIT_OK).find((k) => Q.startsWith(k)); if (!key || A !== UNIT_OK[key]) bad('l4', p); break; }
      case 'l5': case 'l6': { const [a, b] = lens(Q); const t = p.type === 'l5' ? a + b : a - b; if (A !== fmtL(t) || t <= 0) bad(p.type, p);
        if (p.type === 'l5' ? (a % 100 + b % 100 > 99) : (a % 100 < b % 100)) bad(p.type + ' carry', p); break; }
      case 'l7': { const L = lens(Q); let t;
        if (/더 클까요/.test(Q)) { t = L[0] - L[1]; if (A !== `${t} cm`) bad('l7 h', p); }
        else { t = /이으면/.test(Q) ? L[0] + L[1] : L[0] - L[1]; if (A !== fmtL(t)) bad('l7', p); if (/이으면/.test(Q) ? L[0] % 100 + L[1] % 100 > 99 : L[0] % 100 < L[1] % 100) bad('l7 carry', p); }
        if (t <= 0) bad('l7 nonpos', p); break; }
      case 'l8': { const [a, b] = lens(Q); const s = a > b ? '>' : a < b ? '<' : '='; const parts = Q.split(' ○ '); if (A !== `${parts[0]} ${s} ${parts[1]}`) bad('l8', p); break; }
      case 'l9': { let m;
        if ((m = Q.match(/^학생 (\d+)명/))) { if (A !== `약 ${m[1] - 1} m`) bad('l9 a', p); }
        else if ((m = Q.match(/(\d+)걸음(?:을|이었)/))) { if (A !== `약 ${m[1] / 2} m`) bad('l9 b', p); }
        else { m = Q.match(/약 (\d+)번/); if (A !== `약 ${m[1]} m`) bad('l9 c', p); } break; }
      case 'g1': { const items = [...V.matchAll(/<span class="c\d">([^<]+)<\/span>/g)].map((m) => m[1]);
        if (/모두 몇 명/.test(Q)) { if (A !== `${items.length}명`) bad('g1 total', p); }
        else { const it = Q.match(/ (\S+?)(을|를) (좋아하는|기르고 싶은) 학생은/)[1]; if (A !== `${items.filter((x) => x === it).length}명`) bad('g1 count', p); } break; }
      case 'g2': case 'g4': { const t = tableNums(V), its = tableItems(V), cnt = t.slice(0, 4), tot = t[4];
        if (p.type === 'g4') { const i = cnt.indexOf(null), known = cnt.filter((x) => x != null); if (A !== `${tot - known.reduce((x, y) => x + y, 0)}명` || !Q.includes(its[i])) bad('g4', p); break; }
        if (tot == null) { if (A !== `${cnt.reduce((x, y) => x + y)}명`) bad('g2 total', p); }
        else { if (cnt.reduce((x, y) => x + y) !== tot) bad('g2 table total', p);
          if (/가장 많은/.test(Q)) { if (A !== its[cnt.indexOf(Math.max(...cnt))]) bad('g2 most', p); }
          else { const m = Q.match(/^(\S+?)(을|를) .*? 학생은 (\S+?)(을|를) /); const a = cnt[its.indexOf(m[1])], b = cnt[its.indexOf(m[3])]; if (A !== `${a - b}명` || a <= b) bad('g2 diff', p); } }
        break; }
      case 'g3': case 'g6': { const cnt = graphCounts(V), its = graphItems(V);
        if (cnt.filter((x) => x === Math.max(...cnt)).length !== 1 || cnt.filter((x) => x === Math.min(...cnt)).length !== 1) bad('graph ties', p);
        if (/몇 명인지/.test(Q)) { const it = Q.match(/보고 (\S+?)(을|를) /)[1]; if (A !== `${cnt[its.indexOf(it)]}명`) bad('g3 count', p); }
        else if (/가장 많은 학생이/.test(Q)) { if (A !== its[cnt.indexOf(Math.max(...cnt))]) bad('g3 most', p); }
        else if (/가장 적은 학생이/.test(Q)) { if (A !== its[cnt.indexOf(Math.min(...cnt))]) bad('g3 least', p); }
        else if (/차이/.test(Q)) { if (A !== `${Math.max(...cnt) - Math.min(...cnt)}명`) bad('g6 diff', p); }
        else { const t = +Q.match(/(\d)명보다 많은/)[1]; if (A !== its.filter((_, k) => cnt[k] > t).join(', ')) bad('g6 more', p); }
        break; }
      case 'g5': if (!/dtab|ograph/.test(V)) bad('g5 visual', p); if (c.i <= 2 && !(V.includes('dtab') && V.includes('ograph'))) bad('g5 pair', p); break;
      case 'r9': { const Q = Q0(p);
        if (c.i === 7) { const tds = [...V.matchAll(/<td class="w\d hl">(\d+)<\/td>/g)].map((m) => +m[1]); if (tds.length < 4) bad('r9 cal hl', p); tds.forEach((x, k) => { if (k && x - tds[k - 1] !== 7) bad('r9 cal step', p); }); if (A !== '7씩') bad('r9 cal', p); break; }
        const T = readTable(V); if (!T.ok) bad('r9 table nums', p);
        const hl = T.cells.filter((x) => /\bhl\b/.test(x.cls)), pr = T.cells.filter((x) => /\bpr\b/.test(x.cls));
        if (c.i <= 3) { if (T.op !== '+' || hl.length !== 4) bad('r9 add hl', p);
          const vals = hl.map((x) => x.v), ar = Q.match(/(→|↓|↘|↙) 방향/)[1];
          const geo = { '→': (a, b) => b.r === a.r && b.c === a.c + 1, '↓': (a, b) => b.c === a.c && b.r === a.r + 1, '↘': (a, b) => b.r === a.r + 1 && b.c === a.c + 1, '↙': (a, b) => b.r === a.r + 1 && b.c === a.c - 1 }[ar];
          const seq = ar === '↙' ? hl.slice().sort((a, b) => a.r - b.r) : hl; for (let k = 1; k < 4; k++) if (!geo(seq[k - 1], seq[k])) bad('r9 geometry ' + ar, p);
          if (ar === '↙') { if (new Set(vals).size !== 1 || A !== '모두 같은 수예요.') bad('r9 anti', p); }
          else { const d = vals[1] - vals[0]; vals.forEach((v, k) => { if (k && v - vals[k - 1] !== d) bad('r9 step', p); }); if (A !== d + '씩') bad('r9 add ans', p); } }
        else if (c.i === 4) { if (hl.some((x) => x.r !== 5) || hl.length !== 9 || A !== '5와 0이 번갈아 나와요.') bad('r9 five', p); hl.forEach((x, k) => { if (x.v % 10 !== (k % 2 ? 0 : 5)) bad('r9 five digits', p); }); }
        else if (c.i === 5) { if (!hl.length || hl.some((x) => x.r % 2 || x.v % 2) || A !== '짝수예요.') bad('r9 even', p); }
        else if (c.i === 6) { if (pr.length !== 2 || pr[0].v !== pr[1].v || pr[0].r !== pr[1].c || pr[0].c !== pr[1].r || hl.some((x) => x.r !== x.c) || A !== '서로 같아요.') bad('r9 fold', p); }
        break; }
      case 'nv': { const n = ['m1000', 'm100', 'm10', 'm1'].map((k) => (V.match(new RegExp('class="spr ' + k + '"', 'g')) || []).length);
        if (+A !== n[0] * 1000 + n[1] * 100 + n[2] * 10 + n[3] || +A < 1000 || +A > 9999) bad('nv', p); break; }
      case 'ns': { const Q = Q0(p); let m, want;
        if ((m = Q.match(/지폐를 (\d)장 모았어요/))) want = m[1] * 1000 + '원';
        else if ((m = Q.match(/한 (상자|묶음|봉지)에 100(개|장)씩 들어 있어요\. 10\1에/))) want = '1000' + m[2];
        else if ((m = Q.match(/1000개씩 (\d)상자, 100개씩 (\d)봉지, 10개씩 (\d)줄/))) want = m[1] * 1000 + m[2] * 100 + m[3] * 10 + '개';
        else if ((m = Q.match(/저금통에 (\d+)원이 있어요\. 100원짜리 동전 (\d)개/))) want = +m[1] + 100 * m[2] + '원';
        else if ((m = Q.match(/(\S+)네 마을 도서관에는 책이 (\d+)권, (\S+)네 마을 도서관에는 책이 (\d+)권/))) { want = (+m[2] > +m[4] ? m[1] : m[3]) + '네 마을'; if (m[2] === m[4] || m[1] === m[3]) bad('ns tie', p); }
        else if ((m = Q.match(/지폐 (\d)장과 100원짜리 동전 (\d+)개/))) want = m[1] * 1000 + m[2] * 100 + '원';
        else if ((m = Q.match(/사과를 (\d+)개 땄어요\. 오늘 1000개를/))) want = +m[1] + 1000 + '개';
        else bad('ns form', p);
        if (A !== want || +A.replace(/\D/g, '') > 9999) bad('ns', p); break; }
      case 'lb': { const Q = Q0(p); let m, ok = true;
        if ((m = Q.match(/^(\d) m = □ cm$/))) ok = +A === m[1] * 100;
        else if ((m = Q.match(/^(\d+) cm = □ m (\d+) cm$/))) ok = +A === Math.floor(m[1] / 100) && m[1] % 100 === +m[2];
        else if ((m = Q.match(/^(\d) m (\d+) cm = □ cm$/))) ok = +A === m[1] * 100 + +m[2];
        else if ((m = Q.match(/^(.+) \+ □ = (.+)$/))) ok = toCm(A) === toCm(m[2]) - toCm(m[1]) && toCm(A) > 0 && A === fmtL(toCm(A));
        else if ((m = Q.match(/^(.+) − □ = (.+)$/))) ok = toCm(A) === toCm(m[1]) - toCm(m[2]) && toCm(A) > 0 && A === fmtL(toCm(A));
        else ok = false;
        if (!ok) bad('lb', p); break; }
      case 'ls': { const Q = Q0(p); let m, want;
        if ((m = Q.match(/길이는 (\d) m (\d+) cm예요\. .*몇 cm일까요/))) want = m[1] * 100 + +m[2] + ' cm';
        else if ((m = Q.match(/키는 (\d+) cm예요\. .*몇 m 몇 cm/))) want = fmtL(+m[1]);
        else if ((m = Q.match(/^(\S+)의 키는 1 m (\d+) cm이고, (\S+)의 키는 (\d+) cm예요/))) { want = 100 + +m[2] > +m[4] ? m[1] : m[3]; if (100 + +m[2] === +m[4]) bad('ls tie', p); }
        else if ((m = Q.match(/길이가 (.+?)인 끈과 (.+?)인 끈을/))) want = fmtL(toCm(m[1]) + toCm(m[2]));
        else if ((m = Q.match(/높이가 1 m (\d+) cm인 책장 위에 높이가 (\d+) cm인/))) want = fmtL(100 + +m[1] + +m[2]);
        else if ((m = Q.match(/(\d) m (\d+) cm인 끈에서 (\d+) cm를 잘라/))) want = fmtL(m[1] * 100 + +m[2] - m[3]);
        else bad('ls form', p);
        if (A !== want) bad('ls', p); break; }
      case 'gs': { const Q = Q0(p), its = [...Q.matchAll(/(\S+) (\d+)명(?=,|이에요)/g)].map((m) => [m[1], +m[2]]), cnt = its.map((x) => x[1]); let m, want;
        if (/모두 (\d+)명이고/.test(Q)) { const tot = +Q.match(/모두 (\d+)명이고/)[1]; want = tot - cnt.reduce((a, b) => a + b, 0) + '명'; if (its.length !== 3 || parseInt(want) < 1) bad('gs3 form', p); }
        else if (/모두 몇 명/.test(Q)) want = cnt.reduce((a, b) => a + b, 0) + '명';
        else if (/가장 많은 친구들이/.test(Q)) { const mx = Math.max(...cnt); if (cnt.filter((x) => x === mx).length !== 1) bad('gs tie', p); want = its[cnt.indexOf(mx)][0]; }
        else if ((m = Q.match(/(\S+?)(을|를) \S+ (?:싶은 )?학생은 (\S+?)(을|를) /))) { const a = cnt[its.findIndex((x) => x[0] === m[1])], b = cnt[its.findIndex((x) => x[0] === m[3])]; want = a - b + '명'; if (a <= b) bad('gs diff sign', p); }
        else if (/몇 명 차이/.test(Q)) want = Math.max(...cnt) - Math.min(...cnt) + '명';
        else bad('gs form', p);
        if (A !== want) bad('gs', p); break; }
      case 'rs': { const Q = Q0(p); let m, want;
        if ((m = Q.match(/월요일에 줄넘기를 (\d+)번 했어요\. 날마다 (\d)번씩/))) want = +m[1] + 3 * m[2] + '번';
        else if ((m = Q.match(/구슬을 (.+?) … 순서로 꿰었어요\. (\d+)번째/))) { const cs = m[1].split(', '), k = cs.indexOf(cs[0], 1); if (k < 2 || cs.slice(k).some((x, j) => x !== cs[j])) bad('rs beads', p); want = cs[(m[2] - 1) % k]; }
        else if ((m = Q.match(/첫째 버스가 (\d+)시에 출발해요\. 버스는 (\d+)분마다/))) want = fmtT(+m[1], 3 * m[2]);
        else if ((m = Q.match(/첫째 줄에 (\d+)개, 둘째 줄에 (\d+)개, 셋째 줄에 (\d+)개/))) { const d = m[2] - m[1]; if (m[3] - m[2] !== d) bad('rs chairs', p); want = +m[1] + 4 * d + '개'; }
        else if ((m = Q.match(/매주 (.)요일에 .*첫째 (.)요일이 (\d+)일이면, (\S+) (.)요일은/))) { const k = ORDS.indexOf(m[4]); if (m[1] !== m[2] || m[2] !== m[5] || k < 1) bad('rs day', p); want = +m[3] + 7 * k + '일'; if (parseInt(want) > 31) bad('rs day range', p); }
        else bad('rs form', p);
        if (A !== want) bad('rs', p); break; }
      case 'r1': { const svgs = V.split(/(?=<svg|<span class="blank")/).filter((s) => /^<svg|^<span class="blank"/.test(s)); const keys = svgs.map((s) => (s.startsWith('<span') ? '?' : s.replace(/<\/svg>.*$/s, '')));
        const bi = keys.indexOf('?'); const pat = c.pat.length; for (let k = 0; k < keys.length; k++) if (k !== bi && k >= pat && k - pat !== bi && keys[k] !== keys[k - pat]) bad('r1 periodic', p);
        const ansSvg = p.a.match(/<svg[\s\S]*?<\/svg>/)[0].replace(/<\/svg>$/, ''); if (ansSvg !== keys[bi - pat]) bad('r1 answer', p);
        const nm = { '#FF4F5E': '빨간색', '#46B8FF': '파란색', '#FFD23C': '노란색', '#4CDB6E': '초록색' }[ansSvg.match(/color:(#\w+)/)[1]]; if (!A.startsWith(nm)) bad('r1 name', p); break; }
      case 'mt': case 'r2': case 'r5': {
        if (!V.includes('★')) { if (/몇씩 커질까요/.test(Q)) { if (A !== `${Q.match(/(\d)단/)[1]}씩`) bad('r5 c', p); } else { const [a, b] = Q.match(/(\d) × (\d)/).slice(1).map(Number), want = []; for (let x = 2; x <= 9; x++) if ((a * b) % x === 0 && (a * b) / x >= 2 && (a * b) / x <= 9 && !(x === a && (a * b) / x === b)) want.push(`${x} × ${(a * b) / x}`); if (A !== want.join(', ') || !A.includes(`${b} × ${a}`)) bad('r5 b', p); } break; }
        const op = V.includes('class="op">+') ? '+' : '×', rows = V.split('<tr>').slice(1).map((r) => [...r.matchAll(/<t[hd][^>]*>([^<]*)<\/t[hd]>/g)].map((m) => m[1]));
        const cols = rows[0].slice(1).map(Number); let ok = true, ans = null;
        rows.slice(1).forEach((r) => { const rv = +r[0]; r.slice(1).forEach((v, k) => { const e = op === '+' ? rv + cols[k] : rv * cols[k]; if (v === '★') ans = e; else if (+v !== e) ok = false; }); });
        if (!ok || +A !== ans) bad('r2/r5 table', p); break; }
      case 'r3': case 'r7': { const nums = Q.split(', '); const known = nums.map((x, k) => [x, k]).filter(([x]) => x !== '□').map(([x, k]) => [+x, k]); const st = known[1][0] - known[0][0] === 0 ? 0 : (known[1][0] - known[0][0]) / (known[1][1] - known[0][1]);
        known.forEach(([x, k]) => { if (x !== known[0][0] + st * (k - known[0][1])) bad('r3 seq', p); }); const bi = nums.indexOf('□'); if (+A !== known[0][0] + st * (bi - known[0][1]) || +A < 1) bad('r3', p); break; }
      case 'r4': case 'r10': { const cs = [...V.matchAll(/쌓기나무 (\d+)개/g)].map((m) => +m[1]); const d1 = cs[1] - cs[0], d2 = cs[2] - cs[1];
        const next = d1 === d2 ? cs[2] + d2 : cs[2] + d2 + (d2 - d1); if (A !== `${next}개`) bad('r4', p);
        V.split('<svg').slice(1).forEach((s, k) => { const n = (s.match(/<rect/g) || []).length; if (n !== cs[k]) bad('r4 drawn', p); }); break; }
      case 'r6': { if (V) { const cells = [...V.split('<table')[1].matchAll(/<td(?: class="([^"]*)")?>([^<]*)<\/td>/g)].map((m) => ({ cls: m[1] || '', t: m[2] }));
          const days = cells.filter((x) => x.t !== '' || x.cls === 'star'); for (let k = 0; k < days.length; k++) if (days[k].cls !== 'star' && +days[k].t !== k + 1) bad('r6 cal order', p);
          const mon = +Q.match(/^(\d+)월/)[1], md = { 1: 31, 3: 31, 4: 30, 5: 31, 6: 30, 7: 31, 8: 31, 9: 30, 10: 31, 11: 30, 12: 31 }[mon]; if (days.length !== md) bad('r6 days', p);
          if (cells.length % 7) bad('r6 grid', p);
          if (/★/.test(Q)) { const si = cells.findIndex((x) => x.cls === 'star'); if (A !== `${+cells[si - 7].t + 7}일`) bad('r6 star', p); }
          else { const w = '일월화수목금토'.indexOf(Q.match(/(.)요일은 모두/)[1]); const n = cells.filter((x, k) => k % 7 === w && x.t !== '').length; if (A !== `${n}번`) bad('r6 count', p); } }
        else { const m = Q.match(/(\d+)일은 (.)요일이에요. 같은 달 (\d+)일은/); const w = '일월화수목금토'.indexOf(m[2]), d = +m[3] - +m[1]; if (d % 7 || A !== `${m[2]}요일`) bad('r6 week', p); }
        break; }
      case 'r8': { const reds = [...V.matchAll(/<svg class="rot"[\s\S]*?<\/svg>/g)].map((m) => [...m[0].matchAll(/<rect x="(\d+)" y="(\d+)" width="12"[^>]*fill="(#\w+)"/g)].findIndex((r) => r[3] === '#FF4F5E'));
        const d = ((reds[1] - reds[0]) % 4 + 4) % 4; if (d !== 1 && d !== 3) bad('r8 step', p); for (let k = 1; k < reds.length; k++) if (((reds[k] - reds[k - 1]) % 4 + 4) % 4 !== d) bad('r8 seq', p);
        const want = (reds[reds.length - 1] + d) % 4; if (A !== ['위', '오른쪽', '아래', '왼쪽'][want]) bad('r8', p); break; }
      default: { const r = check(p); if (r !== '') bad(r === null ? 'unknown type ' + p.type : p.type + ' ' + r, p); }
    }
  } catch (e) { bad('exception ' + e.message, p); }
}
console.log('types:', JSON.stringify(seenT));

/* 징검다리: 모든 단원 조합 */
const ALL = ['add', 'num4', 'mul', 'len', 'time', 'graph', 'rule'];
let chainNull = 0, short = 0; const t0all = Date.now();
for (let mask = 1; mask < 128; mask++) { const us = ALL.filter((_, i) => mask & (1 << i));
  for (const len of [3, 4, 5]) for (let i = 0; i < 25; i++) {
    const t0 = Date.now(), ch = Gen.chain(us, len); count++;
    if (Date.now() - t0 > 400) bad(`chain slow ${Date.now() - t0}ms ${us} ${len}`);
    if (!ch) { chainNull++; continue; }
    const vals = [ch[0].x];
    ch.forEach((s, k) => {
      if (!us.includes(s.unit)) bad('chain unit', s);
      if (k > 0 && s.x !== ch[k - 1].a) bad('chain link', s);
      const x = s.x, Q = strip(s.q); let e;
      switch (s.op) {
        case '+': e = x + s.y; break; case '-': e = x - s.y; break; case '/5': e = x / 5; break; case '*5': e = x * 5; break; case '60-': e = 60 - x; break; case '60+': e = 60 + x; break; case '-60': e = x - 60; break;
        case '*': e = x * s.y; break; case 'div': e = x / s.y; break;
        case 'make': { const m = Q.match(/100이 (\d)개, 10이 (\d)개, 1이 (\d)개/); e = x * 1000 + m[1] * 100 + m[2] * 10 + +m[3]; break; }
        case 'skip': { const m = Q.match(/보다 (\d+) (큰|작은)/); e = x + (m[2] === '큰' ? 1 : -1) * m[1]; break; }
        case 'digit': { const i = ['천', '백', '십', '일'].indexOf(Q.match(/(천|백|십|일)의 자리/)[1]); e = +String(x)[i]; break; }
        case 'm2cm': e = x * 100 + +Q.match(/m (\d+) cm/)[1]; break;
        case 'split': e = Math.floor(x / 100); if (!Q.includes(`□ m ${x % 100} cm`)) bad('split q', s); break;
        default: bad('op ' + s.op, s);
      }
      if (e !== s.a || !Number.isInteger(e) || e < 1) bad(`chain calc ${s.op}`, s);
      if (s.type === 'gTot') { const ns = Q.match(/\d+(?=명)/g); if (k === 0 && +ns[0] + +ns[1] + +ns[2] !== s.a) bad('gTot', s); }
      if (s.type === 'gPart' && s.a < 1) bad('gPart', s);
      if (s.type === 'rseq') { const d = +Q.match(/(\d)씩/)[1]; if (s.a !== x + 3 * d) bad('rseq', s); }
      if (s.type === 'rcal' && (s.a < 1 || s.a > 31)) bad('rcal', s);
      if (k === 0 && !Q.includes(String(x))) bad('first shows x', s);
      if (k > 0 && !s.q.includes(`${'①②③④⑤'[k - 1]}의 답`)) bad('ref chip', s);
      vals.push(s.a);
    });
    if (new Set(vals).size !== vals.length) bad('chain repeats', vals);
    if (new Set(ch.map((s) => s.unit)).size < Math.min(us.length, len, 3)) short++;
  } }
console.log(`chain null: ${chainNull}, fewer units: ${short}, time ${Date.now() - t0all}ms`);

/* 숫자 카드: 네 자리 수 */
for (const k of ['max4', 'min4', 'near4']) for (let i = 0; i < 2000; i++) { const r = Gen.cards(k); count++;
  const d = r.digits, all = []; for (const a of d) for (const b of d) for (const c of d) for (const e of d) if (new Set([a, b, c, e]).size === 4) all.push(+`${a}${b}${c}${e}`);
  const vals = r.list.map(Number);
  vals.forEach((v) => { if (String(v).split('').sort().join() !== d.slice().sort().join()) bad('card4 digits', r); });
  if (k === 'max4' && (vals.length !== 1 || vals[0] !== Math.max(...all))) bad('max4', r);
  if (k === 'min4' && (vals.length !== 1 || vals[0] !== Math.min(...all))) bad('min4', r);
  if (k === 'near4') { const dist = Math.min(...all.map((v) => Math.abs(v - r.target))); const want = [...new Set(all.filter((v) => Math.abs(v - r.target) === dist))].sort((x, y) => x - y); if (vals.join() !== want.join()) bad('near4', r); }
}
/* 폭탄: 뛰어 세기 */
for (let i = 0; i < 3000; i++) { const sk = Gen.skipTopic(), m = Gen.bombMission('skip', sk), q = strip(m.q), a = strip(m.a); count++; let mm;
  if (sk.start < 1000 || sk.start + 30 * sk.step > 9999) bad('skip topic range', sk);
  if ((mm = q.match(/^(\d+)보다 (\d+) 큰 수와 (\d+) 작은/))) { if (a !== `${+mm[1] + +mm[2]}, ${mm[1] - mm[3]}`) bad('skip pm', m); }
  else if ((mm = q.match(/^(\d+)(을|를) 읽어/))) { if (a !== myRead(+mm[1])) bad('skip read', m); }
  else if ((mm = q.match(/^1000이 (\d)개, 100이 (\d)개, 10이 (\d)개/))) { if (+a !== mm[1] * 1000 + mm[2] * 100 + mm[3] * 10) bad('skip make', m); }
  else if ((mm = q.match(/^(\d+)부터 100씩 거꾸로 5번/))) { if (a !== [1, 2, 3, 4, 5].map((k) => mm[1] - 100 * k).join(', ')) bad('skip back', m); }
  else bad('skip form ' + q, m);
}
/* 조사 */
[[1000, '을'], [5702, '를'], [2050, '을'], [9444, '를'], [1853, '을']].forEach(([n, j]) => { if (Gen.eul(n) !== n + j) bad('josa ' + n); });
[['사과', false], ['귤', true], ['수영', true], ['봄', true], ['강아지', false]].forEach(([s, b]) => { if (Gen.hb(s) !== b) bad('hb ' + s); });
console.log(`checked ${count} items, failures: ${fails}`);
process.exit(fails ? 1 : 0);
