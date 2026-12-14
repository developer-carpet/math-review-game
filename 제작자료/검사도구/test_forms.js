// 단원 × 난이도 × 문제 형태(31가지 조합) 검사: node test_forms.js <html 경로>
// 확인: 문제가 나오는지, 난이도·형태 표시가 맞는지, 고른 형태가 아니면 '가까운 형태' 표시가 있는지, 빈 글자·undefined·NaN이 없는지
const fs = require('fs');
const html = fs.readFileSync(process.argv[2], 'utf8');
const Gen = new Function(html.match(/<script id="gen">([\s\S]*?)<\/script>/)[1] + '; return Gen;')();
const F = Object.keys(Gen.FORMS), U = Object.keys(Gen.UNITS);
let fails = 0, count = 0, alt = 0;
const bad = (m, p) => { fails++; if (fails < 30) console.log('FAIL', m, p ? String(p.q).slice(0, 80) : ''); };
const altTable = {};
for (const u of U) for (const lv of [1, 2, 3]) for (let mask = 1; mask < 1 << F.length; mask++) {
  const sel = F.filter((_, i) => mask & (1 << i));
  for (let i = 0; i < 25; i++) {
    const t0 = Date.now(); const p = Gen.make(u, lv, sel); count++;
    if (Date.now() - t0 > 200) bad(`slow ${u} ${lv} ${sel}`);
    if (!p || !p.q || !p.a) { bad(`empty ${u} ${lv} ${sel}`, p); continue; }
    if (/undefined|NaN|\[object|null/.test(p.q + p.a + p.ex + p.visual + p.sub)) bad('bad text', p);
    if (p.unit !== u || p.level !== lv || !Gen.FORMS[p.form]) bad('tags', p);
    if (!sel.includes(p.form)) { if (p.formAlt !== p.form) bad(`form ${p.form} not in ${sel} and no note`, p); else alt++; }
    else if (p.formAlt) bad('alt note but form was chosen', p);
    if (sel.length === 1 && p.formAlt) altTable[`${u} ${lv} ${sel[0]} → ${p.formAlt}`] = 1;
  }
}
console.log('가까운 형태로 바뀌는 경우(형태 하나만 골랐을 때):\n  ' + Object.keys(altTable).sort().join('\n  '));
console.log(`checked ${count} items (${U.length} units × 3 levels × 31 form sets), replaced by near form: ${alt}, failures: ${fails}`);
process.exit(fails ? 1 : 0);
