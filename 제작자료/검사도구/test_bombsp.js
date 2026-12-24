// 폭탄 돌리기 특별 문제 검사: node test_bombsp.js <게임판 html>
// 셋째 값으로 모둠 수를 고를 수 있어요 (예: 2,3). 황금·점프·거꾸로·방패·지목 카드, 방패로 막기, 터진 모둠 고치기, 마지막 판 2배를 모둠 수마다 확인해요. 시계는 20배 빠르게 돌려요.
const { launch, sleep } = require('./cdp.js'); const url = require('url').pathToFileURL(process.argv[2]).href, TEAMS = process.argv[3] || '2,3,4,5,6';
(async () => {
  const c = await launch(); await c.size(1280, 720); await c.go(url); await sleep(1500);
  const r = await c.eval(`const K = 20, st = window.setTimeout.bind(window), dn = Date.now.bind(Date), t0 = dn(); window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) / K, ...a); Date.now = () => t0 + (dn() - t0) * K;
    const sl = (ms) => new Promise((r) => st(r, ms)), Q = (s) => document.querySelector(s), A = (k) => Q('[data-a=' + k + ']').click(), P = () => __mojum.peek(), boomed = () => !Q('#b-mis').hidden;
    const out = [], no = (m, x) => { if (out.length < 20) out.push(m + ' ' + JSON.stringify(x)); }; let n = 0, games = 0; const seen = {}, rate = [0, 0];
    const ok = (m, v, x) => { n++; if (!v) no(m, x); };
    const SETS = [['gold', 'jump', 'rev', 'shield', 'aim'], ['gold', 'jump', 'rev', 'shield'], ['jump'], ['aim', 'rev']]; for (const nT of [${TEAMS}]) for (const set of SETS) { games++; const dbl = SETS.indexOf(set) % 2 ? '1' : '2';
      const total = 3; __mojum.set('teams', nT); __mojum.set('bombT', [20, 30]); __mojum.openGame('bomb'); __mojum.opt('bomb', 'rounds', String(total)); __mojum.opt('bomb', 'cards', set.slice()); __mojum.opt('bomb', 'dbl', dbl); __mojum.startGame('bomb');
      const want = set.filter((k) => nT > 2 || k === 'gold' || k === 'shield'); let me = Array(nT).fill(0), sh = Array(nT).fill(false);
      ok('카드 목록', JSON.stringify(P().cards) === JSON.stringify(want), [nT, P().cards, want]);
      for (let rd = 0; rd < total; rd++) { const m = dbl === '2' && rd === total - 1 ? 2 : 1;
        ok('배수', P().mult === m, [rd, P().mult]); ok('2배 표시', /2배/.test(Q('#b-rd').textContent) === (m === 2), Q('#b-rd').textContent);
        A('start'); let p = P(); ok('첫 모둠·방향', p.turn === rd % nT && p.dir === 1, p); ok('첫 문제는 보통', !p.sp, p.sp); let prevSp = null, k = 0;
        while (!boomed() && k++ < 400) { p = P(); if (p.state !== 'live') break; const t = p.turn, d = p.dir;
          if (p.sp) { seen[p.sp] = (seen[p.sp] || 0) + 1; rate[0]++; ok('나올 수 있는 카드', want.includes(p.sp), [nT, p.sp]); ok('연달아 안 나옴', !prevSp, [prevSp, p.sp]); if (p.sp === 'shield') ok('방패 두 번 안 줌', !sh[t] && sh.filter(Boolean).length < Math.ceil(nT / 2), [sh, t]);
            ok('카드 표시', Q('#b-q').dataset.sp === p.sp && !!Q('.b-sptag'), p.sp); }
          rate[1]++; prevSp = p.sp;
          if (Math.random() < 0.1) { A('ans'); A('again'); const q = P(); ok('같은 모둠 새 문제', q.turn === t && q.dir === d, [t, q.turn]); await sl(16); continue; }
          A('ok'); let q = P();
          const step = (x, j, dd) => (((x + dd * j) % nT) + nT) % nT;
          if (p.sp === 'aim') { ok('지목 화면', q.aiming && q.turn === t && Q('[data-aim]') && !Q('[data-aim="' + t + '"]') && !Q('[data-a=ok]'), q); if (Math.random() < 0.3) { A('pause'); A('go'); ok('멈춰도 지목', P().aiming, P()); }
            const btns = [...document.querySelectorAll('[data-aim]')]; ok('지목 단추 수', btns.length === nT - 1, btns.length); const b = btns[Math.floor(Math.random() * btns.length)], to = +b.dataset.aim; b.click(); q = P(); ok('지목한 모둠으로', q.turn === to && !q.aiming, [to, q.turn]); }
          else if (p.sp === 'gold') { me[t] += m; ok('황금 점수', q.turn === step(t, 1, d), [t, q.turn]); }
          else if (p.sp === 'jump') ok('점프', q.turn === step(t, 2, d), [nT, t, d, q.turn]);
          else if (p.sp === 'rev') ok('거꾸로', q.dir === -d && q.turn === step(t, 1, -d), [t, d, q]);
          else if (p.sp === 'shield') { sh[t] = true; ok('방패', q.shield[t] && q.turn === step(t, 1, d), q); }
          else ok('보통', q.turn === step(t, 1, d) && q.dir === d, [t, d, q.turn]);
          ok('점수', q.s.join() === me.join(), [q.s, me]); ok('방패 목록', q.shield.join() === sh.join(), [q.shield, sh]);
          ok('방패 표시', !Q('#b-sh').hidden === sh.some(Boolean), sh); await sl(16); }
        if (!boomed()) { no('안 터짐', [nT, rd]); break; }
        let hit = P().turn; const use = (h) => { if (sh[h]) sh[h] = false; else me = me.map((v, i) => (i === h ? v : v + m)); }, undo = (h, used) => { if (used) sh[h] = true; else me = me.map((v, i) => (i === h ? v : v - m)); };
        let used = sh[hit]; use(hit); ok('터짐 점수', P().s.join() === me.join() && P().shield.join() === sh.join(), [P(), me, sh, hit]);
        ok('막음 표시', /방패가 막았어요/.test(Q('.mh').textContent) === used && (used || Q('.mh').textContent.includes(m + '점')), Q('.mh').textContent);
        for (let j = 0; j < 2; j++) if (Math.random() < 0.5) { const h2 = Math.floor(Math.random() * nT); if (h2 === hit) continue; Q('[data-hit="' + h2 + '"]').click(); undo(hit, used); hit = h2; used = sh[hit]; use(hit);
          ok('고친 뒤 점수', P().s.join() === me.join() && P().shield.join() === sh.join(), [P().s, me, P().shield, sh]); ok('고친 뒤 표시', /방패가 막았어요/.test(Q('.mh').textContent) === used, Q('.mh').textContent); }
        [...document.querySelectorAll('#b-btns .solid')].pop().click(); }
      const top = Math.max(...me), w = me.map((v, i) => (v === top ? i + 1 + '모둠' : '')).filter(Boolean), pop = Q('#pop').textContent; ok('끝', !Q('#pop').hidden && (w.length > 1 || pop.includes(w[0] + ' 우승')), [me, pop.slice(0, 30)]); __mojum.Pop.hide(); }
    /* 카드를 모두 끄면 특별 문제가 안 나와요 */
    __mojum.set('teams', 4); __mojum.set('bombT', [170, 180]); __mojum.openGame('bomb'); __mojum.opt('bomb', 'cards', []); __mojum.opt('bomb', 'dbl', '1'); __mojum.startGame('bomb'); A('start'); let none = 0; for (let i = 0; i < 80; i++) { if (P().sp) none++; A('ok'); await sl(16); } ok('빼기', none === 0 && P().cards.length === 0 && Q('#b-dir').hidden, none);
    const rules = (o) => { __mojum.openGame('bomb'); Object.entries(o).forEach(([k, v]) => __mojum.opt('bomb', k, v)); __mojum.openGame('bomb'); return Q('#in-rules').textContent; };
    const r1 = rules({ dbl: '2', cards: ['gold', 'jump', 'rev', 'shield'] }), r2 = rules({ cards: [], dbl: '1' });
    ok('규칙 글', r1.includes('특별 문제(황금·점프·거꾸로·방패)') && /2배/.test(r1) && !/지목/.test(r1) && !/특별/.test(r2) && !/2배/.test(r2), [r1, r2]);
    __mojum.openGame('bomb'); __mojum.opt('bomb', 'cards', ['gold', 'jump', 'rev', 'shield']); __mojum.openGame('bomb'); const ob = () => document.querySelectorAll('.optb')[1]; ob().click();
    ok('카드 창', document.querySelectorAll('[data-card]').length === 5 && document.querySelectorAll('[data-card][aria-pressed=true]').length === 4, 0); Q('[data-card=gold]').click(); Q('[data-card=aim]').click(); [...document.querySelectorAll('#pop .btn')].find((b) => /그대로/.test(b.textContent)).click();
    ok('그대로 두기', /황금·점프·거꾸로·방패/.test(ob().textContent), ob().textContent); ob().click(); Q('[data-card=gold]').click(); Q('[data-card=aim]').click(); Q('#pop .solid').click();
    ok('카드 바꾸기', /^점프·거꾸로·방패·지목/.test(ob().textContent) && Q('#in-rules').textContent.includes('(점프·거꾸로·방패·지목)'), [ob().textContent]);
    ob().click(); ['jump', 'rev', 'shield', 'aim'].forEach((k) => Q('[data-card=' + k + ']').click()); Q('#pop .solid').click(); ok('모두 끄기', /없음/.test(ob().textContent) && !/특별/.test(Q('#in-rules').textContent), ob().textContent);
    return { n, games, out, seen, rate: (rate[0] / rate[1]).toFixed(3) };`);
  console.log(`${r.games}게임, 나온 특별 문제:`, JSON.stringify(r.seen), '비율', r.rate); r.out.forEach((x) => console.log('  ✗', x));
  const bad = r.out.length + (c.errors.length ? 1 : 0); if (c.errors.length) console.log('  ✗ JS 오류', c.errors);
  console.log(`checked ${r.n + 1}, failures: ${bad}`); c.close(); process.exit(bad ? 1 : 0);
})();
