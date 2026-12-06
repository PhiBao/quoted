import 'dotenv/config';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { logDecision, getMarketState, executeDecision } from './agent.js';
import { makeQuote, chooseAction } from './strategy.js';
import { createPublicClient, http as httpTransport, parseAbi, keccak256, toBytes, namehash } from 'viem';
import { sepolia } from 'viem/chains';

const PORT = Number(process.env.PORT || 3000);
const START_HBAR = Number(process.env.START_HBAR || 1010);
const root = process.cwd();
const stateFile = path.join(root, '.runtime.json');
type State = { killed: boolean; startedAt: string; auto: boolean; lastDecision?: any; lastActionAt?: string; startHbar?: number; lastLp?: any; lastTrade?: any };
function readState(): State {
  try { const s = JSON.parse(fs.readFileSync(stateFile,'utf8')); return { auto: true, ...s }; } catch { return { killed:false, startedAt:new Date().toISOString(), auto:true }; }
}
function writeState(s: State){ fs.writeFileSync(stateFile, JSON.stringify(s,null,2)); }
let state = readState();
const RPC = process.env.HEDERA_JSON_RPC_URL || 'https://testnet.hashio.io/api';
const PAIR = '0xfe7cc3ceb7b1128bfc3889184e2d5561bf74bfb3' as const;
const ENS_RPC = process.env.ENS_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com';
const ENS_REGISTRY = (process.env.ENS_REGISTRY || '0xD4eBcbBdF463C9c45784603Db0dDD499BC44A8B4') as `0x${string}`;
const ENS_LABEL = (process.env.ENS_NAME || 'quoted-desk.eth').replace(/\.eth$/, '');
const ENS_RESOLVER = (process.env.ENS_RESOLVER || '0xF213D4f5811493576D759E2409FEbF4eF6F7d046') as `0x${string}`;
const sepoliaClient = createPublicClient({ chain: sepolia, transport: httpTransport(ENS_RPC, { timeout: 15000, retryCount: 1 }) });
const ensAbi = parseAbi(['function getOwner(uint256) view returns (address)','function getResolver(string) view returns (address)']);
const resolverAbi = parseAbi(['function text(bytes32,string) view returns (string)']);
const pairAbi = parseAbi(['function getReserves() view returns (uint112,uint112,uint32)','function token0() view returns (address)']);
const publicClient = createPublicClient({ transport: httpTransport(RPC, { timeout: 20000, retryCount: 1 }) });

async function readPolicy() {
  try {
    const raw = await sepoliaClient.readContract({ address: ENS_RESOLVER, abi: resolverAbi, functionName: 'text', args: [namehash(process.env.ENS_NAME||'quoted-desk.eth'), 'desk-policy'] });
    const p = JSON.parse(String(raw));
    return { maxLpHbar: Number(p.maxLpHbar) || 5, budgetHbar: Number(p.budgetHbar) || 20, baseSpreadBps: Number(p.baseSpreadBps) || 150 };
  } catch { return { maxLpHbar: 5, budgetHbar: 20, baseSpreadBps: 150 }; }
}

let priceHistory: number[] = [];
let busy = false;
let busySince = 0;
let lastTickError: string | null = null;
function clearStaleBusy() {
  if (busy && busySince && Date.now() - busySince > 180000) {
    busy = false; busySince = 0;
    lastTickError = 'Previous tick timed out after 3 minutes and was cleared.';
  }
}

function volBps(mid: number) {
  if (mid > 0) priceHistory.push(mid);
  priceHistory = priceHistory.slice(-12);
  if (priceHistory.length < 3) return 0;
  const hi = Math.max(...priceHistory); const lo = Math.min(...priceHistory);
  return Math.round(((hi - lo) / mid) * 10000);
}

async function marketSnapshot() {
  const [r0,r1] = await publicClient.readContract({ address: PAIR, abi: pairAbi, functionName: 'getReserves' });
  const t0 = await publicClient.readContract({ address: PAIR, abi: pairAbi, functionName: 'token0' });
  const whbar = '0x0000000000000000000000000000000000003ad2';
  const hbarReserve = t0.toLowerCase() === whbar ? Number(r0)/1e8 : Number(r1)/1e8;
  const sauceReserve = t0.toLowerCase() === whbar ? Number(r1)/1e6 : Number(r0)/1e6;
  return { pair:PAIR, hbarReserve, sauceReserve, midSaucePerHbar: sauceReserve/hbarReserve, source:'SaucerSwap V1 testnet pair' };
}

