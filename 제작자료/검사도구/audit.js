// 화면 넘침 자동 점검: node audit.js <html> [shotsDir]
const { launch, sleep } = require('./cdp');
const fs = require('fs');
const file = process.argv[2];
const shotDir = process.argv[3];
const URL = require('url').pathToFileURL(file).href;

const AUDIT = `
window.__audit = function(tag, opt){
  opt = opt || {};
  const out = []; const W = innerWidth, H = innerHeight;
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const name = (el) => (el.className && el.className.baseVal === undefined ? el.tagName.toLowerCase() + '.' + String(el.className).trim().split(/\\s+/).join('.') : el.tagName) + ' "' + el.textContent.trim().slice(0, 30) + '"';
  const se = document.scrollingElement;
  if (se.scrollWidth > W + 1) out.push('가로 스크롤 ' + se.scrollWidth + '>' + W);
  if (!opt.allowV && se.scrollHeight > H + 1) out.push('세로 스크롤 ' + se.scrollHeight + '>' + H);
  const boxSel = '.rc-turn,.rc-steps span,.rc-banner,.ftag,.dnote,.cell,.sqr,.stone,.ncard,.chip,.btn,.trow,.sc,.utag,.pill,.gcard,.qm-card,.pop-card,.tw-q,.mission,.shore,.order div,.die,.rank li,.legend span,.intro,.hc-say,.bomb-topic,.nc-mis,.kslot,.tk,.badge,.top,.gname';
  document.querySelectorAll(boxSel).forEach((el) => { if (!vis(el)) return;
    if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2) out.push('내용 넘침 ' + name(el) + ' ' + el.scrollWidth + 'x' + el.scrollHeight + ' > ' + el.clientWidth + 'x' + el.clientHeight);
    const r = el.getBoundingClientRect();
    if (r.right > W + 1 || r.left < -1 || (!opt.allowV && r.bottom > H + 1)) out.push('화면 밖 ' + name(el) + ' ' + Math.round(r.left) + ',' + Math.round(r.top) + '-' + Math.round(r.right) + ',' + Math.round(r.bottom));
  });
  document.querySelectorAll('.cell,.sqr,.stone,.ncard,.btn,.chip,.sc,.trow,.utag,.order div,.rank li,.shore,.gcard').forEach((el) => { if (!vis(el)) return;
    const r = el.getBoundingClientRect(); const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
    while ((n = tw.nextNode())) { if (!n.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n);
      for (const q of rg.getClientRects()) if (q.left < r.left - 1 || q.right > r.right + 1 || q.top < r.top - 1 || q.bottom > r.bottom + 1) { out.push('글자 삐져나옴 ' + name(el) + ' "' + n.textContent.trim().slice(0, 20) + '"'); break; } }
  });
  let minF = 99, minT = '';
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = tw.nextNode())) { const p = n.parentElement; if (!n.textContent.trim() || !vis(p)) continue; if (p.closest('svg')) continue; const f = parseFloat(getComputedStyle(p).fontSize); if (f < minF) { minF = f; minT = n.textContent.trim().slice(0, 20); } }
  return { tag, issues: [...new Set(out)], minFont: minF + 'px "' + minT + '"' };
};`;

