// Phone overlay styles (injected once by installPhone; the digital workstream owns them).
export const PHONE_CSS = `
#pso-phone{position:fixed;right:14px;bottom:14px;width:318px;height:650px;transform-origin:100% 100%;z-index:15;pointer-events:auto;transition:transform .35s ease,opacity .35s ease}
#pso-phone.off{opacity:0;transform:translateY(40px) scale(var(--ps,1));pointer-events:none}
#pso-phone .frame{position:absolute;inset:0;border-radius:44px;background:linear-gradient(145deg,#2b2f36,#0d0f12);box-shadow:0 18px 50px rgba(0,0,0,.6),inset 0 0 0 2px #3c414a,inset 0 0 0 5px #111;padding:11px}
#pso-phone .frame:before{content:"";position:absolute;right:-3px;top:130px;width:3px;height:64px;border-radius:2px;background:#2b2f36}
#pso-phone .scr{position:relative;width:100%;height:100%;border-radius:34px;overflow:hidden;background:#0a0f18;color:#eef3f8;font:13px/1.35 "Inter","Segoe UI",Arial,sans-serif;display:flex;flex-direction:column}
#pso-phone.large .scr{font-size:15px}
#pso-phone.hc .scr{background:#000!important;color:#fff}
#pso-phone.hc .card,#pso-phone.hc .tile,#pso-phone.hc button.b{background:#000!important;border:2px solid #fff!important;color:#fff!important}
#pso-phone .sb{display:flex;justify-content:space-between;align-items:center;padding:9px 22px 4px;font-size:12px;font-weight:700;flex:0 0 auto;position:relative;z-index:3}
#pso-phone .notch{position:absolute;left:50%;top:7px;transform:translateX(-50%);width:92px;height:24px;border-radius:14px;background:#000;z-index:4}
#pso-phone .body{flex:1 1 auto;overflow-y:auto;overflow-x:hidden;position:relative;scrollbar-width:thin}
#pso-phone .hb{flex:0 0 auto;height:22px;display:flex;align-items:center;justify-content:center;cursor:pointer}
#pso-phone .hb i{display:block;width:110px;height:5px;border-radius:3px;background:rgba(255,255,255,.55)}
#pso-phone .disc{font-size:9.5px;color:#8fa2b8;text-align:center;padding:6px 10px 2px;line-height:1.25}
#pso-phone .ah{display:flex;align-items:center;gap:8px;padding:8px 12px;position:sticky;top:0;z-index:2;background:inherit}
#pso-phone .ah h3{margin:0;font-size:15px;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#pso-phone .ah button{background:rgba(255,255,255,.1);border:0;color:#fff;border-radius:10px;padding:5px 9px;font-weight:700}
#pso-phone .pad{padding:4px 12px 10px}
#pso-phone .card{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);border-radius:14px;padding:10px;margin:8px 0}
#pso-phone .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
#pso-phone .grid4{display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px;padding:14px 10px}
#pso-phone .icon{display:flex;flex-direction:column;align-items:center;gap:4px;background:none;border:0;color:#fff;font-size:10.5px;padding:0}
#pso-phone .icon b{width:52px;height:52px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:24px;box-shadow:0 3px 8px rgba(0,0,0,.35)}
#pso-phone .tile{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:8px 4px;color:#fff;font-size:11px;font-weight:600;display:flex;flex-direction:column;align-items:center;gap:3px;text-align:center}
#pso-phone .tile em{font-style:normal;font-size:20px}
#pso-phone button.b{border:0;border-radius:11px;padding:8px 12px;font-weight:700;background:#00A65A;color:#fff;margin:3px 0}
#pso-phone button.b.alt{background:rgba(255,255,255,.12)}
#pso-phone button.b.y{background:#FFD520;color:#111}
#pso-phone button.b.on{outline:2px solid #FFD520}
#pso-phone button.b.w{width:100%}
#pso-phone .row{display:flex;gap:8px;align-items:center;justify-content:space-between}
#pso-phone .mute{color:#9fb0c4;font-size:11px}
#pso-phone .big{font-size:26px;font-weight:900}
#pso-phone .chips{display:flex;flex-wrap:wrap;gap:6px}
#pso-phone .chips button{border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#fff;border-radius:16px;padding:4px 9px;font-size:11.5px}
#pso-phone .chips button.on{background:#FFD520;color:#111;border-color:#FFD520}
#pso-phone .item{display:flex;align-items:center;gap:8px;padding:6px;border-radius:12px;background:rgba(255,255,255,.06);margin:6px 0;border:0;color:#fff;width:100%;text-align:left}
#pso-phone .item img{width:44px;height:44px;flex:0 0 auto}
#pso-phone .item .p{margin-left:auto;color:#FFD520;font-weight:700;white-space:nowrap}
#pso-phone .steps div{padding:5px 8px;margin:3px 0;border-left:3px solid rgba(255,255,255,.2);color:#9fb0c4}
#pso-phone .steps div.d{border-color:#22E06B;color:#fff}
#pso-phone .steps div.n{background:rgba(34,224,107,.12)}
#pso-phone .notif{background:rgba(255,255,255,.12);backdrop-filter:blur(8px);border-radius:14px;padding:8px 10px;margin:6px 10px;font-size:12px}
#pso-phone .notif b{display:block;font-size:11px;color:#cfe1f4}
#pso-phone .banner{position:absolute;left:8px;right:8px;top:34px;z-index:6;border-radius:14px;padding:9px 11px;background:rgba(18,24,36,.96);border:1px solid rgba(255,255,255,.15);font-size:12px;box-shadow:0 6px 20px #0008;transition:opacity .4s}
#pso-phone .safety{position:absolute;inset:0;z-index:8;background:rgba(10,14,22,.93);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;gap:10px}
#pso-phone .safety em{font-style:normal;font-size:42px}
#pso-phone table{width:100%;border-collapse:collapse;font-size:10.5px}
#pso-phone td,#pso-phone th{padding:3px 4px;border-bottom:1px solid rgba(255,255,255,.08);text-align:left}
#pso-phone .tabs{display:flex;border-top:1px solid rgba(255,255,255,.1);flex:0 0 auto}
#pso-phone .tabs button{flex:1;background:none;border:0;color:#9fb0c4;font-size:10px;padding:6px 0 4px;display:flex;flex-direction:column;align-items:center;gap:1px}
#pso-phone .tabs button em{font-style:normal;font-size:16px}
#pso-phone .tabs button.on{color:#22E06B}
#pso-phone .lock{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;padding-top:46px;background:radial-gradient(ellipse at 50% 0%,#12509E,#06101e 70%)}
#pso-phone .lock .t{font-size:64px;font-weight:300;letter-spacing:-2px;line-height:1}
#pso-phone input,#pso-phone select,#pso-phone textarea{background:#0b1220;border:1px solid rgba(255,255,255,.2);color:#fff;border-radius:8px;padding:5px 7px;font:inherit;width:100%}
#pso-phone .hint{position:absolute;left:0;right:0;bottom:-20px;text-align:center;font-size:10.5px;color:#cfe1f4;text-shadow:0 1px 3px #000}
#pso-phone canvas.mm{width:100%;border-radius:12px;background:#0d1a12;display:block}
#pso-phone .ur{font-family:"Noto Nastaliq Urdu","Noto Naskh Arabic",serif;direction:rtl}
`;
