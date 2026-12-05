// EXHIBIT SERVER (WS15.6, companion phone). Node built-ins only.
//   npm run exhibit            (PORT=8080 by default)
// Serves the game at / (dist/PSO_Future_Forecourt_V2.html, with window.__EXHIBIT__ injected)
// and a mobile PSO-app mock at /m. Orders from real phones are relayed to the game over a
// minimal WebSocket server (RFC 6455, text frames only) at /ws; status updates flow back.
import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 8080);
const GAME = resolve(ROOT, 'dist/PSO_Future_Forecourt_V2.html');
const lanIP = () => { for (const list of Object.values(networkInterfaces())) for (const i of list || []) if (i.family === 'IPv4' && !i.internal) return i.address; return '127.0.0.1'; };
const LAN = `http://${lanIP()}:${PORT}/m`;

const MENU = [
  ['karak', 'VIBE Karak Chai', 180], ['doodhpati', 'Doodh Patti', 160], ['cappuccino', 'VIBE Cappuccino', 420], ['icedcoffee', 'VIBE Iced Coffee', 450],
  ['samosa', 'Aloo Samosa (2)', 120], ['parathaRoll', 'Chicken Paratha Roll', 390], ['bunKabab', 'Hyderabadi Bun Kabab', 260], ['wrapBox', 'Grab & Go Wrap Box', 520], ['water', 'Mineral Water 500 ml', 70],
];
const mobilePage = () => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PSO app — concept</title>
<style>body{margin:0;font:15px/1.4 system-ui,Segoe UI,Arial,sans-serif;background:#08121f;color:#eef3f8}header{background:#12509E;padding:14px 16px;font-weight:800;font-size:18px;border-bottom:4px solid #00A65A}
main{padding:12px 14px}.it{display:flex;justify-content:space-between;align-items:center;background:#ffffff12;border-radius:12px;padding:10px 12px;margin:8px 0}.it b{color:#FFD520}
button{border:0;border-radius:10px;padding:8px 12px;font-weight:700;background:#00A65A;color:#fff;font-size:15px}input{width:100%;box-sizing:border-box;padding:9px;border-radius:9px;border:1px solid #fff3;background:#0b1220;color:#fff;font-size:15px}
#st{margin-top:12px;padding:12px;border-radius:12px;background:#ffffff12;display:none}.d{font-size:11px;color:#9fb0c4;text-align:center;margin:18px 0}</style></head><body>
<header>PSO · Fuel &amp; Food</header><main><p>Order from your phone — a runner in the simulation brings it to a car window, live.</p>
<input id="nm" placeholder="Your first name (optional)" maxlength="16"><div id="menu"></div>
<div class="it"><span id="tot">Cart empty</span><button id="go">Order · Raast QR</button></div><div id="st"></div>
<p class="d">Concept mock-up for a student project — not the live PSO app. Indicative PKR prices · SIMULATED payment.</p></main>
<script>
const M=${JSON.stringify(MENU)};const cart={};const $=(i)=>document.getElementById(i);
function draw(){ $('menu').innerHTML=M.map(([id,n,p])=>'<div class="it"><span>'+n+'<br><b>PKR '+p+'</b></span><span><button onclick="add(\\''+id+'\\',-1)">−</button> '+(cart[id]||0)+' <button onclick="add(\\''+id+'\\',1)">+</button></span></div>').join('');
 const t=M.reduce((s,[id,,p])=>s+(cart[id]||0)*p,0); $('tot').textContent=t?'Total PKR '+t:'Cart empty'; }
function add(id,d){ cart[id]=Math.max(0,Math.min(5,(cart[id]||0)+d)); draw(); }
const ws=new WebSocket('ws://'+location.host+'/ws'); const ref=Math.floor(Math.random()*1e6);
ws.onopen=()=>ws.send(JSON.stringify({type:'hello',role:'phone'}));
ws.onmessage=(e)=>{const m=JSON.parse(e.data); if(m.type==='status'&&m.ref===ref){ $('st').style.display='block'; $('st').innerHTML='<b>Order #'+m.no+'</b><br>Status: '+m.status.replace(/-/g,' ')+(m.status==='delivered'?' — Shukriya!':'<br>ETA '+Math.ceil(m.eta/60)+' min'); }
 if(m.type==='nogame'){ $('st').style.display='block'; $('st').textContent='The game is not connected yet — ask the presenter to open it from this server.'; }};
$('go').onclick=()=>{ const items=Object.entries(cart).filter(([,q])=>q>0).map(([id,qty])=>({id,qty})); if(!items.length) return; ws.send(JSON.stringify({type:'order',ref,name:$('nm').value,items,payment:'Raast QR'})); for(const k in cart) cart[k]=0; draw(); };
draw();
</script></body></html>`;

/* ---------- minimal WebSocket (RFC 6455) ---------- */
const clients = new Set();
function wsSend(sock, text) {
  if (sock.destroyed) return;
  const p = Buffer.from(text); let h;
  if (p.length < 126) h = Buffer.from([0x81, p.length]);
  else if (p.length < 65536) { h = Buffer.alloc(4); h[0] = 0x81; h[1] = 126; h.writeUInt16BE(p.length, 2); }
  else { h = Buffer.alloc(10); h[0] = 0x81; h[1] = 127; h.writeBigUInt64BE(BigInt(p.length), 2); }
  sock.write(Buffer.concat([h, p]));
}
function onUpgrade(req, sock) {
  if (!req.url.startsWith('/ws') || (req.headers.upgrade || '').toLowerCase() !== 'websocket') { sock.destroy(); return; }
  const accept = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  const c = { sock, role: 'phone', buf: Buffer.alloc(0) }; clients.add(c);
  sock.on('data', (d) => {
    c.buf = Buffer.concat([c.buf, d]);
    while (c.buf.length >= 2) {
      const op = c.buf[0] & 0x0f, masked = c.buf[1] & 0x80; let len = c.buf[1] & 0x7f, off = 2;
      if (len === 126) { if (c.buf.length < 4) return; len = c.buf.readUInt16BE(2); off = 4; } else if (len === 127) { if (c.buf.length < 10) return; len = Number(c.buf.readBigUInt64BE(2)); off = 10; }
      if (len > 65536) { sock.destroy(); return; }
      const need = off + (masked ? 4 : 0) + len; if (c.buf.length < need) return;
      const mask = masked ? c.buf.subarray(off, off + 4) : null; const data = Buffer.from(c.buf.subarray(off + (masked ? 4 : 0), need));
      if (mask) for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
      c.buf = c.buf.subarray(need);
      if (op === 0x8) { sock.end(); return; }
      if (op === 0x9) { sock.write(Buffer.concat([Buffer.from([0x8a, data.length]), data])); continue; }
      if (op === 0x1) onMessage(c, data.toString('utf8'));
    }
  });
  const bye = () => clients.delete(c); sock.on('close', bye); sock.on('error', bye);
}
function onMessage(c, text) {
  let m; try { m = JSON.parse(text); } catch { return; }
  if (m.type === 'hello') { c.role = m.role === 'game' ? 'game' : 'phone'; console.log(`${c.role} connected`); return; }
  const games = [...clients].filter((x) => x.role === 'game'), phones = [...clients].filter((x) => x.role === 'phone');
  if (m.type === 'order' && c.role === 'phone') { if (!games.length) { wsSend(c.sock, JSON.stringify({ type: 'nogame' })); return; } for (const g of games) wsSend(g.sock, JSON.stringify(m)); console.log(`order ${m.ref} → game`); }
  if (m.type === 'status' && c.role === 'game') for (const p of phones) wsSend(p.sock, JSON.stringify(m));
}

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/' || url === '/index.html') {
    if (!existsSync(GAME)) { res.writeHead(500, { 'content-type': 'text/plain' }); res.end('Build first: npm run build'); return; }
    const inject = `<script>window.__EXHIBIT__=${JSON.stringify({ ws: '/ws', lan: LAN })};</script>`;
    const html = readFileSync(GAME, 'utf8').replace('<head>', '<head>' + inject);
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(html); return;
  }
  if (url === '/m') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(mobilePage()); return; }
  res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found');
});
server.on('upgrade', onUpgrade);
server.listen(PORT, '0.0.0.0', () => {
  console.log(`PSO exhibit server\n  game:   http://localhost:${PORT}/\n  phones: ${LAN}  (QR shown in the game's screen wall and phone Settings)`);
});
