// JS 오류 점검: node smoke.js <html> [캡처 폴더]
// 8개 게임을 난이도 3단계로 모두 시작하고, 말판은 몇 차례 실제로 진행해 보고, 문제 창을 단원 × 난이도 × 형태별로 열어 봐요.
const { launch, sleep } = require('./cdp.js');
const fs = require('fs');
const url = require('url').pathToFileURL(process.argv[2]).href;
const dir = process.argv[3] || 'shots';
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const c = await launch(); await c.size(1366, 768);
  await c.go(url); await sleep(1500);
  await c.shot(`${dir}/home.png`);
  const games = await c.eval(`return [...document.querySelectorAll('.gcard')].map(b=>b.dataset.g)`);
  let started = 0;
  for (const g of games) for (const d of ['1', '2', '3']) {
    await c.eval(`__mojum.openGame('${g}'); __mojum.opt('${g}','diff','${d}'); __mojum.startGame('${g}')`); await sleep(350); started++;
    if (d === '2') await c.shot(`${dir}/g_${g}.png`);
  }
  // 말판: 주사위 → 이동 → 다 함께 문제 → 2칸 더, 두 바퀴
  await c.eval(`__mojum.openGame('race'); __mojum.startGame('race'); const sl = (ms) => new Promise((r) => setTimeout(r, ms)), Q = (s) => document.querySelector(s), B = (re) => { const b = [...document.querySelectorAll('#qm .btn')].find((x) => re.test(x.textContent)); if (b) b.click(); };
    for (let i = 0; i < 1000 && __mojum.peek().round < 2 && !__mojum.peek().over; i++) { if (!Q('#qm').hidden) { B(/정답 공개/); await sl(100); B(/모두 맞혔/); B(/2칸 더/); } else if (!Q('#rc-go').disabled) Q('#rc-go').click(); await sl(100); }`); await c.shot(`${dir}/race_play.png`);
  // 문제 창: 단원 × 난이도 × 형태
  const opened = await c.eval(`let n = 0; const F = Object.keys(Gen.FORMS);
    for (const u of Object.keys(Gen.UNITS)) for (const lv of [1,2,3]) for (const f of [null, ...F.map(x=>[x])]) for (let i=0;i<3;i++) {
      const p = Gen.make(u, lv, f); __mojum.QM.open(p, {team: 0, steal: true}); n++;
      [...document.querySelectorAll('#qm .btn')].find(b=>/정답 보기/.test(b.textContent)).click(); __mojum.QM.hide(); }
    return n;`);
  await c.eval(`window.__mojum.home()`); await c.eval(`document.documentElement.dataset.theme='arcade'`); await sleep(300); await c.shot(`${dir}/home_dark.png`);
  console.log(`games ${games.join(',')} (started ${started} times), QM opened ${opened}, errors ${JSON.stringify(c.errors)}`);
  c.close(); process.exit(c.errors.length ? 1 : 0);
})();
