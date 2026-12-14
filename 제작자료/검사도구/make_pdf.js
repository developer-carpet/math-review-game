// 안내서 PDF 만들기: node make_pdf.js <안내서 html> <pdf 경로>
// 크롬 인쇄와 같아요: A4, 배경 그래픽 켬, 페이지 크기는 안내서의 @page 설정을 따라요.
const { launch, sleep } = require('./cdp.js');
const [src, dst] = process.argv.slice(2);
(async () => {
  const c = await launch(); await c.size(1240, 1754);
  await c.go(require('url').pathToFileURL(src).href); await sleep(1500);
  await c.eval('await document.fonts.ready; await Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })));');
  await sleep(500);
  await c.pdf(dst, { printBackground: true, preferCSSPageSize: true, paperWidth: 8.27, paperHeight: 11.69 });
  const imgs = await c.eval('return [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src)');
  console.log('PDF:', dst, imgs.length ? '깨진 그림: ' + imgs.join(', ') : '그림 모두 불러옴', 'JS 오류:', JSON.stringify(c.errors));
  c.close(); process.exit(0);
})();
