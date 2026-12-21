// 문제 글자 크기 검사: node test_size.js <게임판 html> [화면 크기, 예: 1280x720,1366x768]
// 글자 크기 5단계 × 화면 4가지에서 모든 문제 유형을 열고(정답 공개 전·후), 문제가 나오는 게임 5개도 열어 넘침을 찾아요.
const { launch, sleep } = require('./cdp.js');
const VW = (process.argv[3] || '1024x768,1280x720,1366x768,1920x1080').split(',').map((x) => x.split('x').map(Number));
const url = require('url').pathToFileURL(process.argv[2]).href;
(async () => {
  const c = await launch(); let bad = 0, n = 0;
  for (const [w, h] of VW) {
    await c.size(w, h); await c.go(url); await sleep(2000);
    for (const fs of [0, 1, 2, 3, 4]) {
      const r = await c.eval(`
        __mojum.home(); __mojum.set('fs', ${fs}); __mojum.set('teams', 6);
        const out = [], zs = []; let n = 0; const ov = (e) => [e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth];
        const by = {};
        for (const u of ['add','num4','mul','len','time','graph','rule']) for (const lv of [1,2,3]) for (let i = 0; i < 150; i++) { const p = Gen.make(u, lv); (by[p.type] = by[p.type] || []); if (by[p.type].length < 3) by[p.type].push(p); }
        for (const t in by) for (const p of by[t]) { __mojum.QM.open(p, { team: 1, steal: true }); const k = document.querySelector('.qm-card');
          for (const st of ['ask', 'steal', 'done']) {
            if (st === 'steal') [...document.querySelectorAll('#qm .btn')].find((b) => /틀렸어요/.test(b.textContent)).click();
            if (st === 'done') [...document.querySelectorAll('#qm .btn')].find((b) => /가로채기 없이/.test(b.textContent)).click();
            const [a, b] = ov(k); n++; zs.push(+k.dataset.z); if (a > 1 || b > 1) out.push(t + ' ' + st + ' +' + a + ',' + b + ' z' + k.dataset.z); }
          __mojum.QM.hide(); }
        return { n, out, min: Math.min(...zs), avg: (zs.reduce((a, b) => a + b, 0) / zs.length).toFixed(2) };`);
      n += r.n; bad += r.out.length; console.log(`${w}x${h} 크기${fs + 1}: 문제 창 ${r.n}번, 실제 배율 평균 ${r.avg} 최소 ${r.min}, 넘침 ${r.out.length}`, r.out.slice(0, 6).join(' | '));
      for (const g of ['chain', 'tower', 'human', 'bomb', 'cards']) for (const d of ['1', '3']) for (let i = 0; i < 4; i++) {
        await c.eval(`__mojum.home(); __mojum.openGame('${g}'); __mojum.opt('${g}', 'diff', '${d}'); __mojum.startGame('${g}');`); await sleep(40);
        for (const st of ['처음', '정답']) {
          if (st === '정답') { if (g === 'bomb') await c.eval(`__mojum.set('bombT', [170, 180]); document.querySelector('[data-a=start]').click();`); await c.eval(`const b = [...document.querySelectorAll('#gbody .btn')].find((x) => /정답/.test(x.textContent)); if (b) b.click();`); await sleep(40); }
          const q = await c.eval(`const l = []; for (const s of ['#gbody', '.river', '.tw-q', '.hc', '.bomb-q', '.bomb-wrap']) { const e = document.querySelector(s); if (e && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)) l.push(s + ' +' + (e.scrollHeight - e.clientHeight) + ',' + (e.scrollWidth - e.clientWidth)); } return l;`);
          n++; if (q.length) { bad++; console.log('  ✗', w, '크기' + (fs + 1), g, '난이도' + d, st, q.join(' ')); }
        }
      }
    }
  }
  console.log(`checked ${n} screens, failures: ${bad}`, 'JS 오류:', JSON.stringify(c.errors)); c.close(); process.exit(0);
})();
