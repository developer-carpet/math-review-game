// 교사용 안내서 화면 사진 다시 찍기: node guide_shots.js <게임판 html> <img 폴더>
// 1366×768 밝은 화면으로 찍어요. u_*, n_* 는 문제 창만 잘라 낸 사진이에요.
const { launch, sleep } = require('./cdp.js');
const url = require('url').pathToFileURL(process.argv[2]).href, out = process.argv[3];
const CLICK = (re, sel = '.btn') => `{ const b = [...document.querySelectorAll('${sel}')].find((x) => ${re}.test(x.textContent)); if (b) b.click(); }`;
(async () => {
  const c = await launch(); await c.size(1366, 768); await c.go(url); await sleep(1800);
  await c.eval(`localStorage.clear(); __mojum.set('teams', 4); __mojum.set('think', 0); __mojum.home();`); await sleep(400);
  const shot = (n) => c.shot(`${out}/${n}.png`);
  const card = async (n) => { const r = await c.eval(`const r = document.querySelector('.qm-card').getBoundingClientRect(); return { x: r.x - 6, y: r.y - 6, width: r.width + 12, height: r.height + 12 };`); await c.shot(`${out}/${n}.png`, { clip: Object.assign(r, { scale: 1 }) }); };
  const find = (u, lv, cond, forms) => c.eval(`for (let i = 0; i < 6000; i++) { const p = Gen.make('${u}', ${lv}, ${JSON.stringify(forms || null)}); if (${cond}) { __mojum.QM.open(p, { team: 1, steal: true }); return true; } } return false;`);
  await shot('01_home');
  await c.eval(`__mojum.openGame('keys')`); await sleep(400); await shot('02_intro');
  // 문제 창 세 단계
  await find('time', 2, "p.type==='t6'"); await sleep(300); await shot('04_qm_ask');
  await c.eval(CLICK('/틀렸어요/', '#qm .btn')); await sleep(300); await shot('05_qm_steal');
  await c.eval(`${CLICK('/^3모둠$/', '#qm .btn')}`); await sleep(200); await c.eval(CLICK('/맞았어요/', '#qm .btn')); await sleep(300); await shot('06_qm_done');
  await c.eval('__mojum.QM.hide()');
  // 1. 열쇠: 몇 차례 진행
  await c.eval(`__mojum.startGame('keys')`); await sleep(300);
  for (let k = 0; k < 7; k++) {
    await c.eval(`const cs = [...document.querySelectorAll('#k-board .cell:not(:disabled)')]; cs[(${k} * 7) % cs.length].click();`); await sleep(400);
    await c.eval(`if (!document.querySelector('#qm').hidden) { ${CLICK(k % 3 === 2 ? '/틀렸어요/' : '/맞았어요/', '#qm .btn')} }`); await sleep(150);
    await c.eval(`if (!document.querySelector('#qm').hidden) { ${CLICK('/가로채기 없이|계속하기/', '#qm .btn')} } `); await sleep(150);
    await c.eval(`if (!document.querySelector('#qm').hidden) { ${CLICK('/계속하기/', '#qm .btn')} } `); await sleep(300);
    for (let j = 0; j < 3; j++) { await c.eval(`if (!document.querySelector('#pop').hidden) { const b = document.querySelector('#pop .btn'); if (!/새 게임/.test(b.textContent)) b.click(); }`); await sleep(300); }
  }
  await c.eval(`__mojum.Pop.hide()`); await shot('03_keys_board');
  // 2. 땅따먹기
  await c.eval(`__mojum.openGame('land'); __mojum.startGame('land')`); await sleep(300);
  for (const [k, right] of [[0, 1, 2, 3], [0, 1, 3], [0, 2, 3], [1, 2, 3], [0, 1, 2, 3]].entries()) {   // 다섯째 문제 뒤, 땅을 고르는 장면에서 찍어요
    await c.eval(`{ document.querySelector('#l-go').click(); ${CLICK('/정답 공개/', '#qm .btn')} ${JSON.stringify(right)}.forEach((t) => document.querySelectorAll('#qm .pickt')[t].click()); ${CLICK('/에 별/', '#qm .btn')} }`); await sleep(200);
    if (k < 4) await c.eval(`for (let i = 0; i < 9; i++) { const f = document.querySelectorAll('#l-board .picking.free, #l-board .free'); if (/문제 \\d/.test(document.querySelector('#l-turn').textContent) || !f.length) break; f[(${k} * 6 + i * 5) % f.length].click(); }`); await sleep(250);
  }
  await shot('07_land');
  // 3. 징검다리
  await c.eval(`__mojum.openGame('chain'); __mojum.startGame('chain')`); await sleep(300); await c.eval(`document.querySelector('#ch-show').click(); document.querySelector('#ch-show').click();`); await sleep(300); await shot('08_chain');
  // 4. 탑 쌓기
  await c.eval(`__mojum.openGame('tower'); __mojum.startGame('tower')`); await sleep(300);
  for (let k = 0; k < 3; k++) { await c.eval(`document.querySelector('[data-a=reveal]').click()`); await sleep(200); await c.eval(`document.querySelector('[data-n="3"]').click()`); await sleep(1100); if (k < 2) { await c.eval(`document.querySelector('[data-a=next]').click()`); await sleep(300); } }
  await c.eval(`document.querySelector('[data-a=next]').click()`); await sleep(400); await shot('09_tower');
  // 5. 몸 시계
  await c.eval(`__mojum.openGame('human'); __mojum.startGame('human')`); await sleep(300); await c.eval(`document.querySelector('[data-a=show]').click()`); await sleep(300); await shot('10_human');
  // 6. 말판: 두 바퀴 진행하며 함정이나 사다리 알림, 움직인 뒤를 찍어요
  await c.eval(`__mojum.openGame('race'); __mojum.opt('race','map','forest'); __mojum.startGame('race')`); await sleep(500); let b1 = 0;
  for (let i = 0; i < 1500; i++) { const s = await c.eval(`const p = __mojum.peek(), b = document.querySelector('#rc-ban'); return { st: p.stage, r: p.round, ban: b.hidden ? '' : b.textContent, bad: /bad/.test(b.className), qm: !document.querySelector('#qm').hidden, go: !document.querySelector('#rc-go').disabled, over: p.over };`);
    if (s.bad && s.ban && !b1) { await sleep(450); if (await c.eval(`return !document.querySelector('#rc-ban').hidden`)) { await shot('11b_race_banner'); b1 = 1; } }
    if ((b1 && s.r >= 2 && s.st === 'roll') || s.over) break;
    if (s.qm) { await c.eval(`${CLICK('/정답 공개/', '#qm .btn')} document.querySelectorAll('#qm .pickt').forEach((b, i) => { if (i !== ${s.r} % 4) b.click(); }); ${CLICK('/2칸 더/', '#qm .btn')}`); } else if (s.go) await c.eval(`document.querySelector('#rc-go').click()`); await sleep(60); }
  if (!b1) console.log('함정 알림을 못 찍음'); await shot('11_race');
  // 7. 폭탄: 특별 문제 카드 고르기, 황금 문제
  await c.eval(`__mojum.openGame('bomb'); document.querySelectorAll('.optb')[1].click()`); await sleep(400); await shot('12b_bomb_cards'); await c.eval(`__mojum.Pop.hide(); __mojum.set('bombT', [170, 180]); __mojum.startGame('bomb')`); await sleep(300);
  await c.eval(`document.querySelector('[data-a=start]').click(); for (let i = 0; i < 150 && __mojum.peek().sp !== 'gold'; i++) { document.querySelector('[data-a=ok]').click(); await new Promise((r) => setTimeout(r, 310)); }`); await sleep(150); await shot('12_bomb');
  await c.eval(`__mojum.set('bombT', [15, 40])`);
  // 8. 숫자 카드
  await c.eval(`__mojum.openGame('cards'); __mojum.startGame('cards')`); await sleep(900); await shot('13_cards');
  await c.eval(`__mojum.home()`); await sleep(300);
  // 단원별 예시 (문제 창만)
  const U = [['u_add', 'add', 2, "p.type==='a7'"], ['u_num4', 'num4', 1, "p.type==='nv'"], ['u_mul', 'mul', 1, "p.type==='m2'"], ['u_len', 'len', 1, "p.type==='l3'"],
    ['u_time2', 'time', 3, "p.type==='t8'"], ['u_graph', 'graph', 1, "p.type==='g3'"], ['u_rule', 'rule', 2, "p.type==='r6'&&p.check.v===0"], ['u_rule2', 'rule', 1, "p.type==='r4'"],
    ['n_r9_add', 'rule', 1, "p.type==='r9'&&p.check.i===2"], ['n_r9_fold', 'rule', 3, "p.type==='r9'&&p.check.i===6"], ['n_r5', 'rule', 2, "p.type==='r5'&&p.check.v===2"], ['n_g5', 'graph', 2, "p.type==='g5'&&p.check.i===1"],
    ['n_story', 'mul', 3, "p.type==='ms3'"], ['n_story2', 'time', 2, "p.type==='ts'&&p.check.v===3"], ['n_choice', 'add', 1, "p.type==='ac1'"], ['n_alt', 'graph', 1, 'p.formAlt', ['calc']],
    ['e_n11', 'num4', 1, "p.type==='n11'"], ['e_n14', 'num4', 3, "p.type==='n14'"], ['e_m12', 'mul', 2, "p.type==='m12'"], ['e_l10', 'len', 1, "p.type==='l10'"], ['e_t11', 'time', 1, "p.type==='t11'"], ['e_t14', 'time', 2, "p.type==='t14'"], ['e_g8', 'graph', 2, "p.type==='g8'"], ['e_r11', 'rule', 3, "p.type==='r11'"]];
  for (const [n, u, lv, cond, f] of U) { if (!(await find(u, lv, cond, f))) { console.log('없음', n); continue; } await sleep(250); await card(n); await c.eval('__mojum.QM.hide()'); }
  // 정답 공개 예시 하나
  await find('rule', 1, "p.type==='r9'&&p.check.i===0"); await sleep(200); await c.eval(CLICK('/정답 보기/', '#qm .btn')); await sleep(250); await card('n_r9_rev'); await c.eval('__mojum.QM.hide()');
  // 재미 요소: 모험 지도 · 보물 상자 · 모둠 꾸미기 · 찬스 카드 · 황금 문제
  const PX = (sel) => c.eval(`const b = document.querySelector('${sel}'); if (b) b.click(); return !!b;`);
  await c.eval(`localStorage.setItem('mojum-adventure-v1', JSON.stringify({ days: [7, 3, 7, 7], now: 3, prize: '자유 놀이 시간' })); localStorage.setItem('mojum-teams-v1', 'x');`); await c.go(url); await sleep(1800);
  await PX('#b-teams'); await sleep(300); await c.eval(`const n = ['별똥별', '무지개토끼', '꼬마탐험대', '반짝로봇']; document.querySelectorAll('#mt-overlay input').forEach((x, i) => { x.value = n[i]; x.dispatchEvent(new Event('input', { bubbles: true })); });`); await sleep(200); await shot('17_teams');
  await c.eval(CLICK('/다 됐어요/')); await sleep(300); await shot('01_home');
  await PX('#av-mini'); await sleep(900); await shot('15_map'); await PX('#av-overlay [data-av=close]');
  await c.eval(`localStorage.setItem('mojum-adventure-v1', JSON.stringify({ days: [7, 3, 7, 7, 5, 7, 7, 7], now: 0, prize: '자유 놀이 시간' }))`); await c.go(url); await sleep(1800); await PX('#av-mini'); await sleep(500); await PX('#av-overlay [data-av=party]'); await sleep(2600); await shot('16_chest');
  await c.eval(`localStorage.removeItem('mojum-adventure-v1')`); await c.go(url); await sleep(1800); await c.eval(`__mojum.startGame('race')`);
  const q = (t, lv, gold) => c.eval(`for (let i = 0; i < 4000; i++) { const p = Gen.make('add', ${lv}); if (p.type === '${t}') { __mojum.QM.open(p, { team: 1, steal: true, bonus: '4칸 더 가기', gold: ${gold} }); return true; } } return false;`);
  await q('a7', 2, false); await PX('.qfun .who'); await sleep(1300); await PX('[data-cc=hint]'); await sleep(250); await card('18_fun'); await c.eval('__mojum.QM.hide()');
  await q('as2', 2, true); await sleep(250); await card('19_gold'); await c.eval('__mojum.QM.hide(); localStorage.clear();');
  console.log('JS 오류:', JSON.stringify(c.errors)); c.close(); process.exit(0);
})();
