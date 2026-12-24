// 폭탄 돌리기 규칙 검사: node test_bomb.js <게임판 html>
// 시계를 20배 빠르게 돌려서 터지는 시간, 점수, 터진 모둠 바꾸기, 멈추기, 판 수, 시간 설정 창을 확인해요. 마지막 한 판은 진짜 속도로 해 봐요.
const { launch, sleep } = require('./cdp.js'); const url = require('url').pathToFileURL(process.argv[2]).href;
(async () => {
  const c = await launch(); await c.size(1280, 720); await c.go(url); await sleep(1000); await c.eval('localStorage.clear()'); await c.go(url); await sleep(1500);
  let n = 0, bad = 0; const ok = (m, v, x) => { n++; if (!v) { bad++; console.log('  ✗', m, JSON.stringify(x)); } };
  const HELP = `const sl = (ms) => new Promise((r) => (window.__st || setTimeout)(r, ms)), Q = (s) => document.querySelector(s), A = (k) => Q('[data-a=' + k + ']').click(), sc = () => [...document.querySelectorAll('#b-sc .sc')].map((e) => +e.textContent.replace(/^.*?모둠/, '').match(/\\d+/)[0]), who = () => +Q('#b-turn b').textContent.match(/\\d/)[0] - 1, live = () => !!Q('[data-a=ok]'), boomed = () => !Q('#b-mis').hidden;`;
  /* 설정 창 */
  const pop = await c.eval(`${HELP} const r = []; __mojum.openGame('bomb'); Q('.optb').click(); const say = () => Q('.bt-say').textContent, set = (i, v) => { const e = Q('#bt' + i); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, val = () => [Q('#bt0').value, Q('#bt1').value].join();
    r.push(val()); Q('[data-pre="10,20"]').click(); r.push(val()); set(0, 50); r.push(val()); set(1, 30); r.push(val()); set(0, 1); r.push(val()); set(1, 999); r.push(val()); set(0, ''); r.push(val()); Q('[data-bt="0"][data-d="5"]').click(); r.push(val()); [...document.querySelectorAll('#pop .btn')].find((b) => /그대로/.test(b.textContent)).click(); r.push(Q('.optb').textContent); Q('.optb').click(); r.push(val()); Q('[data-pre="30,60"]').click(); Q('#pop .solid').click(); r.push(Q('.optb').textContent); return r;`);
  ok('설정 창', JSON.stringify(pop.slice(0, 8)) === JSON.stringify(['15,40', '10,20', '50,50', '30,30', '5,30', '5,180', '5,180', '10,180']) && /15초 ~ 40초/.test(pop[8]) && pop[9] === '15,40' && /30초 ~ 60초/.test(pop[10]), pop);
  await c.go(url); await sleep(1500); ok('다시 열어도 그대로', /30초 ~ 60초/.test(await c.eval(`__mojum.openGame('bomb'); return document.querySelector('.optb').textContent`)));
  /* 빠른 시계 (20배라서 컴퓨터가 0.1초 늦으면 2초로 보여요. 정확한 시간은 맨 아래 진짜 속도 검사로 봐요) */
  const r = await c.eval(`${HELP} const K = 20, st = window.setTimeout.bind(window), dn = Date.now.bind(Date), t0 = dn(); window.__st = st; window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) / K, ...a); Date.now = () => t0 + (dn() - t0) * K;
    const out = [], no = (m, x) => { if (out.length < 15) out.push(m + ' ' + JSON.stringify(x)); }; let games = 0, booms = 0, T = {};
    for (const [lo, hi] of [[5, 5], [10, 20], [15, 40], [30, 60]]) for (const nT of [2, 3, 4, 5, 6]) { games++; const total = hi > 20 ? 3 : [3, 5, 8, 10][games % 4], pen = ['none', 'mix', 'sit', 'task'][games % 4];
      __mojum.set('teams', nT); __mojum.set('bombT', [lo, hi]); __mojum.openGame('bomb'); __mojum.opt('bomb', 'rounds', String(total)); __mojum.opt('bomb', 'pen', pen); __mojum.opt('bomb', 'cards', []); __mojum.opt('bomb', 'dbl', '1'); __mojum.opt('bomb', 'diff', String(1 + games % 3)); __mojum.startGame('bomb'); const me = Array(nT).fill(0);
      for (let r = 0; r < total; r++) { if (who() !== r % nT) no('먼저 시작하는 모둠', [r, who()]); let t = r % nT, s = Date.now(), paused = 0, did = 0, last = 0; A('start'); let q0 = Q('#b-q').textContent;
        while (!boomed()) { await sl(4 + Math.random() * 14); if (boomed()) break; if (Date.now() - s - paused > (hi + 6) * 1000) { no('안 터짐', [lo, hi, r]); break; } const x = Math.random();
          if (!did && x < 0.2) { did = 1; const p = Date.now(); A('pause'); await sl(60 + Math.random() * 300); if (boomed()) no('멈췄는데 터짐', r); A('go'); paused += Date.now() - p; }
          else if (x < 0.7) { const now = Date.now(); if (now - last > 200 && now - last < 450) continue; A('ok'); if (now - last >= 300) t = (t + 1) % nT; last = now - last >= 300 ? now : last; if (who() !== t) { no('넘어간 모둠', [who(), t]); t = who(); } }
          else if (x < 0.85) { A('ans'); if (!Q('[data-a=again]')) no('정답 보기', 0); else A('again'); if (who() !== t) no('같은 모둠 새 문제', 0); } }
        const sec = (Date.now() - s - paused) / 1000; if (sec < lo - 0.6 || sec > hi + 4) no('터진 시간', [lo, hi, sec]); (T[lo + '~' + hi] = T[lo + '~' + hi] || []).push(sec); booms++;
        let hit = who(); if (hit !== t) no('터진 모둠', [hit, t]); if (Q('.mq') ? pen === 'none' : pen !== 'none') no('벌칙', pen); if (pen === 'sit' && !/자리에 앉아요/.test(Q('.mq').textContent)) no('앉기', 0); if (pen === 'task' && /앉아요/.test(Q('.mq').textContent)) no('외우기', 0);
        if (Math.random() < 0.4) { hit = Math.floor(Math.random() * nT); Q('[data-hit="' + hit + '"]').click(); } me.forEach((_, i) => { if (i !== hit) me[i]++; }); if (sc().join() !== me.join()) no('점수', [sc(), me, hit]);
        [...document.querySelectorAll('#b-btns .solid')].pop().click(); }
      const pop = Q('#pop').textContent, top = Math.max(...me), w = me.map((v, i) => (v === top ? i + 1 + '모둠' : '')).filter(Boolean); if (Q('#pop').hidden || (w.length === 1 ? !pop.includes(w[0] + ' 우승') : !/결과/.test(pop))) no('끝', [me, pop.slice(0, 40)]); __mojum.Pop.hide(); }
    return { games, booms, out, T: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, [Math.min(...v).toFixed(1), Math.max(...v).toFixed(1)]])) };`);
  n += r.booms; bad += r.out.length; r.out.forEach((x) => console.log('  ✗', x)); console.log(`${r.games}게임, ${r.booms}번 터짐, 터진 시간(가장 빠름, 가장 늦음):`, JSON.stringify(r.T));
  /* 진짜 속도 + 소리 끔 */
  await c.go(url); await sleep(1200); const real = await c.eval(`${HELP} __mojum.set('sound', false); __mojum.set('bombT', [6, 8]); __mojum.startGame('bomb'); const s = performance.now(); A('start'); const hs = new Set(); while (!boomed() && performance.now() - s < 15000) { hs.add(Q('#b-bomb').dataset.hurry); await sl(50); } return [(performance.now() - s) / 1000, [...hs].join()];`);
  ok('진짜 속도로 저절로 터짐', real[0] >= 6 && real[0] <= 8.4 && /1.*2/.test(real[1]), real); console.log('진짜 속도, 6~8초로 정함:', real[0].toFixed(1) + '초에 터짐'); ok('JS 오류 없음', !c.errors.length, c.errors);
  console.log(`checked ${n}, failures: ${bad}`); c.close(); process.exit(bad ? 1 : 0);
})();
