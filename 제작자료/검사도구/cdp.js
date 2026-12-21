// 헤드리스 Chrome을 CDP로 조작하는 작은 도구
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = +(process.env.CDP_PORT || 9333);   // 동시에 돌릴 때는 CDP_PORT를 다르게
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch() {
  const dir = path.join(require('os').tmpdir(), 'mojum-chrome-profile-' + PORT);
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${PORT}/json/version`); break; } catch (e) { await sleep(250); } }
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  const pg = list.find((t) => t.type === 'page');
  const ws = new WebSocket(pg.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const pend = new Map(); const listeners = [];
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { const { res, rej } = pend.get(m.id); pend.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } else listeners.forEach((f) => f(m)); });
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const errors = [];
  listeners.push((m) => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
  await send('Page.enable'); await send('Runtime.enable');
  const api = {
    send, errors,
    async size(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); },
    async go(url) { await send('Page.navigate', { url }); await sleep(900); },
    async eval(expr) { const r = await send('Runtime.evaluate', { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
    async shot(file, opts = {}) { const r = await send('Page.captureScreenshot', Object.assign({ format: 'png' }, opts)); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); },
    async pdf(file, opts = {}) { const r = await send('Page.printToPDF', Object.assign({ printBackground: true, preferCSSPageSize: true }, opts)); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); },
    close() { try { ws.close(); } catch (e) {} proc.kill(); },
  };
  return api;
}
module.exports = { launch, sleep };
