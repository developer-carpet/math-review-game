// 땅따먹기(모두 함께 풀기) 규칙 검사: node test_land.js <게임판 html>
// 모둠 2~6개, 문제 수 6·8·10에서 맞힌 모둠을 아무렇게나 골라 끝까지 해 보며 별, 땅, 고르는 순서, 되돌리기, 순위를 따로 계산해 맞춰 봐요.
const { launch, sleep } = require('./cdp.js');
const url = require('url').pathToFileURL(process.argv[2]).href;
(async () => {
  const c = await launch(); await c.size(1280, 720); await c.go(url); await sleep(1000); await c.eval('localStorage.clear()'); await c.go(url); await sleep(1500);
  const r = await c.eval(`
    const out = []; let games = 0, steps = 0, undos = 0; const no = (m, x) => { if (out.length < 20) out.push(m + ' ' + JSON.stringify(x)); };
    const B = (re) => { const b = [...document.querySelectorAll('#qm .btn, #gbody .btn, #pop .btn')].find((x) => re.test(x.textContent) && !x.disabled); if (!b) throw new Error('단추 없음 ' + re); b.click(); };
    const S = () => ({ star: [...document.querySelectorAll('#l-teams .trow')].map((t) => t.querySelectorAll('.sts i:not(.off)').length), land: [...document.querySelectorAll('#l-teams .pts')].map((t) => parseInt(t.textContent.match(/\\d+/)[0], 10)), free: document.querySelectorAll('#l-board .free').length, now: [...document.querySelectorAll('#l-teams .trow')].findIndex((t) => t.classList.contains('now')), turn: document.querySelector('#l-turn').textContent });
    const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    /* 이어진 땅: 칸 번호로 따로 계산 (같은 무리끼리 합치기) */
    const link = (own, t) => { const id = own.map((x, i) => (x === t ? i : -1)); for (let k = 0; k < 25; k++) for (let i = 0; i < 25; i++) if (id[i] >= 0) for (const j of [i % 5 < 4 ? i + 1 : -1, i + 5]) if (j >= 0 && j < 25 && id[j] >= 0) id[i] = id[j] = Math.min(id[i], id[j]); const n = {}; id.forEach((x) => { if (x >= 0) n[x] = (n[x] || 0) + 1; }); return Math.max(0, ...Object.values(n)); };
    for (const nT of [2, 3, 4, 5, 6]) for (const cnt of ['6', '8', '10']) for (const pr of [1, 0.7, 0.3]) {
      __mojum.home(); __mojum.set('teams', nT); __mojum.openGame('land');
      const chips = [...document.querySelectorAll('[data-k=count] .chip')].map((b) => b.dataset.v); if (!eq(chips, nT > 5 ? ['6', '8'] : ['6', '8', '10'])) no('문제 수 보기', [nT, chips]); if (!document.querySelector('[data-k=count] .chip[aria-pressed=true]')) no('고른 문제 수가 없음', nT);
      __mojum.opt('land', 'count', cnt); __mojum.startGame('land'); games++;
      const total = Math.min(+cnt, nT > 5 ? 8 : 10), star = Array(nT).fill(0), own = Array(25).fill(null);
      for (let q = 0; q < total; q++) {
        if (S().turn !== '문제 ' + (q + 1) + ' / ' + total) no('문제 번호', S().turn);
        B(/번 문제 (다시 )?보기/); if (q === 1) { B(/다른 문제로/); } if (q === 2) { const a = document.querySelector('.qq').innerHTML; B(/닫기/); B(/다시 보기/); if (a !== document.querySelector('.qq').innerHTML) no('닫은 문제가 바뀜', q); }
        if (!document.querySelector('.qans').hidden) no('정답이 미리 보임', q); B(/정답 공개/); if (document.querySelector('.qans').hidden) no('정답이 안 보임', q);
        const right = [...Array(nT).keys()].filter(() => Math.random() < pr); if (right.length === nT && pr === 1) B(/모두 맞혔/); else right.forEach((t) => document.querySelectorAll('.pickt')[t].click());
        const before = S(); B(right.length ? new RegExp(right.length + '모둠에 별') : /맞힌 모둠이 없/); right.forEach((t) => star[t]++); steps++;
        if (Math.random() < 0.3 && !document.querySelector('#l-undo').disabled && document.querySelector('#pop').hidden) { document.querySelector('#l-undo').click(); undos++; const u = S(); if (!eq([u.star, u.land], [before.star, before.land]) || u.turn !== '문제 ' + (q + 1) + ' / ' + total) no('되돌리기(별)', [before, u]);
          B(/다시 보기/); B(/정답 공개/); right.forEach((t) => document.querySelectorAll('.pickt')[t].click()); B(right.length ? /에 별/ : /맞힌 모둠이 없/); }
        for (let k = 0; k < nT; k++) { const t = (q + k) % nT; if (star[t] < 2) continue; const s = S(); if (s.now !== t) no('고르는 순서', [q, t, s.now]);
          const f = [...document.querySelectorAll('#l-board .free')], b = f[Math.floor(Math.random() * f.length)], i = +b.dataset.i; b.click(); own[i] = t; star[t] -= 2;
          if (Math.random() < 0.2 && document.querySelector('#pop').hidden) { document.querySelector('#l-undo').click(); undos++; if (S().now !== t || S().free !== own.filter((x) => x == null).length + 1) no('되돌리기(땅)', S()); document.querySelector('#l-board .free[data-i="' + i + '"]').click(); } }
        const s = S(), L = star.map((_, t) => own.filter((x) => x === t).length); if (!eq(s.star, star) || !eq(s.land, L) || s.free !== own.filter((x) => x == null).length) no('별과 땅', [star, L, s]);
      }
      if (document.querySelector('#pop').hidden) { no('결과 창이 없음', nT); continue; }
      const rows = [...document.querySelectorAll('.rank li')].map((x) => ({ rk: parseInt(x.querySelector('.rk').textContent), nm: +x.querySelector('.nm').textContent.match(/\\d/)[0] - 1, t: x.textContent }));
      const key = (t) => own.filter((x) => x === t).length * 10000 + star[t] * 100 + link(own, t);
      rows.forEach((x) => { const want = 1 + star.filter((_, t) => key(t) > key(x.nm)).length; if (x.rk !== want) no('순위', [x, want]); if (!x.t.includes('땅 ' + own.filter((y) => y === x.nm).length + '칸') || !x.t.includes('별 ' + star[x.nm] + '개') || !x.t.includes('이어진 땅 ' + link(own, x.nm) + '칸')) no('결과 글', x); });
      __mojum.Pop.hide();
    }
    /* 지금 끝내기 → 이어서 하기 */
    __mojum.set('teams', 4); __mojum.startGame('land'); B(/1번 문제/); B(/정답 공개/); B(/모두 맞혔/); B(/에 별/); B(/지금 끝내기/); B(/이어서 하기/); const e = S(); if (e.turn !== '문제 2 / 10' && !/문제 2/.test(e.turn)) no('이어서 하기', e); if (!eq(e.star, [1, 1, 1, 1])) no('이어서 하기 별', e);
    return { games, steps, undos, out };`);
  console.log(`땅따먹기 ${r.games}판, 문제 ${r.steps}개, 되돌리기 ${r.undos}번, 실패 ${r.out.length}`, r.out.slice(0, 10).join('\n'), 'JS 오류:', JSON.stringify(c.errors));
  c.close(); process.exit(r.out.length || c.errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
