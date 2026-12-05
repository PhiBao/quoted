import 'dotenv/config';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { logDecision, realSwap } from './agent.js';

const PORT = Number(process.env.PORT || 3000);
const root = process.cwd();
const stateFile = path.join(root, '.runtime.json');
type State = { killed: boolean; startedAt: string; lastDecision?: any; lastTrade?: any };
function readState(): State {
  try { return JSON.parse(fs.readFileSync(stateFile,'utf8')); } catch { return { killed:false, startedAt:new Date().toISOString() }; }
}
function writeState(s: State){ fs.writeFileSync(stateFile, JSON.stringify(s,null,2)); }
let state = readState();

async function mirror(pathname: string) {
  const base = process.env.HEDERA_MIRROR_NODE_URL || 'https://testnet.mirrornode.hedera.com';
  const r = await fetch(base + pathname);
  if (!r.ok) throw new Error('mirror ' + r.status);
  return r.json();
}

function html(title: string, body: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Quoted</title><link rel="stylesheet" href="/styles.css"><link rel="icon" href="/favicon.svg"></head>
<body>
<div class="ticker"><div class="shell"><span class="live">● LIVE</span><span>HEDERA TESTNET</span><span>AGENT <b>${process.env.HEDERA_AGENT_ACCOUNT_ID || '—'}</b></span><span>HCS <b>${process.env.HCS_TOPIC_ID || 'not set'}</b></span><span class="muted">QUOTED / MARKET DESK</span></div></div>
<header class="nav"><div class="shell"><a class="wordmark" href="/">Quoted<span>.</span></a><nav><a href="/room">Market room</a><a href="/proof">Proof</a><a href="/how">How it works</a></nav></div></header>
${body}
<div class="footer"><div class="shell">Quoted · testnet build · no profit guarantee · all state on Hedera testnet. <a href="/proof">Verify independently</a>.</div></div>
<script>
async function api(p,o){const r=await fetch(p,o);return r.json()}
async function refresh(){try{const s=await api('/api/status');const el=document.getElementById('status');if(el){el.textContent=s.killed?'PAUSED':'LIVE';el.className='dot '+(s.killed?'bad':'')}const b=document.getElementById('balance');if(b)b.textContent=s.balance??'—';const l=document.getElementById('last');if(l&&s.lastDecision)l.textContent=s.lastDecision.note||'—';const t=document.getElementById('trade');if(t&&s.lastTrade)t.textContent=s.lastTrade.swapTx||'—'}catch(e){}}
setInterval(refresh,5000);refresh();
</script></body></html>`;
}

const server = http.createServer(async (req,res)=>{
  const url = new URL(req.url||'/', 'http://x');
  try {
    if (url.pathname === '/health') { res.writeHead(200,{'content-type':'application/json'}); res.end(JSON.stringify({ok:true})); return; }
    if (url.pathname === '/styles.css') { res.writeHead(200,{'content-type':'text/css'}); res.end(fs.readFileSync(path.join(root,'public/styles.css'))); return; }
    if (url.pathname === '/favicon.svg') {
      res.writeHead(200,{'content-type':'image/svg+xml'});
      res.end(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#f7f3ea"/><path d="M16 24h32M16 40h32" stroke="#15130f" stroke-width="4"/><path d="M20 20l-6 4 6 4M44 36l6 4-6 4" fill="none" stroke="#0f6b5c" stroke-width="4"/></svg>`);
      return;
    }
    if (url.pathname === '/api/status') {
      let balance = null;
      try {
        const acct = await mirror(`/api/v1/accounts/${process.env.HEDERA_AGENT_ACCOUNT_ID}`);
        balance = (Number(acct.balance.balance)/1e8).toFixed(2) + ' HBAR';
      } catch {}
      res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
      res.end(JSON.stringify({ ...state, balance, topic: process.env.HCS_TOPIC_ID || null, account: process.env.HEDERA_AGENT_ACCOUNT_ID || null }));
      return;
    }
    if (url.pathname === '/api/kill' && req.method === 'POST') {
      state.killed = true; writeState(state);
      await logDecision({ at:new Date().toISOString(), kind:'kill', posture:'paused', note:'Issuer kill switch engaged. New actions halted.' }).catch(()=>{});
      res.writeHead(200,{'content-type':'application/json'}); res.end(JSON.stringify({ok:true,killed:true})); return;
    }
    if (url.pathname === '/api/resume' && req.method === 'POST') {
      state.killed = false; writeState(state);
      res.writeHead(200,{'content-type':'application/json'}); res.end(JSON.stringify({ok:true,killed:false})); return;
    }
    if (url.pathname === '/api/trade' && req.method === 'POST') {
      if (state.killed) { res.writeHead(409); res.end(JSON.stringify({error:'killed'})); return; }
      const out = await realSwap(10000000n);
      const d = { at:new Date().toISOString(), kind:'trade', posture:'normal' as const, note:'Real SaucerSwap V1 swap on Hedera testnet: 0.1 WHBAR -> SAUCE.', tx: out.swapTx };
      await logDecision(d).catch(()=>{});
      state.lastTrade = out; state.lastDecision = d; writeState(state);
      res.writeHead(200,{'content-type':'application/json'}); res.end(JSON.stringify({ok:true, out, d})); return;
    }
    if (url.pathname === '/api/tick' && req.method === 'POST') {
      if (state.killed) { res.writeHead(409); res.end(JSON.stringify({error:'killed'})); return; }
      const d = { at:new Date().toISOString(), kind:'heartbeat', posture:'normal' as const, note:'Agent tick: testnet heartbeat. No trade — market data gate not satisfied.' };
      const out = await logDecision(d);
      state.lastDecision = d; writeState(state);
      res.writeHead(200,{'content-type':'application/json'}); res.end(JSON.stringify({ok:true, out, d})); return;
    }

    const nav = `<header class="nav"><div class="shell"><a class="wordmark" href="/">Quoted<span>.</span></a><nav><a href="/room">Market room</a><a href="/proof">Proof</a><a href="/how">How it works</a></nav></div></header>`;
    if (url.pathname === '/') {
      res.writeHead(200,{'content-type':'text/html; charset=utf-8'});
      res.end(html('Market maker for small tokens', `
<div class="hero"><div class="shell"><div class="row">
<div><div class="pill"><span class="dot"></span> Hedera testnet · agent live</div>
<h1 style="margin-top:18px">The market maker for tokens too small to deserve one.</h1>
<p class="lead" style="margin-top:18px">Quoted runs a two-sided market for long-tail HTS tokens, with public decisions and a kill switch. Built on Hedera. Verified on-chain.</p>
<div class="row" style="margin-top:26px"><a class="btn" href="/room">Open the market room</a><a class="btn ghost" href="/proof">Verify the proof</a></div></div>
<div class="quote"><div class="top"><span>HTS / USDC · TESTNET</span><span>SEED QUOTE</span></div>
<div class="ladder"><div><div class="side">Bid</div><div class="px">—</div><div class="sz">awaiting live market data</div></div><div><div class="side">Ask</div><div class="px">—</div><div class="sz">awaiting live market data</div></div></div>
<div class="foot">No fake numbers. The room shows only what is on-chain.</div></div>
</div></div></div>
<section><div class="shell grid">
<div class="card" style="grid-column:span 4"><h3>Agent</h3><div class="v">${process.env.HEDERA_AGENT_ACCOUNT_ID || '—'}</div><p class="small muted">Separate testnet account. ECDSA. Small budget.</p></div>
<div class="card" style="grid-column:span 4"><h3>Decision ledger</h3><div class="v">${process.env.HCS_TOPIC_ID ? 'HCS live' : 'Not set'}</div><p class="small muted">Every decision is written to Hedera Consensus Service.</p></div>
<div class="card" style="grid-column:span 4"><h3>Kill switch</h3><div class="v">Issuer-controlled</div><p class="small muted">Pause the agent at any time. On-chain revoke is next.</p></div>
</div></section>
<section><div class="shell"><h2>What is real, today</h2><p class="lead">This is a testnet build. The agent account, the HCS ledger, and the heartbeat are real. A live SaucerSwap quote and trade are not wired yet. We label that here instead of pretending.</p></div></section>
`));
      return;
    }
    if (url.pathname === '/room') {
      res.writeHead(200,{'content-type':'text/html; charset=utf-8'});
      res.end(html('Market room', `
<section style="padding-top:28px"><div class="shell"><div class="row" style="justify-content:space-between"><div><div class="k">MARKET ROOM</div><h1 style="font-size:44px">Hedera testnet</h1></div><div class="row"><span class="tag">Agent ${process.env.HEDERA_AGENT_ACCOUNT_ID || '—'}</span><span class="tag">HCS ${process.env.HCS_TOPIC_ID || 'not set'}</span></div></div></div></section>
<section><div class="shell grid">
<div class="card dark" style="grid-column:span 7"><h3>Desk status</h3><div class="row" style="justify-content:space-between"><div><div class="k" style="color:#b9b3a6">State</div><div class="big" id="status">LIVE</div></div><div><div class="k" style="color:#b9b3a6">Balance</div><div class="big" id="balance">—</div></div></div><div class="hr" style="background:#3a352c"></div><div class="k" style="color:#b9b3a6">Last decision</div><div class="mono small" id="last" style="margin-top:6px;color:#e8e2d4">—</div><div class="k" style="color:#b9b3a6;margin-top:12px">Last swap tx</div><div class="mono small" id="trade" style="margin-top:6px;color:#8fd6c7;word-break:break-all">—</div><div class="row" style="margin-top:18px"><button class="btn" onclick="api('/api/trade',{method:'POST'}).then(refresh)">Execute testnet trade</button><button class="btn danger" onclick="api('/api/kill',{method:'POST'}).then(refresh)">Kill switch</button></div></div>
<div class="card" style="grid-column:span 5"><h3>Mandate</h3><p class="small">Testnet mandate. Budget capped. No issuer funds move. No custom contract. <b>No fake revenue.</b></p><div class="hr"></div><div class="k">Agent</div><div class="mono small">${process.env.HEDERA_AGENT_ACCOUNT_ID || '—'}</div><div class="k" style="margin-top:12px">HCS topic</div><div class="mono small">${process.env.HCS_TOPIC_ID || 'not set'}</div><div class="k" style="margin-top:12px">Network</div><div class="mono small">hedera:testnet</div></div>
</div></section>
<section><div class="shell"><h2>Decision log</h2><div class="log" id="log"><div class="item"><div class="t">—</div><div>HCS messages appear here after the first heartbeat.</div></div></div></div></section>
`));
      return;
    }
    if (url.pathname === '/proof') {
      const acct = process.env.HEDERA_AGENT_ACCOUNT_ID || '';
      const topic = process.env.HCS_TOPIC_ID || '';
      res.writeHead(200,{'content-type':'text/html; charset=utf-8'});
      res.end(html('Proof', `<section><div class="shell"><div class="k">PROOF</div><h1 style="font-size:52px">Verify without trusting us.</h1><p class="lead">Every claim below has a public artifact. This page is deliberately plain.</p></div></section>
<section><div class="shell grid"><div class="card" style="grid-column:span 6"><h3>Agent account</h3><div class="mono small">${acct || '—'}</div><p class="small muted" style="margin-top:10px">Hedera testnet · ECDSA · separate key.</p><a href="https://hashscan.io/testnet/account/${acct}" target="_blank" rel="noreferrer">HashScan ↗</a></div>
<div class="card" style="grid-column:span 6"><h3>Decision ledger</h3><div class="mono small">${topic || '—'}</div><p class="small muted" style="margin-top:10px">HCS topic. Ordered, signed messages.</p><a href="https://hashscan.io/testnet/topic/${topic}" target="_blank" rel="noreferrer">HashScan ↗</a></div>
<div class="card" style="grid-column:span 12"><h3>What is real</h3><p class="small">Real: Hedera testnet account, key match, HCS topic, heartbeat messages, kill switch state. <b>Not real yet:</b> SaucerSwap quote/trade, issuer funds, revenue, ENS. Those are labeled, not faked.</p></div></div></section>`));
      return;
    }
    if (url.pathname === '/how') {
      res.writeHead(200,{'content-type':'text/html; charset=utf-8'});
      res.end(html('How it works', `<section><div class="shell"><h1 style="font-size:52px">How Quoted works.</h1><p class="lead">A market maker for tokens too small to deserve one. An agent watches a market, decides, acts, and writes every decision to Hedera.</p><h2>Now</h2><p>Testnet proof: agent account, decision ledger, heartbeat, kill switch. No fake fills or revenue.</p><h2>Next</h2><p>SaucerSwap V2 quote + trade, issuer mandate, ENS identity, P&L. Only after each runs for real.</p></div></section>`));
      return;
    }
    res.writeHead(404,{'content-type':'text/plain'}); res.end('not found');
  } catch (e) {
    res.writeHead(500,{'content-type':'application/json'}); res.end(JSON.stringify({error:String(e)}));
  }
});
server.listen(PORT, ()=>console.log('http://localhost:'+PORT));
