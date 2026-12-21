// 힌트 검사: node test_hints.js <hintOf가 들어간 html> [samples.txt]   (환경 변수 PER=문제 수 조절, MAXS=종류마다 예시 수)
// 문제 글(q)과 보이는 표·그림만 읽어 힌트를 따로 계산해 맞춰 봐요. (hints.js의 계산을 빌려 쓰지 않아요)
const fs = require('fs');
const html = fs.readFileSync(process.argv[2], 'utf8'), outFile = process.argv[3];
const genSrc = html.match(/<script id="gen">([\s\S]*?)<\/script>/)[1];
const Gen = new Function(genSrc + '; return Gen;')();
const hm = html.match(/^([ \t]*)const hintOf = \(\(\) => \{[\s\S]*?^\1\}\)\(\);/m);
if (!hm) { console.log('FAIL: html에서 hintOf를 찾지 못했어요'); process.exit(1); }
const hintOf = new Function('Gen', hm[0] + '; return hintOf;')(Gen);

const strip = (s) => String(s || '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<span class="sq"><\/span>/g, '□').replace(/<br>/g, ' ').replace(/<\/(td|th|tr|caption)>/g, ' ').replace(/<\/span><span/g, '</span> <span').replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/\s+/g, ' ').trim();
const N = (s) => (s.match(/\d+/g) || []).map(Number);
let fails = 0, count = 0;
const seen = {}, failBy = {}, kinds = {};
const bad = (msg, p, h) => { fails++; const k = p.type + ': ' + msg; failBy[k] = (failBy[k] || 0) + 1; if (failBy[k] <= 2) console.log('FAIL', k, '|', strip(p.q), '|', strip(p.a), '|', h); };

/* 조사 검사: 수를 우리말로 읽은 끝소리로 따로 판단해요 */
const RD = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
const lastSound = (t) => { if (/^0+$/.test(t)) return '영'; if (!t.endsWith('0')) return RD[+t.slice(-1)]; return ['십', '백', '천', '만'][t.match(/0+$/)[0].length - 1]; };
const jong = (ch) => (ch.charCodeAt(0) - 0xAC00) % 28;
function josaBad(h) {
  for (const m of h.matchAll(/([0-9]+|[가-힣□])('?)(으로|이에요|예요|을|를|이|가|은|는|과|와|로)(?=[ .,?!]|$)/g)) {
    const j3 = m[3];
    if (m[1] === '□') { if (['을', '이', '은', '과', '으로'].includes(j3)) return m[0]; continue; }
    if (!/\d/.test(m[1])) { /* 한글 낱말 뒤는 헷갈리지 않는 을/를, 과/와만 */
      if (['을', '를', '과', '와'].includes(j3) && (jong(m[1]) > 0) !== (j3 === '을' || j3 === '과')) return m[0];
      continue;
    }
    const j = jong(lastSound(m[1])), b = j > 0;
    if (j3 === '으로') { if (!b || j === 8) return m[0]; } else if (j3 === '로') { if (b && j !== 8) return m[0]; } else if (['이에요', '을', '이', '은', '과'].includes(j3) !== b) return m[0];
  }
  return '';
}

/* 종류마다 문제 글에서 다시 계산해 힌트와 맞춰 봐요 */
const PLN = ['천', '백', '십', '일'], D4 = (n) => String(n).padStart(4, '0').split('').map(Number);
const dtab = (V) => [...V.matchAll(/<td(?: class="([^"]*)")?>([\s\S]*?)<\/td>/g)].map((m) => (m[1] === 'miss' ? null : +strip(m[2])));
const raw = (V) => [...V.matchAll(/<span class="c\d">([^<]+)</g)].map((m) => m[1]);
const ocol = (V) => { const n = +V.match(/--n:(\d+)/)[1], c = Array(n).fill(0); [...V.matchAll(/<span class="(o|)"><\/span>/g)].forEach((m, i) => { if (m[1]) c[i % n]++; }); return c; };
const clockOf = (V) => [...V.matchAll(/aria-label="시계 (\d+)시(?: (\d+)분)?"/g)].map((m) => [+m[1], +(m[2] || 0)]);
const T_ = (s) => [...s.matchAll(/(\d+)시(?!간)(?: (\d+)분)?/g)].map((m) => [+m[1], +(m[2] || 0)]);
const LEN = (s) => [...s.matchAll(/(\d+) m (\d+) cm|(\d+) cm|(\d+) m\b/g)].map((m) => (m[1] ? +m[1] * 100 + +m[2] : m[3] ? +m[3] : +m[4] * 100));
const pairsIn = (h) => [...h.matchAll(/(\d+) ([+−×]) (\d+)/g)].map((m) => [+m[1], m[2], +m[3]]);
const items3 = (V) => [...V.matchAll(/<span>[①②③] (\d+) (.) (\d+)<\/span>/g)].map((m) => [+m[1], m[2], +m[3]]);

function addSub(a, b, op, h, e) {
  const x = a % 10, y = b % 10;
  if (op === '+') {
    const c1 = x + y >= 10, c2 = a + b >= 100;
    e.need(c1 === /받아올림/.test(h), '받아올림 여부'); e.need(!/받아내림/.test(h), '받아내림이 나옴');
    if (c1) e.need(c2 === /두 번|십의 자리에서도/.test(h), '받아올림 횟수');
    if (/일의 자리 \d/.test(h)) { const m = h.match(/일의 자리 (\d)[과와] (\d)/); e.need(m && +m[1] === x && +m[2] === y, '일의 자리 수'); }
  } else {
    e.need((x < y) === /받아내림/.test(h), '받아내림 여부'); e.need(!/받아올림/.test(h), '받아올림이 나옴');
    const m = h.match(/(\d)에서 (\d)[을를] 뺄 수 없/); if (m) e.need(+m[1] === x && +m[2] === y, '일의 자리 수');
    const m2 = h.match(/해서 (\d+)에서 (\d)[을를]/); if (m2) e.need(+m2[1] === 10 + x && +m2[2] === y, '받아내림한 수');
    const m3 = h.match(/십의 자리 (\d)[은는] (\d)[이가] 돼요/); if (m3) e.need(+m3[1] === Math.floor(a / 10) && +m3[2] === Math.floor(a / 10) - 1, '십의 자리 변화');
  }
}
/* □ 문제: 힌트에 적힌 마지막 계산이 실제 정답을 내는지 */
function inverse(h, ans, e) {
  const t = h.match(/(\d+)에 (\d+)[을를] 다시 더해요/), m = h.match(/(\d+)에서 (\d+)[을를] 빼/g); let v = null;
  if (t) v = +t[1] + +t[2]; else if (m) { const r = m[m.length - 1].match(/(\d+)에서 (\d+)/); v = r[1] - r[2]; }
  e.need(v === ans, `□ 계산 ${v} ≠ ${ans}`);
}
/* m끼리, cm끼리 따로 계산 */
function lenOps(h, A, B, add, e) {
  const ps = pairsIn(h), op = add ? '+' : '−';
  e.need(/더해/.test(h) === add && /빼/.test(h) === !add, '더하기·빼기');
  if (ps.length) e.need(ps.length === 2 && ps[0][0] === Math.floor(A / 100) && ps[0][2] === Math.floor(B / 100) && ps[1][0] === A % 100 && ps[1][2] === B % 100 && ps.every((x) => x[1] === op), '길이 수');
  else e.need(/m는 m끼리, cm는 cm끼리/.test(h), 'm끼리, cm끼리');
  e.need(add ? A % 100 + B % 100 < 100 : A % 100 >= B % 100, 'cm에서 받아올림·내림이 생기는 문제');
}
function cmp(a, b, h, e) {
  const x = D4(a), y = D4(b), i = x.findIndex((v, k) => v !== y[k]), m = h.match(/([천백십일])의 자리 숫자 (\d)[과와] (\d)[을를]/);
  e.need(m && m[1] === PLN[i] && +m[2] === x[i] && +m[3] === y[i], '비교할 자리');
  e.need(i === 0 ? !/같아요/.test(h) : h.startsWith(PLN.slice(0, i).join(', ') + '의 자리 숫자가 같아요'), '같은 자리');
}

const CK = {
  add2(p, Q, h, e) { const m = Q.match(/^(\d+) ([+−]) (\d+)/); addSub(+m[1], +m[3], m[2] === '+' ? '+' : '-', h, e); },
  as(p, Q, h, e) {
    const [a, b] = N(Q), ans = N(strip(p.a))[0], op = ans === a + b ? '+' : '-';
    e.need(ans === a + b || ans === a - b, '식'); addSub(a, b, op, h, e);
    e.need(op === '+' ? /더해요|더하고/.test(h) && /모두/.test(Q) : /빼/.test(h) && /더 많은지/.test(h) === /더 많을까요/.test(Q), '이야기에 맞는 계산');
  },
  blank(p, Q, h, e) { inverse(h, +strip(p.a), e); },
  a8(p, Q, h, e) {
    const m = Q.match(/^(\d+) ([+−]) (\d+) ([+−]) (\d+)/);
    e.need(h.includes(`${m[1]} ${m[2]} ${m[3]}`), '앞의 식');
    e.need(new RegExp(m[4] === '+' ? `답에 ${m[5]}[을를] 더해요` : `답에서 ${m[5]}[을를] 빼요`).test(h), '뒤의 식');
  },
  ac(p, Q, h, e) {
    const L = items3(p.visual), s = L.map((x) => x[1]);
    e.need(L.length === 3 && /가장 큰/.test(Q) === /가장 큰/.test(h), '큰·작은');
    e.need(s.includes('+') === /받아올림/.test(h) && s.includes('−') === /받아내림/.test(h), '받아올림·내림');
    for (const [a, o, b] of L) e.need(o === '+' ? a % 10 + b % 10 >= 10 : a % 10 < b % 10, '받아올림·내림이 없는 식');
  },
  a11(p, Q, h, e) { e.need(N(h)[0] === Math.max(...N(Q).slice(0, 3)), '가장 큰 수'); },

  n1(p, Q, h, e) {
    const n = N(Q);
    if (/보다 얼마만큼/.test(Q)) e.need(h.includes(n[1] === 900 ? '백 모형이 몇' : n[1] === 990 ? '십 모형이 몇' : '999에서'), '부족한 모형');
    else if (/^100이/.test(Q)) e.need(/900 다음/.test(h), '900 다음');
    else if (/번 뛰어/.test(h)) e.need(N(strip(p.a))[0] === N(h)[0] * N(h)[1], '뛰어 세기');
    else e.need(h.includes(String(n.find((x) => x >= 2000))) && /천의 자리/.test(h), '천의 자리');
  },
  n2(p, Q, h, e) { const z = /얼마일까요/.test(Q) && String(N(strip(p.a))[0]).includes('0'); e.need(z === /0개인/.test(h), '0인 자리'); },
  n3(p, Q, h, e) {
    const n = String(N(Q)[0] || N(strip(p.a))[0]);
    e.need(n.includes('0') === /0/.test(h), '0인 자리'); e.need(n.slice(0, 3).includes('1') === /'일'|1/.test(h), '1인 자리');
  },
  n4(p, Q, h, e) {
    const m = h.match(/만약 ([천백십일])의 자리라면 (\d+)[이가] (\d)개/);
    if (!m) return e.need(h.includes(Q.match(/([천백십일])의 자리/)[1] + '의 자리를 찾아요'), '자리');
    const d = +Q.match(/숫자 (\d)/)[1]; e.need(+m[2] === 10 ** (3 - PLN.indexOf(m[1])) && +m[3] === d && m[2] * m[3] !== +strip(p.a), '자리 보기');
  },
  n5(p, Q, h, e) {
    if (/몇씩/.test(strip(p.sub))) {
      const s = N(Q), m = N(h), k = s.indexOf(m[0]);
      e.need(k >= 0 && s[k + 1] === m[1], '이웃한 수'); return e.need(D4(m[0]).filter((x, i) => x !== D4(m[1])[i]).length === 1, '한 자리만 바뀌는 쌍');
    }
    const m = h.match(/^(\d+)보다 (\d+)만큼 더 (큰|작은)/), ans = +strip(p.a), prev = +m[1];
    e.need(prev + (m[3] === '큰' ? +m[2] : -m[2]) === ans && Q.includes(m[1]), '앞의 수');
    const ch = D4(prev).map((x, i) => (x !== D4(ans)[i] ? i : -1)).filter((i) => i >= 0), lo = ch[ch.length - 1];
    if (/만 하나/.test(h)) e.need(ch.length === 1 && h.includes(`${PLN[lo]}의 자리 숫자만`) && /커져요/.test(h) === ans > prev, '바뀌는 자리');
    else e.need(ch.length > 1 && h.includes(`${PLN[lo]}의 자리가 ${D4(prev)[lo]}`) && h.includes(`${PLN[lo - 1]}의 자리도 바뀌어요`), '윗자리');
  },
  n6(p, Q, h, e) { const [a, b] = N(Q); cmp(a, b, h, e); },
  n7(p, Q, h, e) {
    const L = N(strip(p.visual)), ans = +strip(p.a), k = L.filter((x) => D4(x)[1] === D4(ans)[1]).length;
    e.need(L.length === 3 && new Set(L.map((x) => D4(x)[0])).size === 1 && /가장 큰/.test(h) === /가장 큰/.test(Q), '천의 자리'); e.need((k > 1) === /같으면 십의/.test(h), '십의 자리까지');
  },
  make(p, Q, h, e) { const m = h.match(/1000이 (\d)개, 100이 (\d)개, 10이 (\d)개/); e.need(m && m[1] * 1000 + m[2] * 100 + m[3] * 10 === N(strip(p.a))[0], '개수'); },
  n8(p, Q, h, e) {
    const n = N(Q), ans = N(strip(p.a))[0];
    if (/저금통/.test(Q)) return e.need(n[0] + 1000 * N(h)[1] === ans && n[0] % 1000 === ans % 1000, '천씩');
    if (/ 10원짜리/.test(Q)) return CK.make(p, Q, h, e);
    e.need(1000 + 100 * +h.match(/나머지 (\d+)개/)[1] === ans, '나머지 동전');
  },
  n9(p, Q, h, e) {
    const m = Q.match(/(\S+) < (\S+)/), right = m[2].includes('□'), b = right ? m[2] : m[1], a = right ? m[1] : m[2], i = b.indexOf('□');
    e.need(h.includes(`${a}보다 ${right ? '커야' : '작아야'}`) && h.includes(`${PLN[i]}의 자리를 비교`) && h.includes(`${PLN[i + 1]}의 자리도`), '자리·방향'); if (i === 1) e.need(a[0] === b[0], '천의 자리 같음');
  },
  nv(p, Q, h, e) { e.need(strip(p.a).includes('0') === /없는 모형/.test(h), '0인 자리'); },
  ns(p, Q, h, e) {
    const n = N(Q), ans = N(strip(p.a))[0];
    if (/도서관/.test(Q)) return cmp(n[0], n[1], h, e);
    if (/1000개씩/.test(Q)) return CK.make(p, Q, h, e);
    if (/^\S+ 한 (상자|묶음|봉지)에/.test(Q)) return e.need(/900보다 100만큼/.test(h), '900 다음');
    if (/저금통/.test(Q)) { const m = N(h); e.need(n[0] + m[0] * m[1] === ans && m[0] === 100, '백씩'); return e.need(/천의 자리/.test(h) === (D4(n[0])[0] !== D4(ans)[0]), '천의 자리 변화'); }
    if (/지갑/.test(Q)) return e.need(/100원짜리 10개는 1000원/.test(h), '바꾸기');
    if (/과수원/.test(Q)) return e.need(N(h)[0] + 1000 === ans, '천만큼');
    e.need(N(h)[0] * N(h)[1] === ans, '천씩');
  },

  dan(p, Q, h, e) {
    const [x, y] = N(Q), m = h.match(/(\d) × (\d)의 곱에 (\d)[을를] 더하면/);
    if (m) e.need(m[1] * m[2] + +m[3] === +strip(p.a) && +m[1] === x, '더하기'); else e.need(y === 2 && h.startsWith(`${x}씩 2묶음`), '2번 더하기');
  },
  m2(p, Q, h, e) { e.need(/몇 개씩/.test(h) && /몇 묶음/.test(h) && !N(h).length, '묶음'); },
  m3(p, Q, h, e) {
    const [x, y] = N(Q), ans = +strip(p.a);
    e.need(x === 0 ? /빈 접시 \d개/.test(h) && N(h)[0] === y && ans === 0 : y === 0 ? /하나도 없어요/.test(h) && N(h)[0] === x && ans === 0 : h.startsWith(`${x}씩 ${y}묶음`) && x * y === ans, '0과 1의 곱');
  },
  m6(p, Q, h, e) { const [a, b] = N(Q), d = +h.match(/(\d)단/)[1]; e.need(d === a && h.includes(`곱이 ${b}`) && d * +strip(p.a) === b && /바꾸어/.test(h) === Q.startsWith('□'), '단'); },
  mulS(p, Q, h, e) {
    const m = h.match(/^(\d)씩 (\d)묶음/), n = N(Q); e.need(m && m[1] * m[2] === N(strip(p.a))[0] && h.includes(`${m[1]}단`), '묶음');
    /* 이야기에서 '한 묶음의 수'가 앞에, '묶음의 수'가 뒤에 나와요 */
    e.need(m && n.indexOf(+m[1]) === 0 && n[n.length - 1] === +m[2], '순서');
  },
  ms3(p, Q, h, e) { const m = pairsIn(h)[0], t = h.match(/(\d+)개를 (더해요|빼요)/); e.need(m[0] * m[2] + (t[2] === '더해요' ? 1 : -1) * t[1] === N(strip(p.a))[0], '두 단계'); },
  mc(p, Q, h, e) { const L = items3(p.visual); e.need(L.length === 3 && L.every((x) => h.includes(`${x[0]}단`)) && /가장 큰/.test(Q) === /가장 큰/.test(h), '단'); },
  m8(p, Q, h, e) { e.need(h.includes(`곱이 ${N(Q)[0]}인`), '곱'); },
  m9(p, Q, h, e) {
    const [a, b, c, d] = N(Q), A = strip(p.a), m = h.match(/모두 (\d)[이가] 있어요\. 나머지 수 (\d)[과와] (\d)/);
    if (!m) return e.need(h.startsWith(`${a}단과 ${c}단`) && ![c, d].includes(a) && ![c, d].includes(b), '단');
    e.need(m[1] * m[2] === a * b && m[1] * m[3] === c * d, '나머지 수'); e.need((A.includes('>') && +m[2] > +m[3]) || (A.includes('<') && +m[2] < +m[3]), '나머지 수로 비교');
  },
  mt(p, Q, h, e) { e.need(p.visual.includes('class="op">×') && /곱해요/.test(h), '곱셈표'); },

  l1(p, Q, h, e) {
    const L = LEN(Q)[0], m = h.match(/100 cm가 (\d)개/);
    if (/^1 m/.test(Q)) e.need(/10 cm씩 10번/.test(h), '10번'); else if (m) e.need(m[1] * 100 === L, '개수'); else e.need(h.includes(`${L} cm에는`), '길이');
  },
  toCm(p, Q, h, e) { const L = LEN(Q)[0], m = h.match(/^(\d) m는 (\d+) cm예요.*?(\d+) cm를/); e.need(m && m[1] * 100 === +m[2] && +m[2] + +m[3] === L && /십의 자리/.test(h) === L % 100 < 10, 'cm로 바꾸기'); },
  l2(p, Q, h, e) { if (/^\d m /.test(Q)) return CK.toCm(p, Q, h, e); e.need(N(h)[0] === LEN(Q)[0] && /한 자리 수/.test(h) === LEN(Q)[0] % 100 < 10, 'm로 바꾸기'); },
  l3(p, Q, h, e) { e.need(h.startsWith(Q.match(/줄자로 (.+?)의 길이/)[1] + '의 오른쪽 끝') && p.visual.includes('#FF4F5E'), '빨간 선'); },
  l4(p, Q, h, e) { e.need(Q.startsWith(h.match(/이에요\. (.+?)[을를] 떠올려/)[1]), '물건'); },
  l5(p, Q, h, e) { const [A, B] = LEN(Q); lenOps(h, A, B, /\+/.test(Q), e); },
  l7(p, Q, h, e) {
    const [A, B] = LEN(Q), ans = LEN(strip(p.a))[0];
    if (/더 클까요/.test(Q)) { const m = h.match(/(\d+)에서 (\d+)[을를] 빼/); return e.need(m[1] - m[2] === ans && Q.includes(`1 m ${m[1]} cm`), 'cm 차'); }
    e.need(A + B === ans || A - B === ans, '식'); lenOps(h, A, B, A + B === ans, e);
  },
  l8(p, Q, h, e) { const m = h.match(/^(\d) m (\d+) cm를 .*? (\d+) cm보다 (\d+) cm 더 긴/); e.need(m && Q.includes(`${m[1]} m ${m[2]} cm`) && +m[3] + +m[4] === m[1] * 100 + +m[2], '단위 바꾸기'); },
  l9(p, Q, h, e) {
    const ans = N(strip(p.a))[0];
    if (/학생/.test(Q)) e.need(N(h)[2] === ans + 1 && /2명이면 사이가 1군데/.test(h), '사이'); else if (/걸음/.test(Q)) e.need(+h.match(/(\d+)걸음은/)[1] === ans * 2, '걸음'); else e.need(+h.match(/(\d+)번 이은/)[1] === ans, '양팔');
  },
  lb(p, Q, h, e) {
    const ans = strip(p.a);
    if (/^\d m = □ cm/.test(Q)) return e.need(+h.match(/가 (\d)개/)[1] * 100 === +ans, '개수');
    if (/= □ m/.test(Q)) { const m = h.match(/^(\d+) cm에서 (\d+) cm/); return e.need(m[1] - m[2] === ans * 100, '남은 길이'); }
    if (/= □ cm/.test(Q)) return CK.toCm(p, Q, h, e);
    const [A, C] = LEN(Q), add = /\+/.test(Q); e.need((add ? C - A : A - C) === LEN(ans)[0], '□ 계산'); lenOps(h, add ? C : A, add ? A : C, false, e);
  },
  ls(p, Q, h, e) {
    const L = LEN(Q), T = LEN(strip(p.a))[0];
    if (/누구/.test(Q)) return e.need(h.includes(Q.match(/1 m \d+ cm/)[0]), '단위 맞추기');
    if (/길이는 몇 cm일까요/.test(Q)) return CK.toCm(p, Q.replace(/^[^\d]+/, ''), h, e);
    if (/키는/.test(Q)) return e.need(N(h)[0] === L[0], '키');
    if (/이었어요/.test(Q)) return lenOps(h, L[0], L[1], true, e);
    const m = pairsIn(h)[0], M = +h.match(/(\d) m는 그대로/)[1]; e.need(M * 100 + (m[1] === '+' ? m[0] + m[2] : m[0] - m[2]) === T && (m[1] === '+') === /더해요/.test(h), '길이 계산');
  },

  t1(p, Q, h, e) { const m = clockOf(p.visual)[0][1]; e.need(m > 30 === /가까워도/.test(h) && (m === 30) === /한가운데/.test(h) && /지나온 숫자/.test(h), '짧은바늘'); },
  t2(p, Q, h, e) { e.need(h.includes(`${T_(Q)[0][1]}분까지`), '분'); },
  t3(p, Q, h, e) {
    const [H, m] = T_(Q)[0], n = H % 12 + 1; if (!m) return e.need(/12에 와요/.test(h) && h.includes(`${H}시`), '정각');
    e.need(new RegExp(`${H}[과와] ${n}`).test(h) && (m === 30 ? /한가운데/.test(h) : h.includes(`사이에서 ${m < 30 ? H : n}에 가깝게`)), '짧은바늘 자리');
  },
  t4(p, Q, h, e) {
    const n = N(Q), ans = N(strip(p.a)), r = h.match(/60분에 (\d+)분을 더해요/);
    if (/몇 시간/.test(Q)) return e.need(N(h)[0] === n[0] && n[0] - 60 === ans[1], '60분 빼기');
    if (r) return e.need(60 + +r[1] === ans[0], '더하기'); e.need(60 * +h.match(/60을 (\d)번/)[1] === ans[0], '번');
  },
  t5(p, Q, h, e) {
    const A = strip(p.a); if (/하루는/.test(Q)) return e.need(12 + 12 === N(A)[0] && /더해/.test(h), '하루');
    if (/무엇이라고/.test(Q)) return e.need(h.includes(A === '오전' ? '전은 무엇' : '다음은 무엇') && h.includes(A === '오전' ? "'오후'" : "'오전'"), '이름');
    e.need(/밤|새벽/.test(Q) === /밤 12시/.test(h), '밤과 새벽'); e.need(/전이면 오전, 지났으면 오후/.test(h) || /밤 12시부터 낮 12시까지 오전, 낮 12시부터 밤 12시까지 오후/.test(h), '오전·오후 뜻');
  },
  t6(p, Q, h, e) { const m = clockOf(p.visual)[0][1]; e.need(m % 5 !== 0 && m < 5 === /막 지났/.test(h), '큰 눈금을 지났는지'); },
  t7(p, Q, h, e) {
    if (p.visual) return e.need(h.includes(`${T_(Q)[1][0]}시예요`), '다음 시');
    const m = Q.match(/^(\d+)시 (\d+)분 전/); e.need(h.includes(`${m[1]}시가 되려면 ${m[2]}분`) && 60 - m[2] === T_(strip(p.a))[0][1], '60분에서 빼기');
  },
  t8(p, Q, h, e) {
    const [[a, b], [c, d]] = T_(Q), t = (c - a) * 60 + d - b; e.need(t === N(strip(p.a))[0], '걸린 시간');
    if (t === 60) return e.need(/다시 같은 자리/.test(h) && b === d, '한 바퀴'); if (t === 120) return e.need(/몇 바퀴/.test(h) && b === d, '두 바퀴');
    if (t > 60) { const r = T_(h); if (r.length) e.need(r.length === 2 && r[0][0] === a && r[0][1] === b && r[1][0] === a + 1 && r[1][1] === b, '한 바퀴 뒤 시각'); return e.need(/한 바퀴/.test(h), '한 바퀴'); }
    if (a === c) return e.need(/'시'는 그대로/.test(h), '같은 시'); if (!d) return e.need(h.includes(`맨 위로 오면 ${c}시`) && h.includes(`${b}분에서 60분`) && 60 - b === t, '정각까지');
    e.need(h.includes(`${c}시까지`) && h.includes(`${c}시부터 ${c}시 ${d}분까지`) && 60 - b + d === t, '정각 앞뒤');
  },
  noon(p, Q, h, e) {
    const m = Q.match(/오전 (\d+)시.*?오후 (\d+)시/);
    if (m) return e.need(h.includes(`오전 ${m[1]}시부터 12시까지`) && h.includes(`12시부터 오후 ${m[2]}시까지`), '낮 12시'); e.need(h.includes(`오전 ${Q.match(/오전 (\d+)/)[1]}시에서 낮 12시`), '낮 12시');
  },
  t10(p, Q, h, e) { const [, m] = clockOf(p.visual)[0], k = +Q.match(/(\d+)분/)[1], t = m + k; e.need(t < 60 === /그대로/.test(h) && (t === 60) === /딱/.test(h) && t > 60 === /다음 시로/.test(h) && h.includes(`${k}분`), '시가 바뀌는지'); },
  ts(p, Q, h, e) {
    const A = strip(p.a), t = T_(Q); if (/오전/.test(Q)) return CK.noon(p, Q, h, e); if (/낮잠/.test(Q)) return CK.t4(p, Q, h, e);
    if (/놀이터/.test(Q)) { const [x, y] = t; return e.need(x[0] === y[0] && (x[1] ? h.includes(`${y[1]}분에서 시작한 ${x[1]}분`) : /맨 위에/.test(h) && h.includes(`${y[1]}분까지`)) && y[1] - x[1] === N(A)[0], '분의 차'); }
    if (/도착했어요/.test(Q)) return e.need(h.includes(`${t[1][0]}시예요`) && 60 - +h.match(/60분에서 (\d+)분/)[1] === N(A)[0], '60분에서 빼기');
    const k = +Q.match(/(\d+)분 동안/)[1], s = t[0][1] + k;
    if (/수업/.test(Q)) return e.need(s < 60 === /그대로/.test(h) && (s === 60) === /더하면 60분이에요/.test(h) && s > 60 === /60분이 넘어요/.test(h), '60분을 넘는지');
    e.need(k > 60 && k < 120 && h.startsWith(`${k}분은 60분하고`), '1시간 넘는 시간');
  },

  g1(p, Q, h, e) { const m = h.match(/^'(.+?)'/); if (m) e.need(Q.includes(m[1]) && raw(p.visual).filter((x) => x === m[1]).length === N(strip(p.a))[0], '셀 것'); else e.need(/모두 몇 명/.test(Q), '모두'); },
  g2(p, Q, h, e) {
    const c = dtab(p.visual), it = [...p.visual.matchAll(/<th>([^<]+)<\/th>/g)].map((m) => m[1]).slice(1, 5);
    if (/모두 몇 명/.test(Q)) return e.need(h.includes(c.slice(0, 4).join(' + ')), '합계'); if (/가장 많은/.test(Q)) return e.need(/합계는 빼고/.test(h), '가장 큰 수');
    const m = h.match(/표에서 (\S+)[과와] (\S+)의 학생/); e.need(m && c[it.indexOf(m[1])] - c[it.indexOf(m[2])] === N(strip(p.a))[0], '두 항목');
  },
  g3(p, Q, h, e) {
    if (/몇 명인지/.test(Q)) { const it = [...p.visual.matchAll(/class="gx">([^<]+)</g)].map((m) => m[1]), k = it.indexOf(h.match(/'(.+?)'/)[1]); return e.need(ocol(p.visual)[k] === N(strip(p.a))[0], '항목'); }
    e.need(/가장 많은/.test(Q) === /높이/.test(h) && /가장 적은/.test(Q) === /낮게/.test(h), '높이');
  },
  g4(p, Q, h, e) { const c = dtab(p.visual), n = N(h); e.need(n[0] === c[4] && n.length === 4 && n[0] - n[1] - n[2] - n[3] === N(strip(p.a))[0], '합계에서 빼기'); },
  g5(p, Q, h, e) { e.need(/가장 (많은|적은)/.test(Q) === /높이만/.test(h) && /모두 몇 명/.test(Q) === /합계/.test(h) && /누가/.test(Q) === /이름/.test(h) && /어떻게 그려야/.test(Q) === /어디서부터/.test(h) && /세로에는/.test(Q) === /세로/.test(h), '묻는 것'); },
  g6(p, Q, h, e) { const m = Q.match(/(\d)명보다/); e.need(m ? h.includes(`${m[1]}개보다 많이`) && h.includes(`딱 ${m[1]}개인`) : /가장 높이 쌓인 곳과 가장 낮게 쌓인 곳/.test(h), '묻는 것'); },
  gs(p, Q, h, e) {
    const n = N(Q), a = strip(p.a), r = N(h);
    if (/모두 \d+명이고/.test(Q)) return e.need(r[0] - r[1] - r[2] - r[3] === N(a)[0], '빼기'); if (/모두 몇/.test(Q)) return e.need(r.reduce((x, y) => x + y, 0) === N(a)[0] && r.length === 4, '모두');
    if (/차이일까요/.test(Q)) return e.need(Math.max(...r) - Math.min(...r) === N(a)[0] && r.join() === n.join() && /빼요/.test(h), '차이');
    if (/더 많을까요/.test(Q)) { const m = h.match(/^(\S+)[은는] (\d)명, (\S+)[은는] (\d)명/); return e.need(m && Q.includes(`${m[1]} ${m[2]}명`) && Q.includes(`${m[3]} ${m[4]}명`) && m[2] - m[4] === N(a)[0], '두 항목'); }
    e.need(r.join() === n.join() && /가장 큰 수/.test(h), '가장 큰 수');
  },

  r1(p, Q, h, e) {
    const seq = [...p.visual.matchAll(/<svg[\s\S]*?<\/svg>|<span class="blank">/g)].map((m) => (m[0].startsWith('<span') ? null : { c: m[0].match(/color:(#\w+)/)[1], s: m[0].replace(/ style="[^"]*"/, '') })), k = +h.match(/(\d)개씩/)[1];
    e.need(seq.length >= 8 && seq.every((x, i) => !x || !seq[i + k] || (x.c === seq[i + k].c && x.s === seq[i + k].s)), '되풀이 개수');
    const S = seq.filter(Boolean), dc = new Set(S.map((x) => x.c)).size > 1, ds = new Set(S.map((x) => x.s)).size > 1; e.need(h.startsWith(dc && ds ? '모양과 색깔을' : dc ? '색깔을' : '모양을'), '모양·색깔');
  },
  r2(p, Q, h, e) { e.need(p.visual.includes('class="op">+') && /더해요/.test(h), '덧셈표'); },
  r3(p, Q, h, e) { const n = N(Q), r = N(h); e.need(r[2] + (r[1] - r[0]) === +strip(p.a) && n[3] === r[2], '커진 만큼'); },
  blocks(p, Q, h, e) {
    const c = [...p.visual.matchAll(/쌓기나무 (\d+)개/g)].map((m) => +m[1]), ans = N(strip(p.a))[0], d1 = c[1] - c[0], d2 = c[2] - c[1];
    if (d1 !== d2) return e.need(d2 === d1 + 1 && c[2] + d2 + 1 === ans && /하나씩 커져요/.test(h), '늘어나는 수');
    e.need(d1 === 2 && c[2] + 2 === ans && /위와 옆|한 층/.test(h), '같은 수씩'); e.need(/한 층/.test(h) === (c[0] % 2 === 0), '모양');
  },
  r5(p, Q, h, e) {
    if (/★/.test(Q)) {
      const k = +h.match(/(\d)씩/)[1], t = [...p.visual.split('<tr>').find((r) => r.includes('★')).matchAll(/<t[dh][^>]*>([^<]+)</g)].map((m) => m[1]), i = t.indexOf('★');
      return e.need(i > 1 && +t[0] === k && +t[i - 1] + k === +strip(p.a), '왼쪽 수에 더하기');
    }
    if (/몇씩/.test(Q)) return e.need(/이웃한 두 칸/.test(h), '차');
    const [a, b] = N(Q), L = strip(p.a).split(', '); e.need(L.length > 1 === /다른 칸도/.test(h) && (L.length === 1 || h.includes(`곱이 ${a * b}인`)), '다른 칸');
  },
  r6(p, Q, h, e) {
    if (/★/.test(Q)) return e.need(new RegExp(`<td[^>]*>${parseInt(strip(p.a), 10) - 7}</td>`).test(p.visual) && /7을 더해요/.test(h), '위 칸');
    if (/무슨 요일/.test(Q)) { const n = N(Q), r = N(h); return e.need(r.includes(n[1]) && r.includes(n[2]) && (n[2] - n[1]) % 7 === 0, '7일마다'); } e.need(h.includes(`'${Q.match(/(\S)요일/)[1]}'`), '요일');
  },
  r7(p, Q, h, e) { const t = Q.split(', '), r = N(h), k = t.indexOf(String(r[0])), b = t.indexOf('□'); e.need(t[k + 1] === String(r[1]) && t[b - 1] === String(r[2]) && r[2] + (/더해요/.test(h) ? 1 : -1) * Math.abs(r[1] - r[0]) === +strip(p.a), '차이만큼'); },
  r8(p, Q, h, e) { e.need(/시계 방향/.test(h) && /반대 방향/.test(h), '방향'); },
  r9(p, Q, h, e) {
    const add = /덧셈표/.test(Q);
    e.need((add && /→/.test(Q)) === /바로 옆 칸/.test(h) && (add && /↓/.test(Q)) === /바로 아래 칸/.test(h) && (add && /↘/.test(Q)) === /오른쪽으로 한 칸, 아래로/.test(h) && /↙/.test(Q) === /그대로인가요/.test(h) &&
      /일의 자리/.test(Q) === /일의 자리/.test(h) && /접으면/.test(Q) === /순서만/.test(h) && /달력/.test(Q) === /일주일/.test(h) && (strip(p.a) === '짝수예요.') === /짝/.test(h), '묻는 것');
    const m = pairsIn(h); if (m.length) { const v = [...p.visual.matchAll(/class="(?:hl )?pr">(\d+)</g)].map((x) => +x[1]); e.need(m.length === 2 && v.length === 2 && m.every((x) => x[0] * x[2] === v[0]) && v[0] === v[1], '빨간 테두리'); }
  },
  rs(p, Q, h, e) {
    const n = N(Q), r = N(h), a = strip(p.a), A = N(a);
    if (/줄넘기/.test(Q)) { const m = h.match(/(\d+)에 (\d+)[을를] 3번/); return e.need(+m[1] + 3 * m[2] === A[0], '3번'); }
    if (/버스/.test(Q)) return e.need(T_(h)[0][0] === T_(a)[0][0] && 3 * +h.match(/(\d+)분씩/)[1] === T_(a)[0][1], '3번');
    if (/의자/.test(Q)) return e.need(r[0] === n[2] && r[0] + 2 * (n[1] - n[0]) === A[0], '두 번');
    if (/도서관/.test(Q)) return e.need(+h.match(/(\d+)(?:일에서|에 7을)/)[1] + (/두 번/.test(h) ? 14 : 7) === A[0], '7일마다');
    const k = new Set(Q.match(/구슬을 (.+?) …/)[1].split(', ')).size; e.need((k === 2) === /두 색/.test(h) && (k === 3) === /세 색/.test(h), '색의 수');
  },
};
/* 시험지 유형(2026-12-21): 힌트가 문제에 맞는 방법을 말하는지 */
const near = (p) => strip(p.visual).replace(/×/g, '× ');
Object.assign(CK, {
  t11(p, Q, h, e) { e.need(/긴바늘/.test(h) && /짧은바늘/.test(h), '두 바늘'); },
  t12(p, Q, h, e) { const [H] = clockOf(p.visual)[0]; e.need(T_(h)[0][0] === (H === 12 ? 1 : H + 1), '다음 시'); },
  t13(p, Q, h, e) { const m = Q.match(/토요일 (오전|오후) (\d+)시/); e.need(h.split(`${m[1]} ${m[2]}시`).length === 3 && !/24/.test(h), '하루'); },
  t14(p, Q, h, e) { e.need(new RegExp(`날짜에 ${Q.match(/(\d+)일 후/)[1]}[을를] 더해요`).test(h) && /today/.test(p.visual), '며칠 후'); },
  m10(p, Q, h, e) { const a = Q.match(/^(\d)단/)[1]; e.need(h.startsWith(a + '단') && h.includes(`${a}씩`), '단'); },
  m11(p, Q, h, e) { e.need(new RegExp(`같은 수 ${Q[0]}[을를] 몇 번`).test(h), '몇 번'); },
  m12(p, Q, h, e) { const t = near(p), n = N(t); if (/차례로/.test(Q)) return e.need(/앞 상자부터/.test(h), '차례'); e.need(t.startsWith('□') === /거꾸로/.test(h) && N(h).includes(t.startsWith('□') ? n[0] : n[1]), '방향'); },
  m13(p, Q, h, e) { const n = N(near(p)); e.need(N(h)[0] === n[0] && N(h)[1] === n[1], '조건'); },
  ml(p, Q, h, e) { e.need(N(h).every((x) => x === +p.visual.match(/<tr><th>(\d)/)[1]) && /곱해요/.test(h), '단'); },
  nw(p, Q, h, e) { e.need(/십 모형은 10개/.test(Q) === /백 모형 1개/.test(h), '바꾸기'); },
  n10(p, Q, h, e) { e.need(/한 자리씩/.test(h), '자리'); }, n11(p, Q, h, e) { e.need(/수로 써/.test(h), '수로 쓰기'); }, n14(p, Q, h, e) { e.need(/수로 바꾸어/.test(h), '수로 바꾸기'); },
  n12(p, Q, h, e) { const m = Q.match(/부터 (\d+)씩 (거꾸로)?/); e.need(N(h)[0] === +m[1] && h.includes(PLN[4 - m[1].length] + '의 자리') && /작아져요/.test(h) === !!m[2], '자리와 방향'); },
  n13(p, Q, h, e) { const n = N(Q); e.need(N(h)[0] === n[0] && N(h)[1] === n[1], '두 수'); },
  l10(p, Q, h, e) { e.need(/작을까요/.test(Q) === /빼요/.test(h) && /100 cm/.test(h), '1 m'); }, l11(p, Q, h, e) { e.need(/빼요/.test(h), '빼기'); },
  l12(p, Q, h, e) { e.need(/길이가 3 m/.test(Q) === /양팔/.test(h) && !/양팔/.test(h) === /cm로 바꾸어/.test(h), '방법'); }, l13(p, Q, h, e) { e.need(/합을/.test(Q) === /더해요/.test(h) && /차를/.test(Q) === /빼요/.test(h), '합과 차'); },
  g7(p, Q, h, e) { e.need(/이름을 모두/.test(Q) === /바로 위의 이름/.test(h) && h.includes(Q.match(/^(\S+?)(을|를|가) /)[1]), '찾는 곳'); }, g8(p, Q, h, e) { e.need(/합계/.test(h) && /표시하며/.test(h), '합계'); }, g9(p, Q, h, e) { e.need(/세로 칸/.test(Q) === /가장 많이/.test(h), '묻는 것'); },
  r11(p, Q, h, e) { e.need(/↓/.test(Q) === /바로 아래 칸/.test(h) && (/↓/.test(Q) || /덧셈표/.test(Q) === /더해요/.test(h)), '묻는 것'); }, r12(p, Q, h, e) { e.need(/같은 숫자/.test(h), '같은 숫자'); },
});
const USE = { a1: 'add2', a2: 'add2', a3: 'add2', a4: 'add2', a6: 'add2', a7: 'add2', as1: 'as', as2: 'as', as3: 'as', a5: 'blank', a9: 'blank', ac1: 'ac', ac2: 'ac', ac3: 'ac', m1: 'dan', m5: 'dan', m7: 'mulS', ms1: 'mulS', l6: 'l5', t9: 'noon', r4: 'blocks', r10: 'blocks' };

const samples = {};
function check(p) {
  count++; seen[p.type] = (seen[p.type] || 0) + 1;
  const before = JSON.stringify(p), rawH = hintOf(p);
  if (typeof rawH !== 'string' || !rawH.trim()) return bad('빈 힌트', p, rawH);
  if (JSON.stringify(p) !== before) bad('문제를 바꿈', p, rawH);
  if (hintOf(p) !== rawH) bad('부를 때마다 다름', p, rawH);
  if (rawH === hintOf.GENERIC || /천천히 다시 읽/.test(rawH)) return bad('일반 힌트', p, rawH);
  if (/undefined|NaN|null|\[object|Infinity/.test(rawH)) bad('이상한 글자', p, rawH);
  const noB = rawH.replace(/<b>([^<>]+)<\/b>/g, '$1'); if (/[<>&]/.test(noB)) bad('쓸 수 없는 태그', p, rawH);
  const h = noB.replace(/ /g, ' ');
  if (h.length > 60) bad('60글자 넘음', p, `(${h.length}) ${h}`); if (h.length < 12) bad('너무 짧음', p, h);
  if (/ {2}|^ | $| [.,?!]/.test(h)) bad('띄어쓰기', p, h);
  if (!/[.?!]$/.test(h) || /습니다|하세요|거라/.test(h)) bad('문장 끝', p, h);
  const jb = josaBad(h); if (jb) bad('조사', p, `[${jb}] ${h}`);
  const Q = strip(p.q), A = strip(p.a), S = strip(p.sub);
  /* 보이는 수: 문제 글, 도움말, 학생 수 표와 보기 줄의 수 (그래프·시계·★ 표·수 모형은 세거나 읽어야 하니 넣지 않아요) */
  const vis = new Set(N(`${Q} ${S} ${/class="(dtab|numrow)/.test(p.visual) && !/ograph/.test(p.visual) ? strip(p.visual) : ''}`));
  const leak = N(A).filter((x) => !vis.has(x) && N(h).includes(x)); if (leak.length) bad('정답 수가 드러남', p, `[${leak}] ${h}`);
  /* 정답 식이나 낱말이 통째로 나오면 안 돼요 (문제에 보기로 이미 있으면 괜찮아요) */
  if (!/^[\d시분일번명개권장원 ]+$/.test(A)) { const w = A.replace(/(이에요|예요)?\.$/, ''); if (h.includes(w) && !`${Q} ${S}`.includes(w)) bad('정답 낱말이 드러남', p, `[${w}] ${h}`); }
  if (/^[①②③]/.test(A) && /[①②③]/.test(h)) bad('정답 번호가 드러남', p, h);
  const fn = CK[USE[p.type] || p.type]; if (!fn) return bad('검사 방법이 없는 종류', p, h);
  try { fn(p, Q, h, { need: (ok, msg) => { if (!ok) bad('내용: ' + msg, p, h); } }); } catch (err) { bad('내용 검사 오류', p, `[${err.message}] ${h}`); }
  /* 예시 모으기: 힌트의 틀이 다른 것을 먼저 */
  const shape = h.replace(/\d+/g, '#').replace(/'[^']*'/g, "'#'"), B = samples[p.type] = samples[p.type] || new Map();
  (kinds[p.type] = kinds[p.type] || new Set()).add(shape);
  if (!B.has(shape)) B.set(shape, `[${p.unit}${p.level} ${p.form}] ${Q}${S ? ` (${S})` : ''}${/numrow/.test(p.visual) ? ' {' + strip(p.visual) + '}' : ''}\n      답: ${A}\n      힌트: ${h}`);
}
const F = Object.keys(Gen.FORMS), PER = +process.env.PER || 260;
for (const u of Object.keys(Gen.UNITS)) for (const lv of [1, 2, 3]) {
  for (let i = 0; i < PER * 4; i++) check(Gen.make(u, lv, null));
  for (const f of F) for (let i = 0; i < PER * 2; i++) check(Gen.make(u, lv, [f]));
  for (let mask = 1; mask < 1 << F.length; mask++) for (let i = 0; i < PER / 5; i++) check(Gen.make(u, lv, F.filter((_, k) => mask & (1 << k))));
}
/* 소스에 있는 모든 종류가 나왔는지 */
const src = new Set([...genSrc.matchAll(/P\(\{ type: '(\w+)'/g)].map((m) => m[1]).filter((t) => t !== 'as'));
for (const t of ['a1', 'a2', 'a3', 'a4', 'a6', 'a7', 'as1', 'as2', 'as3', 'ac1', 'ac2', 'ac3', 'm1', 'm5', 'mc', 'r4', 'r10']) src.add(t);
for (const t of src) if (!seen[t]) { fails++; console.log('FAIL 나오지 않은 종류', t); }
for (const t of Object.keys(seen)) if (!src.has(t)) { fails++; console.log('FAIL 소스 목록에 없던 종류', t); }
/* 처음 보는 종류와 깨진 문제에도 멈추지 않는지 */
for (const x of [{ type: '???', q: 'x', a: '1' }, { type: 'a1' }, {}, null, { type: 'g2', check: { v: 2 }, q: '', a: '' }]) if (hintOf(x) !== hintOf.GENERIC) { fails++; console.log('FAIL 모르는 종류 처리', JSON.stringify(x), hintOf(x)); }
if (outFile) {
  const lim = +process.env.MAXS || 3;
  fs.writeFileSync(outFile, Object.keys(samples).sort().map((t) => `■ ${t} (힌트 틀 ${kinds[t].size}가지, ${seen[t]}문제)\n` + [...samples[t].values()].slice(0, lim).map((s, i) => `  ${i + 1}. ${s}`).join('\n')).join('\n\n') + '\n');
}
if (fails) console.log('실패 모음', failBy);
console.log(`문제 ${count}개, 종류 ${Object.keys(seen).length}가지(가장 적게 나온 종류 ${Math.min(...Object.values(seen))}개), 힌트 틀 ${Object.values(kinds).reduce((a, s) => a + s.size, 0)}가지, 실패 ${fails}`);
process.exit(fails ? 1 : 0);
