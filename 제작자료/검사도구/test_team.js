// 모둠 글씨 크기 검사: node test_team.js <게임판 html> [화면 크기, 예: 1280x720,1366x768]
// 모둠 글씨 5단계 × 화면 4가지 × 모둠 수(2·4·6) × 게임에서 이름 잘림, 넘침, 칸 밖으로 나가는 글씨를 찾아요. 긴 모둠 이름도 넣어 봐요.
const { launch, sleep } = require('./cdp.js');
const VW = (process.argv[3] || '1024x768,1280x720,1366x768,1920x1080').split(',').map((x) => x.split('x').map(Number));
const url = require('url').pathToFileURL(process.argv[2]).href;
(async () => {
  const c = await launch(); let bad = 0, n = 0;
  for (const [w, h] of VW) {
    await c.size(w, h); await c.go(url); await sleep(1000); await c.eval('localStorage.clear()'); await c.go(url); await sleep(1800);
    for (const ts of [0, 1, 2, 3, 4]) { const px = {};
      for (const nT of [2, 4, 6]) for (const g of ['keys', 'land', 'chain', 'tower', 'human', 'race', 'bomb', 'cards']) {
        await c.eval(`__mojum.home(); __mojum.set('ts', ${ts}); __mojum.set('teams', ${nT}); __mojum.openGame('${g}'); __mojum.startGame('${g}');`); await sleep(60);
        const r = await c.eval(`const o = [], W = innerWidth, g = document.querySelector('#gbody');
          const sp = (s) => document.querySelectorAll(s).forEach((e) => { if (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) o.push(s + ' +' + (e.scrollHeight - e.clientHeight) + ',' + (e.scrollWidth - e.clientWidth)); });
          ['#gbody', '.k-right', '.rc-side', '.tw-info', '.tw-q', '.river', '.hc', '.trow .nm', '.sc .nm'].forEach(sp);
          const inside = (s, p) => document.querySelectorAll(s).forEach((e) => { const q = e.closest(p); if (!q) return; const a = e.getBoundingClientRect(), b = q.getBoundingClientRect(); if (a.left < b.left - 2 || a.right > b.right + 2 || a.bottom > b.bottom + 2) o.push(s + ' 밖 ' + [a.left - b.left, b.right - a.right, b.bottom - a.bottom].map(Math.round)); });
          inside('.turn', '.k-left,.hc-main,.ch-top'); inside('.trow', '.k-right'); inside('.order div', '.rc-side'); inside('.order div *', '.order div'); inside('.trow .right', '.trow'); inside('.sc', '#gbody'); { const s = document.querySelector('.scores'), t = s && s.getBoundingClientRect().top; if (s) document.querySelectorAll('.hc-main > *,.hc-clock > *,.nc > *,.river > *').forEach((e) => { const q = e.getBoundingClientRect(); if (q.height && q.bottom > t + 2) o.push('점수판과 겹침 ' + e.className); }); }
          inside('.goal span', '.tw-tower');
          const e = document.querySelector('.trow .nm,.order b,.sc .nm'); return { o, px: e ? Math.round(parseFloat(getComputedStyle(e).fontSize) * (e.currentCSSZoom || 1)) : 0 };`);
        n++; if (r.px) (px[nT] = px[nT] || []).push(r.px); if (r.o.length) { bad++; console.log('  ✗', w, '모둠글씨' + (ts + 1), nT + '모둠', g, r.o.slice(0, 4).join(' | ')); }
      }
      console.log(`${w}x${h} 모둠 글씨 ${ts + 1}: 실제 크기(px, 열쇠·땅·징검다리·시계·말판·카드)`, JSON.stringify(px));
    }
  }
  console.log(`checked ${n} screens, failures: ${bad}`, 'JS 오류:', JSON.stringify(c.errors)); c.close(); process.exit(0);
})();