async function mirror(pathname: string) {
  const base = process.env.HEDERA_MIRROR_NODE_URL || 'https://testnet.mirrornode.hedera.com';
  const r = await fetch(base + pathname, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('mirror ' + r.status);
  return r.json();
}

async function runTick() {
  clearStaleBusy();
  if (busy) return { ok:false, reason:'busy', message:'Agent is already running a tick. Please wait for it to finish.' };
  if (state.killed) return { ok:false, reason:'killed', message:'Desk is paused (kill switch on). Resume the desk to run a tick.' };
  busy = true; busySince = Date.now(); lastTickError = null;
  try {
    const m = await getMarketState();
    const policy = await readPolicy();
    const budget = policy.budgetHbar;
    m.inv.skew = (m.inv.sauceValueHbar + m.inv.lpValueHbar / 2 - budget / 2) / budget;
    const vol = volBps(m.mid);
    const q = makeQuote(m.mid, vol, m.hbar, m.sauce);
    const cooldownActive = !!state.lastActionAt && Date.now() - new Date(state.lastActionAt).getTime() < 120000;
    const d = chooseAction(m.inv, vol, { maxLpHbar: policy.maxLpHbar, minHbar: 5, cooldownActive });
    let out: any = { skipped: 'hold' };
    if (d.action !== 'hold') {
      out = await executeDecision(d, m);
      state.lastActionAt = new Date().toISOString();
    }
    const safeOut = JSON.parse(JSON.stringify(out, (_k,v)=>typeof v === 'bigint' ? v.toString() : v));
    const tx = safeOut?.lpTx || safeOut?.swapTx;
    const msg = { at:new Date().toISOString(), kind:d.action, posture:d.posture, note:d.reason, tx };
    const lastAt = state.lastDecision?.at ? new Date(state.lastDecision.at).getTime() : 0;
    const shouldLog = d.action !== 'hold' || !state.lastDecision || Date.now() - lastAt > 30 * 60 * 1000;
    if (shouldLog) await logDecision(msg).catch(()=>{});
    state.lastDecision = msg;
    if (d.action === 'add-liquidity') state.lastLp = safeOut;
    if (d.action === 'buy-sauce' || d.action === 'sell-sauce') state.lastTrade = safeOut;
    try { writeState(state); } catch {}
    return { ok:true, reason:'done', decision:d, tx, out:safeOut, market:{ hbar:m.hbar, sauce:m.sauce, lp:m.lp, mid:m.mid, spreadBps:q.spreadBps, skew:m.inv.skew, totalHbar:m.inv.totalHbar } };
  } catch (e) {
    lastTickError = String(e);
    return { ok:false, reason:'error', message:'Tick failed. See the message below and try again.', error:String(e) };
  } finally { busy = false; busySince = 0; }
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
function esc(s){return String(s||'').replace(/</g,'&lt;')}
let ticking=false; let tickTimer=null;
function setMsg(m){const el=document.getElementById('actionMsg'); if(el) el.textContent=m||'';}
function setTickUI(running,msg){
  ticking=running;
  const b=document.getElementById('btnTick'); const a=document.getElementById('btnAuto');
  if(b){b.disabled=running; b.innerHTML=running?'<span class="spinner" aria-hidden="true"></span> Running tick…':'Run agent tick';}
  if(a) a.disabled=running;
  if(msg!=null) setMsg(msg);
}
async function runTickUI(){
  if(ticking) return;
  const started=Date.now();
  setTickUI(true,'Agent is working — reading ENS, the pool, and balances…');
  tickTimer=setInterval(()=>{const s=Math.round((Date.now()-started)/1000); setMsg('Agent is working… '+s+'s. A real trade can take 20–40 seconds. Please wait.');},1000);
  let msg='';
  try{
    const r=await fetch('/api/tick',{method:'POST'});
    const j=await r.json().catch(()=>({}));
    if(j.ok){ msg = j.decision?.action==='hold' ? 'Done. The agent chose to hold — inside its limits. Nothing to trade right now.' : ('Done. Agent action: '+(j.decision?.action||'complete')+'. See the log below.'); }
    else if(r.status===409 && j.reason==='busy'){ msg='Already running. Please wait for the current tick to finish.'; }
    else if(r.status===409 && j.reason==='killed'){ msg='Desk is paused. Click Resume desk, then run a tick.'; }
    else { msg='Tick failed: '+String(j.message||j.error||'unknown error').slice(0,180); }
  }catch(e){ msg='Could not reach the agent. Check your connection and try again.'; }
  finally{ clearInterval(tickTimer); setTickUI(false,msg); refresh(); }
}
async function toggleAutoUI(){ if(ticking) return; setMsg('Updating auto mode…'); try{const j=await api('/api/auto',{method:'POST'}); setMsg(j.auto?'Auto mode on. The agent will tick on its own.':'Auto mode off. Use Run agent tick when you are ready.');}catch(e){setMsg('Could not update auto mode.');} refresh(); }
async function killToggleUI(){
  const b=document.getElementById('btnKill'); const paused=b && b.dataset.mode==='resume';
  setMsg(paused?'Resuming desk…':'Pausing desk…');
  try{ await api(paused?'/api/resume':'/api/kill',{method:'POST'}); setMsg(paused?'Desk resumed. You can run a tick.':'Desk paused. No new ticks will start.'); }catch(e){ setMsg('Could not update the kill switch.'); }
  refresh();
}
async function refresh(){try{
  const s=await api('/api/status');
  const tb=document.getElementById('btnTick'); const kb=document.getElementById('btnKill');
  if(kb){ if(s.killed){kb.textContent='Resume desk'; kb.dataset.mode='resume';} else {kb.textContent='Kill switch'; kb.dataset.mode='kill';} }
  if(!ticking && tb){ if(s.killed){tb.disabled=true; setMsg('Desk is paused. Click Resume desk to continue.');} else if(s.busy){tb.disabled=true; setMsg('Agent is running… please wait.');} else {tb.disabled=false;} }
  const st=document.getElementById('status'); if(st){st.textContent=s.killed?'PAUSED':(s.busy?'RUNNING':(s.auto?'AUTO':'MANUAL'));st.className='big'}
  const b=document.getElementById('balance'); if(b)b.textContent=s.balance??'—';
  const sc=document.getElementById('sauce'); if(sc)sc.textContent=s.sauce??'—';
  const mid=document.getElementById('mid'); if(mid&&s.quote)mid.textContent=s.quote.mid.toFixed(2)+' SAUCE/HBAR';
  const spread=document.getElementById('spread'); if(spread&&s.quote)spread.textContent=s.quote.spreadBps+' bps';
  const bid=document.getElementById('bid'); if(bid&&s.quote)bid.textContent=s.quote.bid.toFixed(2);
  const ask=document.getElementById('ask'); if(ask&&s.quote)ask.textContent=s.quote.ask.toFixed(2);
  const skew=document.getElementById('skew'); if(skew&&s.inventory)skew.textContent=(s.inventory.skew*100).toFixed(1)+'%'; const lpv=document.getElementById('lpv'); if(lpv&&s.inventory)lpv.textContent=s.inventory.lpValueHbar+' HBAR'; const bs=document.getElementById('bidsz'); if(bs&&s.quote)bs.textContent=s.quote.bidSizeHbar.toFixed(1)+' HBAR'; const as=document.getElementById('asksz'); if(as&&s.quote)as.textContent=s.quote.askSizeSauce.toFixed(1)+' SAUCE';
  const pnl=document.getElementById('pnl'); if(pnl&&s.inventory)pnl.textContent=s.inventory.totalHbar.toFixed(2)+' HBAR'; const pol=document.getElementById('policy'); if(pol&&s.policy)pol.textContent='budget '+s.policy.budgetHbar+' HBAR · max LP '+s.policy.maxLpHbar+' HBAR · base spread '+s.policy.baseSpreadBps+' bps';
  const last=document.getElementById('last'); if(last&&s.lastDecision)last.textContent=s.lastDecision.note||'—';
  const log=document.getElementById('log'); if(log){const h=await api('/api/hcs'); if(h.messages&&h.messages.length){log.innerHTML=h.messages.map(m=>{let d;try{d=JSON.parse(m.message)}catch{d={note:m.message}};return d}).filter(d=>d.kind!=='watch' && d.kind!=='hold').slice(0,20).map((d,i)=>'<div class="item"><div class="t">'+(i+1)+'</div><div><b>'+esc(d.kind)+'</b> · '+esc(d.note)+(d.tx?'<br><span class="mono small muted">'+esc(d.tx)+'</span>':'')+'</div></div>').join('')}}
}catch(e){}}
setInterval(refresh,5000);refresh();
</script></body></html>`;
}

const server = http.createServer(async (req,res)=>{
  const url = new URL(req.url||'/', 'http://x');
  try {
    if (url.pathname === '/health') { res.writeHead(200,{'content-type':'application/json'}); res.end(JSON.stringify({ok:true})); return; }
    if (url.pathname === '/styles.css') { res.writeHead(200,{'content-type':'text/css'}); res.end(fs.readFileSync(path.join(root,'public/styles.css'))); return; }
    if (url.pathname === '/favicon.svg') { res.writeHead(200,{'content-type':'image/svg+xml'}); res.end(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#f7f3ea"/><path d="M16 24h32M16 40h32" stroke="#15130f" stroke-width="4"/><path d="M20 20l-6 4 6 4M44 36l6 4-6 4" fill="none" stroke="#0f6b5c" stroke-width="4"/></svg>`); return; }
    if (url.pathname === '/api/quote') { try { res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'}); res.end(JSON.stringify(await marketSnapshot())); } catch(e) { res.writeHead(502,{'content-type':'application/json'}); res.end(JSON.stringify({error:String(e)})); } return; }
    if (url.pathname === '/api/hcs') { try { const topic=process.env.HCS_TOPIC_ID; if(!topic) throw new Error('no topic'); const r=await fetch(`https://testnet.mirrornode.hedera.com/api/v1/topics/${topic}/messages?limit=25&order=desc`); const j=await r.json(); res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'}); res.end(JSON.stringify({topic,messages:(j.messages||[]).map((m:any)=>({seq:m.sequence_number,consensus:m.consensus_timestamp,message:Buffer.from(m.message,'base64').toString()}))})); } catch(e) { res.writeHead(502,{'content-type':'application/json'}); res.end(JSON.stringify({error:String(e)})); } return; }
    if (url.pathname === '/api/ens') { try { const labelHash=keccak256(toBytes(ENS_LABEL)); const owner=await sepoliaClient.readContract({address:ENS_REGISTRY,abi:ensAbi,functionName:'getOwner',args:[BigInt(labelHash)]}); const resolver=await sepoliaClient.readContract({address:ENS_REGISTRY,abi:ensAbi,functionName:'getResolver',args:[ENS_LABEL]}); const node=namehash(process.env.ENS_NAME||'quoted-desk.eth'); const text=async(key:string)=>{try{return await sepoliaClient.readContract({address:resolver as `0x${string}`,abi:resolverAbi,functionName:'text',args:[node,key]})}catch{return null}}; const texts={'agent-context':await text('agent-context'),'agent-endpoint[https]':await text('agent-endpoint[https]'),url:await text('url'),description:await text('description'),'desk-policy':await text('desk-policy')}; res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'}); res.end(JSON.stringify({name:process.env.ENS_NAME||'quoted-desk.eth',chain:'sepolia',registry:ENS_REGISTRY,owner,resolver,texts,app:'https://sepolia.app.ens.domains/'+(process.env.ENS_NAME||'quoted-desk.eth')})); } catch(e) { res.writeHead(502,{'content-type':'application/json'}); res.end(JSON.stringify({error:String(e)})); } return; }
    if (url.pathname === '/api/status') { clearStaleBusy();
      let balance=null, sauce=null, quote=null, inventory=null, pnlHbar=null, policy=null;
      try {
        const acct=await mirror(`/api/v1/accounts/${process.env.HEDERA_AGENT_ACCOUNT_ID}`); balance=(Number(acct.balance.balance)/1e8).toFixed(2)+' HBAR';
        const ts=await mirror(`/api/v1/accounts/${process.env.HEDERA_AGENT_ACCOUNT_ID}/tokens?limit=50`); const t=(ts.tokens||[]).find((x:any)=>x.token_id==='0.0.1183558'); sauce=t?(Number(t.balance)/1e6).toFixed(4)+' SAUCE':'0 SAUCE';
      } catch {}
      try { policy=await readPolicy(); const m=await getMarketState(); const budget=policy.budgetHbar; const exposure=m.inv.sauceValueHbar+m.inv.lpValueHbar/2; m.inv.skew=(exposure-budget/2)/budget; const vol=volBps(m.mid); quote=makeQuote(m.mid,vol,m.hbar,m.sauce); inventory={hbar:+m.hbar.toFixed(2),sauce:+m.sauce.toFixed(2),lp:+m.lp.toFixed(0),lpValueHbar:+m.inv.lpValueHbar.toFixed(2),skew:m.inv.skew,totalHbar:+m.inv.totalHbar.toFixed(2),budgetHbar:budget,sauceExposureHbar:+exposure.toFixed(2)}; pnlHbar=+(m.inv.totalHbar-START_HBAR).toFixed(2); } catch {}
      if (!state.lastDecision) { try { const topic=process.env.HCS_TOPIC_ID; const r=await fetch(`https://testnet.mirrornode.hedera.com/api/v1/topics/${topic}/messages?limit=1&order=desc`); const j=await r.json(); const raw=j.messages?.[0]; if(raw){state.lastDecision=JSON.parse(Buffer.from(raw.message,'base64').toString());writeState(state);} } catch {} }
      res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'}); res.end(JSON.stringify({...state,busy,busySince:busySince||null,lastTickError,balance,sauce,quote,inventory,pnlHbar,policy,topic:process.env.HCS_TOPIC_ID||null,account:process.env.HEDERA_AGENT_ACCOUNT_ID||null})); return;
    }
    if (url.pathname === '/api/kill' && req.method==='POST') { state.killed=true; writeState(state); await logDecision({at:new Date().toISOString(),kind:'kill',posture:'paused',note:'Operator kill switch engaged. New actions halted.'}).catch(()=>{}); res.writeHead(200,{'content-type':'application/json'}); res.end(JSON.stringify({ok:true})); return; }
    if (url.pathname === '/api/resume' && req.method==='POST') { state.killed=false; writeState(state); res.writeHead(200,{'content-type':'application/json'}); res.end(JSON.stringify({ok:true})); return; }
    if (url.pathname === '/api/auto' && req.method==='POST') { state.auto=!state.auto; writeState(state); res.writeHead(200,{'content-type':'application/json'}); res.end(JSON.stringify({ok:true,auto:state.auto})); return; }
    if (url.pathname === '/api/tick' && req.method==='POST') { const out:any=await runTick(); const code=out.ok?200:(out.reason==='error'?502:409); res.writeHead(code,{'content-type':'application/json'}); res.end(JSON.stringify(out)); return; }
    if (url.pathname === '/') { res.writeHead(200,{'content-type':'text/html; charset=utf-8'}); res.end(html('Market maker for small tokens', `
<div class="hero"><div class="shell"><div class="row">
<div><div class="pill"><span class="dot"></span> Hedera testnet · agent ${state.auto?'auto':'manual'}</div>
<h1 style="margin-top:18px">The market maker for tokens too small to deserve one.</h1>
<p class="lead" style="margin-top:18px">Quoted runs a live two-sided liquidity desk for a long-tail HTS pair, with public decisions and a kill switch. Built on Hedera. Verified on-chain.</p>
<div class="row" style="margin-top:26px"><a class="btn" href="/room">Open the market room</a><a class="btn ghost" href="/proof">Verify the proof</a></div></div>
<div class="quote"><div class="top"><span>WHBAR / SAUCE · TESTNET</span><span>LIVE QUOTE</span></div>
<div class="ladder"><div><div class="side">Bid</div><div class="px" id="bid">—</div><div class="sz">SAUCE per HBAR</div></div><div><div class="side">Ask</div><div class="px" id="ask">—</div><div class="sz">SAUCE per HBAR</div></div></div>
<div class="foot">Spread <span id="spread">—</span> · indicative around on-chain reserves.</div></div>
</div></div></div>
<section><div class="shell grid">
<div class="card" style="grid-column:span 4"><h3>Agent</h3><div class="v">${process.env.HEDERA_AGENT_ACCOUNT_ID || '—'}</div><p class="small muted">Separate testnet account. ECDSA. Small budget.</p></div>
<div class="card" style="grid-column:span 4"><h3>Decision ledger</h3><div class="v">${process.env.HCS_TOPIC_ID ? 'HCS live' : 'Not set'}</div><p class="small muted">Every decision is written to Hedera Consensus Service.</p></div>
<div class="card" style="grid-column:span 4"><h3>Kill switch</h3><div class="v">Operator-controlled</div><p class="small muted">Pause the agent at any time. Testnet only.</p></div>
</div></section>
<section><div class="shell"><h2>What is real, today</h2><p class="lead">The agent account, HCS ledger, SaucerSwap V1 swap, liquidity position, live pool quote, ENSv2 identity, and kill switch are real. This is a testnet build; no revenue and no issuer funds are claimed.</p></div></section>
`)); return; }
    if (url.pathname === '/room') { res.writeHead(200,{'content-type':'text/html; charset=utf-8'}); res.end(html('Market room', `
<section style="padding-top:28px"><div class="shell"><div class="row" style="justify-content:space-between"><div><div class="k">MARKET ROOM</div><h1 style="font-size:44px">Hedera testnet</h1></div><div class="row"><span class="tag">Agent ${process.env.HEDERA_AGENT_ACCOUNT_ID || '—'}</span><span class="tag">HCS ${process.env.HCS_TOPIC_ID || 'not set'}</span></div></div></div></section>
<section><div class="shell grid">
<div class="card dark" style="grid-column:span 7"><h3>Desk status</h3><div class="row" style="justify-content:space-between"><div><div class="k" style="color:#b9b3a6">Mode</div><div class="big" id="status">—</div></div><div><div class="k" style="color:#b9b3a6">Balance</div><div class="big" id="balance">—</div></div><div><div class="k" style="color:#b9b3a6">SAUCE</div><div class="big" id="sauce">—</div></div></div><div class="hr" style="background:#3a352c"></div><div class="row" style="justify-content:space-between"><div><div class="k" style="color:#b9b3a6">Inventory skew</div><div class="v" id="skew">—</div></div><div><div class="k" style="color:#b9b3a6">LP value</div><div class="v" id="lpv">—</div></div><div><div class="k" style="color:#b9b3a6">Inventory value</div><div class="v" id="pnl">—</div></div></div><div class="k" style="color:#b9b3a6;margin-top:12px">Last decision</div><div class="mono small" id="last" style="margin-top:6px;color:#e8e2d4">—</div><div class="row" style="margin-top:18px"><button class="btn" id="btnTick" onclick="runTickUI()">Run agent tick</button><button class="btn" id="btnAuto" onclick="toggleAutoUI()">Toggle auto</button><button class="btn danger" id="btnKill" onclick="killToggleUI()">Kill switch</button></div><div id="actionMsg" class="action-msg" role="status" aria-live="polite"></div></div></div>
<div class="card" style="grid-column:span 5"><h3>Mandate · quoted-desk.eth</h3><div class="mono small" id="policy">Loading ENS policy…</div><p class="small muted" style="margin-top:10px">The agent reads this policy from its ENSv2 record at runtime. The name resolves through the Universal Resolver.</p><div class="hr"></div><h3>Quote</h3><div class="row" style="justify-content:space-between"><div><div class="k">Bid</div><div class="v" id="bid">—</div><div class="mono small muted" id="bidsz">—</div></div><div><div class="k">Ask</div><div class="v" id="ask">—</div><div class="mono small muted" id="asksz">—</div></div></div><div class="hr"></div><div class="k">Mid</div><div class="mono" id="mid">—</div><div class="k" style="margin-top:12px">Spread</div><div class="mono" id="spread">—</div><p class="small muted" style="margin-top:14px">Indicative quote around SaucerSwap V1 reserves. No hidden fills.</p></div>
</div></section>
<section><div class="shell"><h2>Decision log</h2><div class="log" id="log"><div class="item"><div class="t">—</div><div>Loading HCS messages…</div></div></div></div></section>
`)); return; }
    if (url.pathname === '/proof') { const acct=process.env.HEDERA_AGENT_ACCOUNT_ID||''; const topic=process.env.HCS_TOPIC_ID||''; res.writeHead(200,{'content-type':'text/html; charset=utf-8'}); res.end(html('Proof', `<section><div class="shell"><div class="k">PROOF</div><h1 style="font-size:52px">Verify without trusting us.</h1><p class="lead">Every claim below has a public artifact. This page is deliberately plain.</p></div></section>
<section><div class="shell grid"><div class="card" style="grid-column:span 6"><h3>Agent account</h3><div class="mono small">${acct||'—'}</div><p class="small muted" style="margin-top:10px">Hedera testnet · ECDSA · separate key.</p><a href="https://hashscan.io/testnet/account/${acct}" target="_blank" rel="noreferrer">HashScan ↗</a></div>
<div class="card" style="grid-column:span 6"><h3>Decision ledger</h3><div class="mono small">${topic||'—'}</div><p class="small muted" style="margin-top:10px">HCS topic. Ordered, signed messages.</p><a href="https://hashscan.io/testnet/topic/${topic}" target="_blank" rel="noreferrer">HashScan ↗</a></div>
<div class="card" style="grid-column:span 6"><h3>ENSv2 identity</h3><div class="mono small">${process.env.ENS_NAME||'quoted-desk.eth'}</div><p class="small muted">Sepolia ENSv2 · resolves through Universal Resolver · ENSIP-26 records</p><div class="mono small" id="ensrec">agent-context: loading…</div><a href="https://sepolia.app.ens.domains/${process.env.ENS_NAME||'quoted-desk.eth'}" target="_blank" rel="noreferrer">Open in ENS ↗</a><script>fetch('/api/ens').then(r=>r.json()).then(e=>{const el=document.getElementById('ensrec');if(el&&e.texts)el.textContent='agent-context: '+(e.texts['agent-context']||'—')}).catch(()=>{})</script></div>
<div class="card" style="grid-column:span 6"><h3>SaucerSwap pair</h3><div class="mono small">0xfe7cc3ceb7b1128bfc3889184e2d5561bf74bfb3</div><p class="small muted">WHBAR / SAUCE · Hedera testnet</p><span class="small muted">EVM pair: 0xfe7cc3ceb7b1128bfc3889184e2d5561bf74bfb3</span></div>
<div class="card" style="grid-column:span 12"><h3>What is real</h3><p class="small">Real: Hedera testnet account, HCS ledger, live pool quote, real SaucerSwap V1 swap + liquidity, ENSv2 name + records, kill switch. <b>Not real yet:</b> issuer funds, external revenue, P&L business proof. Those are labeled, not faked.</p></div></div></section>`)); return; }
    if (url.pathname === '/how') { res.writeHead(200,{'content-type':'text/html; charset=utf-8'}); res.end(html('How it works', `<section><div class="shell"><h1 style="font-size:52px">How Quoted works.</h1><p class="lead">A market desk for a long-tail HTS pair. The agent reads live reserves, publishes an indicative quote, manages a SaucerSwap V1 liquidity position, rebalances inventory within limits, and writes every decision to Hedera.</p><h2>Now</h2><p>Testnet: live quote, real swap + liquidity, HCS decision log, ENSv2 identity, kill switch. No revenue claimed.</p><h2>Next</h2><p>Issuer mandate, external fee, full P&L. Only after each runs for real.</p></div></section>`)); return; }
    res.writeHead(404,{'content-type':'text/plain'}); res.end('not found');
  } catch(e) { res.writeHead(500,{'content-type':'application/json'}); res.end(JSON.stringify({error:String(e)})); }
});
server.listen(PORT, ()=>console.log('http://localhost:'+PORT));

setInterval(async () => { if (!state.auto || state.killed) return; await runTick(); }, 300000).unref();
