// 재미 요소 검사: node test_fun.js <게임판 html>
// 발표자 뽑기 · 찬스 카드 · 황금 문제 · 모둠 이름 · 모험 지도가 게임 안에서 맞게 움직이는지, 화면이 넘치지 않는지 봐요.
const { launch, sleep } = require('./cdp.js');
const ARG = process.argv[3] || '', RULES = !ARG || ARG === 'rules', VW = ARG === 'rules' ? [] : (ARG || '1024x768,1280x720,1366x768,1920x1080').split(',').map((x) => x.split('x').map(Number));   // 나누어 돌리기: rules 또는 화면 크기
const url = require('url').pathToFileURL(process.argv[2]).href;
(async () => {
  const c = await launch(); let n = 0, bad = 0;
  const ok = (name, v, info = '') => { n++; if (!v) { bad++; console.log('  ✗', name, JSON.stringify(info)); } };
  const load = async (w = 1366, h = 768) => { await c.size(w, h); await c.go(url); await sleep(2000);
    await c.eval(`window.sl = (ms) => new Promise((r) => setTimeout(r, ms)); window.B = (re, root = '#qm, #pop, #gbody') => { const b = [...document.querySelectorAll(root.split(',').map((s) => s.trim() + ':not([hidden]) .btn').join(','))].find((x) => re.test(x.textContent)); if (b) b.click(); return !!b; };
      window.rnd = Math.random; window.gold = (on) => { window.__g = on; };`); };
  await load(); await c.eval(`localStorage.clear()`); await load();

  if (RULES) {
  /* 1. 처음 설정 · 저장 */
  ok('재미 요소 단추 3개 켜짐', (await c.eval(`return [...document.querySelectorAll('[data-fun]')].map((b) => b.getAttribute('aria-pressed')).join()`)) === 'true,true,true');
  await c.eval(`document.querySelector('[data-fun=gold]').click()`); await load();
  ok('끈 설정이 남음', (await c.eval(`return document.querySelector('[data-fun=gold]').getAttribute('aria-pressed')`)) === 'false');
  await c.eval(`document.querySelector('[data-fun=gold]').click()`);
  ok('모험 지도 띠', await c.eval(`return !!document.querySelector('#av-mini')`)); ok('모둠 꾸미기 단추', await c.eval(`return !!document.querySelector('#b-teams')`));
  await c.eval(`document.querySelector('#av-mini').click()`); await sleep(200); ok('지도가 열림', await c.eval(`const o = document.querySelector('#av-overlay'); return !!o && !o.hidden`));
  await load(); await c.eval(`document.querySelector('#b-teams').click()`); await sleep(200); ok('꾸미기 창이 열림', await c.eval(`const o = document.querySelector('#mt-overlay'); return !!o && !o.hidden`)); await load();

  /* 2. 황금 문제 비율: 처음 모둠 약 12%, 뒤처진 모둠 약 30%, 잇달아 나오지 않음, 끄면 0 */
  const rate = await c.eval(`const out = {}; __mojum.startGame('land'); for (const [k, o] of [['even', { bonus: 'x', behind: false }], ['behind', { bonus: 'x', behind: true }]]) { let g = 0, two = 0, last = false; for (let i = 0; i < 1500; i++) { __mojum.QM.open(Gen.make('add', 1), { team: 0, ...o }); const y = document.querySelector('.qm-card').classList.contains('gold'); g += y; two += y && last; last = y; __mojum.QM.hide(); } out[k] = [g / 1500, two]; } 
    __mojum.set('fun', ['who', 'chance']); let z = 0; for (let i = 0; i < 300; i++) { __mojum.QM.open(Gen.make('add', 1), { team: 0, bonus: 'x', behind: true }); z += document.querySelector('.qm-card').classList.contains('gold'); __mojum.QM.hide(); } out.off = z; __mojum.set('fun', ['who', 'chance', 'gold']); return out;`);
  ok('황금 비율', rate.even[0] > 0.07 && rate.even[0] < 0.15 && rate.behind[0] > 0.18 && rate.behind[0] < 0.29 && !rate.even[1] && !rate.behind[1] && rate.off === 0, rate); console.log('황금 문제 비율', JSON.stringify(rate));

  /* 3. 찬스 카드: 한 번씩, 무르기, 다른 모둠은 그대로, 새 게임이면 다시 */
  const cc = await c.eval(`const st = () => [...document.querySelectorAll('.cc')].map((b) => (b.disabled ? 0 : 1) + (b.classList.contains('on') ? 'on' : '')).join(); const open = (t, g = false) => { __mojum.QM.hide(); __mojum.QM.open(Gen.make('mul', 2), { team: t, bonus: '땅 점수 2배', gold: g, steal: true }); };
    const tap = (k) => document.querySelector('[data-cc=' + k + ']').click(); const o = []; __mojum.startGame('land'); open(0); o.push(st()); tap('hint'); o.push(st(), document.querySelector('.qhint').textContent.length > 8); tap('dbl'); o.push(st()); tap('dbl'); o.push(st()); tap('dbl'); tap('friend'); o.push(st(), document.querySelector('.qhint').textContent.includes('30초'));
    B(/정답 보기/); o.push(st(), document.querySelector('.qhint').hidden); open(0); o.push(st()); open(1); o.push(st()); open(1, true); o.push(st()); __mojum.QM.hide(); __mojum.startGame('land'); open(0); o.push(st()); __mojum.QM.hide(); return o;`);
  ok('찬스 카드', JSON.stringify(cc) === JSON.stringify(['1,1,1', '0,1,1', true, '0,1,1on', '0,1,1', '0,0,1on', true, '0,0,0on', true, '0,0,0', '1,1,1', '1,1,0', '1,1,1']), cc);

  /* 4. 보너스는 차례 모둠이 맞혔을 때만 */
  const bo = await c.eval(`const o = []; const go = (opt, act) => { let r = null; __mojum.QM.open(Gen.make('add', 1), { team: 0, steal: true, bonus: 'x', onDone: (w, x) => { r = [w, !!x]; }, ...opt }); act(); B(/계속하기/); return r; };
    o.push(go({ gold: true }, () => B(/맞았어요/))); o.push(go({ gold: false }, () => B(/맞았어요/))); o.push(go({ gold: true }, () => { B(/틀렸어요/); document.querySelector('#qm .btn.team').click(); B(/맞았어요/); })); o.push(go({ gold: true }, () => { B(/틀렸어요/); B(/가로채기 없이/); })); return o;`);
  ok('보너스 조건', JSON.stringify(bo) === '[[0,true],[0,false],[1,false],[null,false]]', bo);

  /* 5. 게임별 효과 */
  ok('땅따먹기에는 찬스 카드가 없음', await c.eval(`__mojum.startGame('land'); B(/1번 문제/); const r = !document.querySelector('#qm .cc, #qm .gtag') && !!document.querySelector('#qm .who'); __mojum.QM.hide(); return r;`));
  const keys = await c.eval(`let r = []; for (let t = 0; t < 30 && !r.length; t++) { __mojum.startGame('keys'); document.querySelector('#k-board .cell').click(); await sl(300); if (document.querySelector('#qm').hidden) { __mojum.Pop.hide(); continue; } if (!document.querySelector('.qm-card').classList.contains('gold')) document.querySelector('[data-cc=dbl]').click(); B(/맞았어요/); B(/계속하기/); B(/좋아요/); await sl(50); r = [document.querySelector('#k-turn').textContent, document.querySelectorAll('#k-teams .trow.now').length, [...document.querySelectorAll('#k-teams .trow')].findIndex((x) => x.classList.contains('now'))]; } return r;`);
  ok('열쇠: 같은 모둠이 한 번 더', keys[1] === 1 && keys[2] === 0, keys);
  /* 말판(한 모둠씩): 황금 문제나 보너스 카드로 맞히면 4칸 더. 다 함께 풀 때는 찬스 카드가 없음 */
  const RSTEP = `const st = () => __mojum.peek().stage, wait = async (f) => { for (let i = 0; i < 400 && !f(); i++) await sl(50); };`;
  for (let k = 0; k < 3; k++) {
    const r = await c.eval(`${RSTEP} __mojum.openGame('race'); __mojum.opt('race', 'special', '0'); __mojum.opt('race', 'mode', 'turn'); __mojum.startGame('race'); await sl(200); document.querySelector('#rc-go').click(); await wait(() => st() === 'ask'); const p0 = __mojum.peek().pos[0]; document.querySelector('#rc-go').click(); if (!document.querySelector('.qm-card').classList.contains('gold')) document.querySelector('[data-cc=dbl]').click(); B(/맞았어요/); B(/계속하기/); await wait(() => st() === 'roll'); return [p0, __mojum.peek().pos[0]];`);
    ok('말판: 보너스면 4칸 더', r[1] === r[0] + 4, r);
  }
  ok('말판(다 함께): 찬스 카드 없음', await c.eval(`${RSTEP} __mojum.set('teams', 2); __mojum.openGame('race'); __mojum.opt('race', 'mode', 'all'); const intro = document.querySelector('.rules').textContent; __mojum.startGame('race'); for (let i = 0; i < 6 && st() !== 'ask'; i++) { document.querySelector('#rc-go').click(); await sl(100); await wait(() => st() !== 'move'); } document.querySelector('#rc-go').click(); await wait(() => !document.querySelector('#qm').hidden); const r = !document.querySelector('#qm .cc, #qm .gtag') && !/찬스|황금/.test(intro); __mojum.QM.hide(); __mojum.set('teams', 4); return r;`));
  const tower = await c.eval(`let r = null, seen = 0; for (let t = 0; t < 40 && !r; t++) { __mojum.startGame('tower'); let f = 0; for (let q = 0; q < 9; q++) { const g = !!document.querySelector('.tw-q .gtag'); B(/정답 공개/); await sl(5); const b = document.querySelector('[data-n="2"]'); if (!b) break; b.click(); f += g ? 4 : 2; await sl(g ? 800 : 5); if (g) { await sl(300 * 18); r = [f, document.querySelector('.tw-side').textContent.replace(/\\s+/g, ' ').slice(0, 30)]; break; } B(/다음/); await sl(5); } } return r;`);
  ok('탑: 황금 문제는 2층씩', tower && tower[1].includes(tower[0] + '층'), tower);

  /* 6. 발표자 뽑기: 한 바퀴 돌 때까지 겹치지 않음, 두 친구는 서로 다름 */
  const who = await c.eval(`const st = window.setTimeout; __mojum.startGame('land'); __mojum.QM.open(Gen.make('add', 1), { team: 2, bonus: 'x' }); const b = () => document.querySelector('.qfun .who'), got = []; for (let i = 0; i < 8; i++) { b().click(); b().click(); await sl(1100); got.push(+b().textContent.match(/(\\d)번/)[1]); } __mojum.QM.hide();
    __mojum.startGame('human'); const two = []; for (let i = 0; i < 6; i++) { document.querySelector('#hc-who .who').click(); await sl(1100); two.push(document.querySelector('#hc-who .who').textContent.match(/\\d/g).join('')); } return { got, two };`);
  const set = (a) => new Set(a).size; ok('발표자 겹치지 않음', set(who.got.slice(0, 4)) === 4 && set(who.got.slice(4)) === 4 && who.got[3] !== who.got[4], who); ok('두 친구가 다름', who.two.every((x) => x.length === 2 && x[0] !== x[1]), who);
  ok('끄면 단추가 없음', await c.eval(`__mojum.set('fun', []); __mojum.startGame('land'); __mojum.QM.open(Gen.make('add', 1), { team: 0, bonus: 'x' }); const r = !document.querySelector('#qm .who, #qm .cc, #qm .gtag') && document.querySelector('.qfun').hidden; __mojum.QM.hide(); __mojum.startGame('cards'); const q = !document.querySelector('#gbody .who'); __mojum.set('fun', ['who', 'chance', 'gold']); return r && q;`));

  }
  /* 7. 넘침: 가장 긴 이름 · 6모둠 · 힌트를 편 상태 */
  for (const [w, h] of VW) {
    await load(w, h);
    await c.eval(`__mojum.TEAMS.name = (i) => ['반짝반짝별', '무지개토끼들', '꼬마탐험가들', '우주로켓친구', '용감한호랑이', '달콤한딸기들'][i]; __mojum.set('teams', 6); __mojum.home();`);
    for (const z of [1, 4]) {
      const r = await c.eval(`__mojum.set('fs', ${z}); __mojum.startGame('land'); const by = {}, out = []; let n = 0; for (const u of Object.keys(Gen.UNITS)) for (const lv of [1, 2, 3]) for (let i = 0; i < 120; i++) { const p = Gen.make(u, lv); (by[p.type] = by[p.type] || []); if (by[p.type].length < 3) by[p.type].push(p); }
        for (const t in by) by[t].forEach((p, i) => { __mojum.QM.open(p, { team: 1, steal: true, bonus: i % 2 ? '주사위 수 2배' : '한 번 더 고르기', gold: i === 1 }); const k = document.querySelector('.qm-card'), f = k.querySelector('.qfun');
          const chk = (st) => { n++; const a = k.scrollHeight - k.clientHeight, b = k.scrollWidth - k.clientWidth; if (a > 1 || b > 1) out.push(t + ' ' + st + ' +' + a + ',' + b); }; chk('처음');
          const hb = document.querySelector('[data-cc=hint]'); if (hb && !hb.disabled) { hb.click(); chk('힌트'); } else { const q = k.querySelector('.qhint'); q.innerHTML = '<b>힌트</b> ' + __mojum.hintOf(p); q.hidden = false; window.dispatchEvent(new Event('resize')); chk('힌트'); }
          B(/틀렸어요/); chk('가로채기'); B(/가로채기 없이/); chk('정답'); __mojum.QM.hide();
          if (i < 2) { __mojum.QM.open(p, { all: true, badge: '문제 10 / 10' }); const g = document.querySelector('.qm-card'), ck = (st) => { n++; const a = g.scrollHeight - g.clientHeight, b = g.scrollWidth - g.clientWidth; if (a > 1 || b > 1) out.push(t + ' 다 함께 ' + st + ' +' + a + ',' + b); }; ck('처음'); B(/정답 공개/); ck('모둠 고르기'); B(/모두 맞혔/); ck('다 고름'); __mojum.QM.hide(); } });
        return { n, out };`);
      n += r.n; bad += r.out.length; console.log(`${w}x${h} 크기${z + 1}: 문제 창 ${r.n}번, 넘침 ${r.out.length}`, r.out.slice(0, 8).join(' | '));
    }
    await c.eval(`__mojum.set('fs', 1)`);
    for (const g of ['keys', 'land', 'chain', 'tower', 'human', 'race', 'bomb', 'cards']) { await c.eval(`__mojum.startGame('${g}')`); await sleep(250);
      const q = await c.eval(`const l = []; for (const e of document.querySelectorAll('#gbody, .nm, .tname, .sc, .trow, .turn, .order > div, .rc-turn, .rc-side, .scores, .hc, .tw-q')) { if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) l.push((e.id || e.className) + ' 가로+' + (e.scrollWidth - e.clientWidth)); if (e.id === 'gbody' && e.scrollHeight > e.clientHeight + 1) l.push('gbody 세로+' + (e.scrollHeight - e.clientHeight)); }
        for (const e of document.querySelectorAll('.trow .nm, .sc .nm, .order b')) { if (e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).fontSize) * (e.currentCSSZoom || 1) * 2.1) l.push('이름 두 줄 ' + (e.parentNode.className || 'order')); } return [...new Set(l)];`);
      ok(`${w}x${h} ${g} 긴 이름`, !q.length, q); }
  }
  ok('JS 오류 없음', !c.errors.length, c.errors);
  console.log(`checked ${n}, failures: ${bad}`); c.close(); process.exit(bad ? 1 : 0);
})();
