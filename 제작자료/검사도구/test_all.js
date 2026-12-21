// 다 함께 푸는 문제 창(땅따먹기·말판) 넘침 검사: node test_all.js <게임판 html> [화면 크기]
// 6모둠에서 정답을 열고 모둠을 모두 고른 화면을 봐요. 생각 시간을 켰을 때와 껐을 때, 문제 유형마다 글이 가장 긴 문제로 해 봐요.
const { launch, sleep } = require('./cdp.js');
const VW = (process.argv[3] || '1024x768,1280x720,1366x768,1920x1080').split(',').map((x) => x.split('x').map(Number)); const url = require('url').pathToFileURL(process.argv[2]).href;
(async () => {
  const c = await launch(); let n = 0, bad = 0;
  for (const [w, h] of VW) for (const think of [0, 30]) {
    await c.size(w, h); await c.go(url); await sleep(1200);
    const r = await c.eval(`__mojum.set('teams', 6); __mojum.set('think', ${think}); const by = {}, out = {}; let n = 0; const B = (r) => [...document.querySelectorAll('#qm .btn')].find((b) => r.test(b.textContent)), len = (p) => (p.q + p.ex + (p.sub || '')).length;
      for (const u of Object.keys(Gen.UNITS)) for (const l of [1, 2, 3]) for (const f of [null, ['choice'], ['visual'], ['story']]) for (let i = 0; i < 60; i++) { const p = Gen.make(u, l, f); (by[p.type] = by[p.type] || []).push(p); }
      for (const t in by) for (const p of by[t].sort((a, b) => len(b) - len(a)).slice(0, 4)) { __mojum.QM.open(p, { all: true, badge: '문제 1 / 9', give: (k) => k + '모둠 2칸 더 가기 ▶', onSwap() {} });
        for (const st of ['문제', '정답']) { if (st === '정답') { B(/정답 공개/).click(); B(/모두 맞혔/).click(); } n++; const k = document.querySelector('.qm-card'), x = k.scrollWidth - k.clientWidth, y = k.scrollHeight - k.clientHeight; if (x > 1 || y > 1) out[t + ' ' + st] = '+' + x + ',' + y; } __mojum.QM.hide(); }
      return { n, out };`); n += r.n; const e = Object.entries(r.out); bad += e.length; console.log(`${w}x${h} 생각 시간 ${think}초: ${r.n}번, 넘침 ${e.length}`, e.map((x) => x.join(' ')).join(' | '));
  }
  console.log(`checked ${n}, failures: ${bad}`, 'JS 오류:', JSON.stringify(c.errors)); c.close(); process.exit(bad ? 1 : 0);
})();
