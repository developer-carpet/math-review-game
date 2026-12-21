// 주사위 말판 레이스 규칙 검사: node test_race.js <게임판 html>
// 시계를 30배 빠르게 돌려 끝까지 해 보며, 주사위 → 이동 → 멈춘 칸의 문제 차례와 말 자리, 함정, 방패, 차례, 끝나는 때, 순위를 따로 계산해 맞춰 봐요.
const { launch, sleep } = require('./cdp.js'); const url = require('url').pathToFileURL(process.argv[2]).href;
(async () => {
  const c = await launch(); await c.size(1280, 720); await c.go(url); await sleep(1000); await c.eval('localStorage.clear()'); await c.go(url); await sleep(1500);
  const r = await c.eval(`const K = 30, st = window.setTimeout.bind(window); window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) / K, ...a); const sl = (ms) => new Promise((r) => st(r, ms)), Q = (s) => document.querySelector(s);
    const out = [], no = (m, x) => { if (out.length < 25) out.push(m + ' ' + JSON.stringify(x)); }, P = () => __mojum.peek(), B = (re) => { const b = [...document.querySelectorAll('#qm .btn')].find((x) => re.test(x.textContent)); if (!b) { no('단추 없음 ' + re, 0); return; } b.click(); };
    const until = async (f, m) => { for (let i = 0; i < 1500; i++) { if (f()) return true; await sl(4); } no('멈춤: ' + m, P()); return false; }; const seen = {}, hit = (k) => { seen[k] = (seen[k] || 0) + 1; };
    let games = 0, rolls = 0, probs = 0, back = 0; const ends = {};
    for (const mode of ['all', 'turn']) for (const nT of [2, 4, 6]) for (const rounds of [5, 7, 9]) { if (mode === 'turn' && rounds === 9) continue; games++;
      __mojum.set('teams', nT); __mojum.openGame('race'); __mojum.opt('race', 'mode', mode); __mojum.opt('race', 'rounds', String(rounds)); __mojum.opt('race', 'diff', String(1 + games % 3)); __mojum.opt('race', 'special', games % 5 === 4 ? '0' : '1'); __mojum.startGame('race'); await sl(30);
      const s0 = P(), last = s0.L - 1, sq = s0.sq; let pos = Array(nT).fill(0), sh = Array(nT).fill(false), won = Array(nT).fill(0), done = false; if (games % 5 === 4 && sq.some((x) => !['q', 'start', 'goal'].includes(x.kind) || x.hole)) no('특별 칸 빼기', 0);
      const ask = async (t) => { probs++; if (!(await until(() => P().stage === 'ask', '문제 차례'))) return false; if (!Q('#qm').hidden) no('문제가 먼저 나옴', 0); Q('#rc-go').click(); if (!(await until(() => !Q('#qm').hidden, '문제 창'))) return false; const s = P(), cell = sq[s.probAt], tag = Q('#qm .utag').textContent.trim();
        if (mode === 'all' ? !pos.some((p, i) => p === s.probAt && (p < last || pos.every((x) => x >= last))) : s.probAt !== pos[t]) no('멈춘 칸', [s.probAt, pos]); if (cell.unit && tag !== Gen.UNITS[cell.unit].name) no('칸과 다른 단원', [tag, cell.unit]); return true; };
      const after = (w, k) => { w.forEach((t) => { won[t] = P().round + 1; pos[t] = Math.min(last, pos[t] + k); }); };
      for (let r = 0; r < rounds && !done; r++) { const ord = Array.from({ length: nT }, (_, i) => (r + i) % nT);
        for (const t of ord) { let more = true; while (more) { more = false; if (!(await until(() => P().stage === 'roll', '주사위 차례'))) { done = true; break; } let s = P(); if (s.turn !== t || s.round !== r) no('차례', [s.turn, t, s.round, r]); if (!Q('#qm').hidden) no('주사위 앞에 문제', 0);
              Q('#rc-go').click(); rolls++; Q('#rc-go').click(); await until(() => Q('#rc-num').textContent, '주사위'); const d = +Q('#rc-num').textContent; let p = Math.min(last, pos[t] + d), cell = sq[p]; await until(() => P().stage !== 'move', '이동'); s = P(); const got = s.pos[t], bad = ['snake', 'slip'].includes(cell.kind) || cell.hole;
              if (p >= last) { hit('도착'); if (got !== last) no('도착 자리', got); }
              else if (bad) { if (sh[t]) { hit('방패로 막음'); if (got !== p || s.shield[t]) no('방패', [got, p]); sh[t] = false; } else { hit(cell.hole ? '숨은 함정' : cell.kind); back++; if (got !== cell.to || got >= p) no('함정', [p, got, cell]); if (cell.hole && !/함정/.test(Q('#sq' + p).textContent)) no('함정이 드러나지 않음', p); } }
              else if (cell.kind === 'ladder') { hit('ladder'); if (got !== cell.to) no('사다리', [p, got]); }
              else if (cell.kind === 'box') { if (got > p) { hit('로켓'); if (got - p > 4 && got !== last) no('로켓', [p, got]); } else if (got < p) { hit('먹구름'); back++; if (p - got > 3) no('먹구름', [p, got]); } else if (s.stage === 'roll' && s.turn === t && s.round === r) { hit('한 번 더'); more = true; } else { hit('방패 얻음'); if (!s.shield[t]) no('방패 얻기', 0); sh[t] = true; } }
              else if (got !== p) no('보통 칸', [pos[t], d, got]);
              pos[t] = got; if (s.pos.join() !== pos.join()) no('다른 말이 움직임', [s.pos, pos]); }
          if (done) break;
          if (mode === 'turn') { if (!(await ask(t))) { done = true; break; } const right = Math.random() < 0.7, gold = !!Q('.gtag'); let x2 = gold; if (!gold && Math.random() < 0.3) { const b = Q('[data-cc=dbl]'); if (b && !b.disabled) { b.click(); x2 = true; } } B(right ? /맞았어요/ : /틀렸어요/); B(/계속하기/); after(right ? [t] : [], x2 ? 4 : 2); await until(() => ['roll', 'over'].includes(P().stage) , '문제 뒤'); if (P().pos.join() !== pos.join()) no('맞힌 뒤 자리', [P().pos, pos, x2]); } }
        if (done) break;
        if (mode === 'all') { if (!(await ask())) break; if (Math.random() < 0.3) { B(/^닫기/); await until(() => P().stage === 'ask', '닫은 뒤'); Q('#rc-go').click(); if (Q('#qm').hidden) no('다시 보기', 0); } B(/정답 공개/); const w = [...Array(nT).keys()].filter(() => Math.random() < 0.65); w.forEach((t) => document.querySelectorAll('#qm .pickt')[t].click()); B(w.length ? /2칸 더/ : /맞힌 모둠이 없어요/); after(w, 2); await until(() => ['roll', 'over'].includes(P().stage), '문제 뒤'); if (P().pos.join() !== pos.join()) no('맞힌 뒤 자리', [P().pos, pos, w]); }
        const fin = pos.some((p) => p >= last) || r + 1 === rounds; if (P().over !== fin) no('끝나는 때', [P().over, fin, r]); if (fin) { done = true; ends[mode + rounds] = (ends[mode + rounds] || []).concat(r + 1); } }
      await until(() => !Q('#pop').hidden, '순위 창'); const arr = pos.map((p, i) => [p, i]).filter(([p]) => p >= last).map((x) => x[1]), R = P().round + 1; let win = arr.filter((t) => won[t] === R); if (!win.length) win = arr; if (!win.length) win = pos.map((p, i) => i).filter((i) => pos[i] === Math.max(...pos));
      const ttl = Q('#pop').textContent; if (!ttl.includes(win.length === 1 ? win[0] + 1 + '모둠 우승' : win.length + '모둠 함께 우승')) no('우승', [ttl.slice(0, 40), win, pos, won, R]); __mojum.Pop.hide(); }
    return { games, rolls, probs, back, seen, ends, out };`);
  r.out.forEach((x) => console.log('  ✗', x)); console.log(`${r.games}게임, 주사위 ${r.rolls}번, 문제 ${r.probs}개, 뒤로 가기 ${r.back}번`, JSON.stringify(r.seen), '끝난 차례', JSON.stringify(r.ends));
  const bad = r.out.length + (c.errors.length ? 1 : 0); if (c.errors.length) console.log(c.errors); console.log(`checked ${r.rolls + r.probs + r.games}, failures: ${bad}`); c.close(); process.exit(bad ? 1 : 0);
})();
