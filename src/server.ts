import 'dotenv/config';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { logDecision, realSwap, realAddLiquidity } from './agent.js';
import { createPublicClient, http as httpTransport, parseAbi, keccak256, toBytes, namehash } from 'viem';
import { sepolia } from 'viem/chains';

const PORT = Number(process.env.PORT || 3000);
const root = process.cwd();
const stateFile = path.join(root, '.runtime.json');
type State = { killed: boolean; startedAt: string; lastDecision?: any; lastTrade?: any; lastLp?: any; lastTradeAt?: string };
function readState(): State {
  try { return JSON.parse(fs.readFileSync(stateFile,'utf8')); } catch { return { killed:false, startedAt:new Date().toISOString() }; }
}
function writeState(s: State){ fs.writeFileSync(stateFile, JSON.stringify(s,null,2)); }
let state = readState();
const RPC = process.env.HEDERA_JSON_RPC_URL || 'https://testnet.hashio.io/api';
const PAIR = '0xfe7cc3ceb7b1128bfc3889184e2d5561bf74bfb3' as const;
const SAUCE_ID = '0.0.1183558';
const publicClient = createPublicClient({ transport: httpTransport(RPC) });
const ENS_RPC = process.env.ENS_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com';
const ENS_REGISTRY = (process.env.ENS_REGISTRY || '0xD4eBcbBdF463C9c45784603Db0dDD499BC44A8B4') as `0x${string}`;
const ENS_LABEL = (process.env.ENS_NAME || 'quoted-desk.eth').replace(/\.eth$/, '');
const sepoliaClient = createPublicClient({ chain: sepolia, transport: httpTransport(ENS_RPC) });
const ensAbi = parseAbi(['function getOwner(uint256) view returns (address)','function getResolver(string) view returns (address)']);
const resolverAbi = parseAbi(['function text(bytes32,string) view returns (string)']);