const VIEWS = process.argv[3] ? process.argv[3].split(',').map((x) => x.split('x').map(Number)) : [[1280, 720], [1366, 768], [1920, 1080], [1024, 768]];   // 화면 크기를 골라 나누어 돌릴 수 있어요
(async () => {
  const b = await launch();
  const all = [];
  const run = async (tag, code, opt) => {
    await b.eval(code); await sleep(opt && opt.wait || 700);
    const r = await b.eval(`return window.__audit(${JSON.stringify(tag)}, ${JSON.stringify(opt || {})});`);
    if (opt && opt.shot && shotDir) await b.shot(`${shotDir}/${opt.shot}.png`);
    all.push(r); if (r.issues.length) console.log(`✗ ${tag}\n   ` + r.issues.slice(0, 12).join('\n   '));
    return r;
  };
  for (const [w, h] of VIEWS) for (const teams of [2, 6]) {
    await b.size(w, h); await b.go(URL); await b.eval(AUDIT);
    const V = `${w}x${h} ${teams}모둠`;
    await b.eval(`__mojum.set('teams', ${teams}); __mojum.set('think', 30); __mojum.home();`);
    await run(`${V} 처음 화면`, '', { allowV: true });
    await run(`${V} 처음 화면 수준표`, `document.querySelector('details.ranges').open = true;`, { allowV: true });
    for (const g of ['keys', 'land', 'chain', 'tower', 'human', 'race', 'bomb', 'cards']) {
      await run(`${V} ${g} 규칙`, `__mojum.openGame('${g}');`, { allowV: w < 1300 });
      await run(`${V} ${g} 시작`, `__mojum.startGame('${g}');`);
    }
    // 징검다리 5개
    await run(`${V} chain 5돌`, `__mojum.openGame('chain'); __mojum.opt('chain','diff','3'); __mojum.startGame('chain'); document.querySelectorAll('#ch-show').forEach(b=>{for(let i=0;i<5;i++) b.click();});`);
    for (let i = 0; i < 6; i++) await run(`${V} chain 새 판 ${i}`, `document.querySelector('#ch-new').click(); for(let i=0;i<5;i++) document.querySelector('#ch-show').click();`, { wait: 250 });
    // 말판 30칸 + 6모둠 출발
    await run(`${V} race 30칸`, `__mojum.openGame('race'); __mojum.opt('race','len','30'); __mojum.startGame('race');`);
    // 말판 진행: 문제 맞히기 → 주사위 → 이동 (몇 차례), 배너가 떠 있을 때와 다 움직인 뒤
    const PLAY = `const sl = (ms) => new Promise((r) => setTimeout(r, ms));
      document.querySelector('#rc-go').click(); await sl(200);
      [...document.querySelectorAll('#qm .btn')].find((b) => /맞았어요/.test(b.textContent)).click(); await sl(100);
      [...document.querySelectorAll('#qm .btn')].find((b) => /계속하기/.test(b.textContent)).click(); await sl(200);
      document.querySelector('#rc-go').click(); await sl(1500);`;
    await run(`${V} race 주사위 배너`, PLAY, { wait: 100 });
    await run(`${V} race 이동 후`, `await new Promise((r) => setTimeout(r, 5200)); for (let k = 0; k < 2; k++) { if (document.querySelector('#rc-go').disabled) await new Promise((r) => setTimeout(r, 3000)); if (!document.querySelector('#rc-go').disabled && /문제/.test(document.querySelector('#rc-go').textContent)) { ${PLAY} await new Promise((r) => setTimeout(r, 5200)); } }`, { wait: 300 });
    // 인간 시계 어려움
    for (let i = 0; i < 4; i++) await run(`${V} human 어려움 ${i}`, `__mojum.openGame('human'); __mojum.opt('human','diff','3'); __mojum.startGame('human'); document.querySelector('[data-a=show]').click();`, { wait: 250 });
    // 카드 정답 공개
    for (let i = 0; i < 6; i++) await run(`${V} cards 정답 ${i}`, `__mojum.startGame('cards'); document.querySelector('[data-a=ans]').click();`, { wait: 250 });
    // 폭탄 미션(강제 폭발)
    // 땅따먹기: 문제 창(다 함께) → 맞힌 모둠 고르기 → 땅 고르기
    const LB = `const B = (re) => [...document.querySelectorAll('#qm .btn, #gbody .btn')].find((x) => re.test(x.textContent)).click();`;
    await run(`${V} land 문제`, LB + `__mojum.startGame('land'); B(/1번 문제/);`);
    await run(`${V} land 모둠 고르기`, LB + `B(/정답 공개/); B(/모두 맞혔/);`);
    await run(`${V} land 땅 고르기`, LB + `B(/에 별/); B(/2번 문제/); B(/정답 공개/); B(/모두 맞혔/); B(/에 별/);`);
    await run(`${V} land 땅 고른 뒤`, `for (let i = 0; i < ${teams}; i++) document.querySelector('#l-board .free').click();`);
    // 순위 팝업
    await run(`${V} 순위 팝업`, `__mojum.startGame('land'); document.querySelector('#l-end').click();`);
    await b.eval(`__mojum.Pop.hide();`);
    // 문제 창: 유형별 다수
    const qm = await b.eval(`
      const bad = {}; const kinds = {};
      for (const u of ['add','num4','mul','len','time','graph','rule']) for (const l of [1,2,3]) for (const f of [null, ['visual'], ['story'], ['choice']]) for (let i=0;i<14;i++) {
        const p = Gen.make(u,l,f); __mojum.QM.open(p, {team: 0, steal: true});
        await new Promise(r=>setTimeout(r,0));
        for (const st of ['ask','rev']) {
          if (st==='rev') [...document.querySelectorAll('#qm .btn')].find(b=>/정답 보기/.test(b.textContent)).click();
          const c = document.querySelector('.qm-card'); const res = __audit('qm');
          const over = c.scrollHeight > c.clientHeight + 2;
          if (over || res.issues.length) { const k = p.type + ' ' + st; bad[k] = (bad[k]||0)+1; if (!kinds[k]) kinds[k] = (over? '창 스크롤 '+c.scrollHeight+'>'+c.clientHeight+' ' : '') + res.issues.slice(0,3).join(' | ') + ' :: ' + c.querySelector('.qq').textContent.slice(0,40); }
        }
        __mojum.QM.hide();
      }
      return {bad, kinds};`);
    const ks = Object.keys(qm.bad);
    if (ks.length) console.log(`✗ ${V} 문제 창\n   ` + ks.map((k) => `${k} ×${qm.bad[k]}: ${qm.kinds[k]}`).join('\n   '));
    if (b.errors.length) console.log('JS 오류:', b.errors);
  }
  const mins = all.map((r) => r.minFont + ' @ ' + r.tag).filter((s) => parseFloat(s) < 14);
  console.log('\n14px 미만 글자:', mins.slice(0, 20).join('\n'));
  console.log(`\n점검 ${all.length}개 화면, 문제 있는 화면 ${all.filter((r) => r.issues.length).length}개`);
  b.close();
})().catch((e) => { console.error(e); process.exit(1); });