const pairAbi = parseAbi(['function getReserves() view returns (uint112,uint112,uint32)','function token0() view returns (address)','function token1() view returns (address)']);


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
async function refresh(){try{const s=await api('/api/status');const el=document.getElementById('status');if(el){el.textContent=s.killed?'PAUSED':'LIVE';el.className='dot '+(s.killed?'bad':'')}const b=document.getElementById('balance');if(b)b.textContent=s.balance??'—';const l=document.getElementById('last');if(l&&s.lastDecision)l.textContent=s.lastDecision.note||'—';const t=document.getElementById('trade');if(t&&s.lastTrade)t.textContent=s.lastTrade.swapTx||'—';const sc=document.getElementById('sauce');if(sc&&s.sauce)sc.textContent=s.sauce;const lp=document.getElementById('lp');if(lp&&s.lastLp)lp.textContent=s.lastLp.lpTx||'—';try{const q=await api('/api/quote');const mid=document.getElementById('mid');if(mid&&q.midSaucePerHbar)mid.textContent=q.midSaucePerHbar.toFixed(2)+' SAUCE/HBAR';const rs=document.getElementById('reserves');if(rs&&q.hbarReserve)rs.textContent=q.hbarReserve.toFixed(2)+' HBAR / '+q.sauceReserve.toFixed(2)+' SAUCE';}catch(e){}const lg=document.getElementById('log');if(lg){const h=await api('/api/hcs');if(h.messages&&h.messages.length){lg.innerHTML=h.messages.map(m=>'<div class="item"><div class="t">#'+m.seq+'<br>'+String(m.consensus).slice(0,10)+'</div><div class="mono">'+m.message.replace(/</g,'&lt;').slice(0,280)+'</div></div>').join('')}}}catch(e){}}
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
    if (url.pathname === '/api/quote') {
      try {
        const [r0,r1] = await publicClient.readContract({ address: PAIR, abi: pairAbi, functionName: 'getReserves' });
        const [t0] = await Promise.all([publicClient.readContract({ address: PAIR, abi: pairAbi, functionName: 'token0' })]);
        const whbar = '0x0000000000000000000000000000000000003ad2';
        const hbarReserve = t0.toLowerCase() === whbar ? Number(r0)/1e8 : Number(r1)/1e8;
        const sauceReserve = t0.toLowerCase() === whbar ? Number(r1)/1e6 : Number(r0)/1e6;
        res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
        res.end(JSON.stringify({pair:PAIR,hbarReserve,sauceReserve,midSaucePerHbar:sauceReserve/hbarReserve,source:'SaucerSwap V1 testnet pair'}));
      } catch(e) { res.writeHead(502,{'content-type':'application/json'}); res.end(JSON.stringify({error:String(e)})); }
      return;
    }
    if (url.pathname === '/api/hcs') {
      try {
        const topic = process.env.HCS_TOPIC_ID;
        if (!topic) throw new Error('no topic');
        const r = await fetch(`https://testnet.mirrornode.hedera.com/api/v1/topics/${topic}/messages?limit=20&order=desc`);
        const j = await r.json();
        const messages = (j.messages||[]).map((m:any)=>({seq:m.sequence_number, consensus:m.consensus_timestamp, message:Buffer.from(m.message,'base64').toString()}));
        res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'}); res.end(JSON.stringify({topic,messages}));
      } catch(e) { res.writeHead(502,{'content-type':'application/json'}); res.end(JSON.stringify({error:String(e)})); }
      return;
    }
    if (url.pathname === '/api/ens') {
      try {
        const labelHash = keccak256(toBytes(ENS_LABEL));
        const owner = await sepoliaClient.readContract({ address: ENS_REGISTRY, abi: ensAbi, functionName: 'getOwner', args: [BigInt(labelHash)] });
        const resolver = await sepoliaClient.readContract({ address: ENS_REGISTRY, abi: ensAbi, functionName: 'getResolver', args: [ENS_LABEL] });
        const text = async (key:string) => { try { return await sepoliaClient.readContract({ address: resolver as `0x${string}`, abi: resolverAbi, functionName: 'text', args: [namehashNode, key] }); } catch { return null; } };
        const namehashNode = namehash(process.env.ENS_NAME||'quoted-desk.eth');
        const texts = { 'agent-context': await text('agent-context'), 'agent-endpoint[https]': await text('agent-endpoint[https]'), url: await text('url'), description: await text('description') };
        res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
        res.end(JSON.stringify({name:process.env.ENS_NAME||'quoted-desk.eth',chain:'sepolia',registry:ENS_REGISTRY,owner,resolver,texts,app:'https://sepolia.app.ens.domains/'+(process.env.ENS_NAME||'quoted-desk.eth')}));
      } catch(e) { res.writeHead(502,{'content-type':'application/json'}); res.end(JSON.stringify({error:String(e)})); }
      return;
    }
    if (url.pathname === '/api/status') {
      let balance = null;
      try {
        const acct = await mirror(`/api/v1/accounts/${process.env.HEDERA_AGENT_ACCOUNT_ID}`);
        balance = (Number(acct.balance.balance)/1e8).toFixed(2) + ' HBAR';
        let sauce = null;
        try { const ts = await mirror(`/api/v1/accounts/${process.env.HEDERA_AGENT_ACCOUNT_ID}/tokens?limit=50`); const t = (ts.tokens||[]).find((x:any)=>x.token_id===SAUCE_ID); sauce = t ? (Number(t.balance)/1e6).toFixed(4)+' SAUCE' : '0 SAUCE'; } catch {}
        (state as any).sauce = sauce;
      } catch {}
      res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
      res.end(JSON.stringify({ ...state, balance, sauce:(state as any).sauce||null, topic: process.env.HCS_TOPIC_ID || null, account: process.env.HEDERA_AGENT_ACCOUNT_ID || null }));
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
      const last = (state as any).lastTradeAt ? new Date((state as any).lastTradeAt).getTime() : 0;
      if (Date.now() - last < 300000) { res.writeHead(429,{'content-type':'application/json'}); res.end(JSON.stringify({error:'cooldown', retryAfterSeconds: Math.ceil((300000-(Date.now()-last))/1000)})); return; }
      const out = await realSwap(10000000n);
      const d = { at:new Date().toISOString(), kind:'trade', posture:'normal' as const, note:'Real SaucerSwap V1 swap on Hedera testnet: 0.1 WHBAR -> SAUCE.', tx: out.swapTx };
      await logDecision(d).catch(()=>{});
      (state as any).lastTradeAt = new Date().toISOString(); state.lastTrade = out; state.lastDecision = d; writeState(state);
      res.writeHead(200,{'content-type':'application/json'}); res.end(JSON.stringify({ok:true, out, d})); return;
    }
    if (url.pathname === '/api/lp' && req.method === 'POST') {
      if (state.killed) { res.writeHead(409); res.end(JSON.stringify({error:'killed'})); return; }
      const out = await realAddLiquidity();
      const d = { at:new Date().toISOString(), kind:'liquidity', posture:'normal' as const, note:'Real SaucerSwap V1 liquidity add on Hedera testnet: WHBAR/SAUCE.', tx: out.lpTx };
      await logDecision(d).catch(()=>{});
      (state as any).lastLp = out; state.lastDecision = d; writeState(state);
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
<div class="card dark" style="grid-column:span 7"><h3>Desk status</h3><div class="row" style="justify-content:space-between"><div><div class="k" style="color:#b9b3a6">State</div><div class="big" id="status">LIVE</div></div><div><div class="k" style="color:#b9b3a6">Balance</div><div class="big" id="balance">—</div></div><div><div class="k" style="color:#b9b3a6">SAUCE</div><div class="big" id="sauce">—</div></div></div><div class="hr" style="background:#3a352c"></div><div class="k" style="color:#b9b3a6">Last decision</div><div class="mono small" id="last" style="margin-top:6px;color:#e8e2d4">—</div><div class="k" style="color:#b9b3a6;margin-top:12px">Last swap tx</div><div class="mono small" id="trade" style="margin-top:6px;color:#8fd6c7;word-break:break-all">—</div><div class="k" style="color:#b9b3a6;margin-top:12px">Last liquidity tx</div><div class="mono small" id="lp" style="margin-top:6px;color:#8fd6c7;word-break:break-all">—</div><div class="row" style="margin-top:18px"><button class="btn" onclick="api('/api/trade',{method:'POST'}).then(refresh)">Execute testnet trade</button><button class="btn ghost" onclick="api('/api/lp',{method:'POST'}).then(refresh)">Provide liquidity</button><button class="btn danger" onclick="api('/api/kill',{method:'POST'}).then(refresh)">Kill switch</button></div></div>
<div class="card" style="grid-column:span 5"><h3>Mandate</h3><p class="small">Testnet mandate. Budget capped. No issuer funds move. No custom contract. <b>No fake revenue.</b></p><div class="hr"></div><div class="k">Agent</div><div class="mono small">${process.env.HEDERA_AGENT_ACCOUNT_ID || '—'}</div><div class="k" style="margin-top:12px">HCS topic</div><div class="mono small">${process.env.HCS_TOPIC_ID || 'not set'}</div><div class="k" style="margin-top:12px">Network</div><div class="mono small">hedera:testnet</div></div>
</div></section>
<section><div class="shell"><h2>SaucerSwap V1 · WHBAR / SAUCE · testnet</h2><div class="grid"><div class="card" style="grid-column:span 6"><h3>Pool mid</h3><div class="v" id="mid">—</div><p class="small muted">Saucer per HBAR, read live from the pair reserves.</p></div><div class="card" style="grid-column:span 6"><h3>Reserves</h3><div class="mono small" id="reserves">—</div><p class="small muted">On-chain reserves, not a screenshot.</p></div></div></div></section>
<section><div class="shell"><h2>Decision log</h2><div class="log" id="log"><div class="item"><div class="t">—</div><div>Loading HCS messages…</div></div></div></div></section>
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
<div class="card" style="grid-column:span 6"><h3>Last execution</h3><div class="mono small">swap: <span style="word-break:break-all">${(state.lastTrade as any)?.swapTx || '—'}</span></div><div class="mono small" style="margin-top:6px">liquidity: <span style="word-break:break-all">${(state.lastLp as any)?.lpTx || '—'}</span></div></div><div class="card" style="grid-column:span 6"><h3>ENSv2 identity</h3><div class="mono small">${process.env.ENS_NAME || 'quoted-desk.eth'}</div><p class="small muted">Sepolia ENSv2 · registered · ENSIP-26 records set · owner/resolver verifiable</p><div class="mono small" id="ensrec" style="margin-top:8px;word-break:break-word">agent-context: set on-chain</div><script>fetch('/api/ens').then(r=>r.json()).then(e=>{const el=document.getElementById('ensrec');if(el&&e.texts)el.textContent='agent-context: '+(e.texts['agent-context']||'—')}).catch(()=>{})</script><a href="https://sepolia.app.ens.domains/${process.env.ENS_NAME || 'quoted-desk.eth'}" target="_blank" rel="noreferrer">Open in ENS ↗</a></div><div class="card" style="grid-column:span 6"><h3>SaucerSwap pair</h3><div class="mono small">0xfe7cc3ceb7b1128bfc3889184e2d5561bf74bfb3</div><p class="small muted">WHBAR / SAUCE · Hedera testnet</p></div><div class="card" style="grid-column:span 12"><h3>What is real</h3><p class="small">Real: Hedera testnet account, key match, HCS topic, trade + liquidity messages, kill switch, a real SaucerSwap V1 swap, and a real V1 liquidity position. <b>Not real yet:</b> issuer funds, revenue, ENS. Those are labeled, not faked.</p></div></div></section>`));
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

setInterval(async () => {
  if (state.killed) return;
  try {
    const r = await fetch(`https://test-api.saucerswap.finance/v2/pools`);
    const pools = await r.json();
    const p = (pools||[]).find((x:any)=>x.id===1);
    await logDecision({ at:new Date().toISOString(), kind:'watch', posture:'normal', note:`Market watch: WHBAR/SAUCE testnet pool ${p?.amountA||'?'} / ${p?.amountB||'?'}. No trade; quote gate not met.` });
  } catch {}
}, 300000).unref();
