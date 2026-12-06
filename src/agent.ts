import 'dotenv/config';
import { Client, AccountId, PrivateKey, TopicId, TopicMessageSubmitTransaction, Hbar } from '@hiero-ledger/sdk';
import { createWalletClient, createPublicClient, http, defineChain, parseAbi } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { inventoryValue, type Inventory, type Decision } from './strategy.js';

export type AgentDecision = { at: string; kind: string; posture: 'normal'|'defensive'|'paused'; note: string; tx?: string };

const RPC = process.env.HEDERA_JSON_RPC_URL || 'https://testnet.hashio.io/api';
const WHBAR_TOKEN = '0x0000000000000000000000000000000000003ad2' as const;
const WHBAR_CONTRACT = '0x0000000000000000000000000000000000003ad1' as const;
const SAUCE = '0x0000000000000000000000000000000000120f46' as const;
const V1_ROUTER = '0x0000000000000000000000000000000000004b40' as const;
const PAIR = '0xfe7cc3ceb7b1128bfc3889184e2d5561bf74bfb3' as const;
const LP_TOKEN = '0x000000000000000000000000000000000028887f' as const;

const chain = defineChain({
  id: 296,
  name: 'Hedera Testnet',
  nativeCurrency: { name: 'HBAR', symbol: 'HBAR', decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
});

const tokenAbi = parseAbi([
  'function deposit() payable',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function balanceOf(address owner) view returns (uint256)',
]);
const pairAbi = parseAbi([
  'function getReserves() view returns (uint112,uint112,uint32)',
  'function token0() view returns (address)',
]);
const lpAbi = parseAbi([
  'function balanceOf(address owner) view returns (uint256)',
  'function totalSupply() view returns (uint256)',
]);
const routerAbi = parseAbi([
  'function swapExactTokensForTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) returns (uint256[] amounts)',
  'function addLiquidity(address tokenA, address tokenB, uint256 amountADesired, uint256 amountBDesired, uint256 amountAMin, uint256 amountBMin, address to, uint256 deadline) returns (uint256,uint256,uint256)',
]);

function account() {
  const key = process.env.HEDERA_AGENT_PRIVATE_KEY;
  if (!key) throw new Error('missing HEDERA_AGENT_PRIVATE_KEY');
  return privateKeyToAccount((key.startsWith('0x') ? key : '0x' + key) as `0x${string}`);
}
const publicClient = createPublicClient({ transport: http(RPC, { timeout: 20000, retryCount: 1 }) });
const gasPrice = 3_000_000_000_000n;
async function mined(hash: `0x${string}`) { await publicClient.waitForTransactionReceipt({ hash, timeout: 60000 }); return hash; }

export function hederaClient() {
  const client = Client.forTestnet();
  client.setOperator(AccountId.fromString(process.env.HEDERA_AGENT_ACCOUNT_ID!), PrivateKey.fromStringECDSA(process.env.HEDERA_AGENT_PRIVATE_KEY!));
  return client;
}

export async function logDecision(d: AgentDecision) {
  const topic = process.env.HCS_TOPIC_ID;
  if (!topic) return { skipped: 'no HCS_TOPIC_ID' };
  const client = hederaClient();
  const tx = await new TopicMessageSubmitTransaction()
    .setTopicId(TopicId.fromString(topic))
    .setMessage(JSON.stringify(d))
    .setMaxTransactionFee(new Hbar(1))
    .execute(client);
  return { tx: tx.transactionId?.toString(), status: 'SUBMITTED' };
}

export type MarketState = {
  address: `0x${string}`; hbar: number; whbar: number; sauce: number; lp: number;
  hbarReserve: number; sauceReserve: number; mid: number; inv: Inventory;
};

export async function getMarketState(): Promise<MarketState> {
  const acct = account();
  const [hbarWei, whbarBal, sauceBal, lpBal, reserves, totalSupply, token0] = await Promise.all([
    publicClient.getBalance({ address: acct.address }),
    publicClient.readContract({ address: WHBAR_TOKEN, abi: tokenAbi, functionName: 'balanceOf', args: [acct.address] }),
    publicClient.readContract({ address: SAUCE, abi: tokenAbi, functionName: 'balanceOf', args: [acct.address] }),
    publicClient.readContract({ address: LP_TOKEN, abi: lpAbi, functionName: 'balanceOf', args: [acct.address] }),
    publicClient.readContract({ address: PAIR, abi: pairAbi, functionName: 'getReserves' }),
    publicClient.readContract({ address: LP_TOKEN, abi: lpAbi, functionName: 'totalSupply' }),
    publicClient.readContract({ address: PAIR, abi: pairAbi, functionName: 'token0' }),
  ]);
  const hbar = Number(hbarWei) / 1e18;
  const whbar = Number(whbarBal) / 1e8;
  const sauce = Number(sauceBal) / 1e6;
  const lp = Number(lpBal);
  const whbarIs0 = token0.toLowerCase() === WHBAR_TOKEN.toLowerCase();
  const hbarReserve = (whbarIs0 ? Number(reserves[0]) : Number(reserves[1])) / 1e8;
  const sauceReserve = (whbarIs0 ? Number(reserves[1]) : Number(reserves[0])) / 1e6;
  const mid = hbarReserve > 0 ? sauceReserve / hbarReserve : 0;
  const inv = inventoryValue(hbar, whbar, sauce, lp, Number(totalSupply), hbarReserve, mid);
  return { address: acct.address, hbar, whbar, sauce, lp, hbarReserve, sauceReserve, mid, inv };
}

function wallet() {
  const acct = account();
  return createWalletClient({ account: acct, chain, transport: http(RPC, { timeout: 30000, retryCount: 1 }) });
}

export async function addLiquidityHbar(hbarTinybar: bigint, mid: number) {
  const client = wallet();
  const acct = account();
  const state = await getMarketState();
  if (!mid || mid <= 0) throw new Error('no mid');
  const desiredSauce = Math.floor((Number(hbarTinybar) / 1e8) * mid * 1e6 * 0.98);
  const sauceUnits = BigInt(Math.min(desiredSauce, Math.floor(state.sauce * 1e6 * 0.9)));
  const hbarUsed = BigInt(Math.min(Number(hbarTinybar), Math.floor((Number(sauceUnits) / 1e6 / mid) * 1e8)));
  if (hbarUsed < 1_000_000n || sauceUnits < 1_000n) throw new Error('liquidity too small');
  const wrapTx = await mined(await client.writeContract({ account: acct, address: WHBAR_CONTRACT, abi: tokenAbi, functionName: 'deposit', value: hbarUsed * 10_000_000_000n, gasPrice, chain }));
  const approveWhbarTx = await mined(await client.writeContract({ account: acct, address: WHBAR_TOKEN, abi: tokenAbi, functionName: 'approve', args: [V1_ROUTER, hbarUsed], gasPrice, chain }));
  const approveSauceTx = await mined(await client.writeContract({ account: acct, address: SAUCE, abi: tokenAbi, functionName: 'approve', args: [V1_ROUTER, sauceUnits], gasPrice, chain }));
  const deadline = BigInt(Math.floor(Date.now()/1000) + 3600);
  const lpTx = await mined(await client.writeContract({
    account: acct, address: V1_ROUTER, abi: routerAbi, functionName: 'addLiquidity',
    args: [WHBAR_TOKEN, SAUCE, hbarUsed, sauceUnits, 0n, 0n, acct.address, deadline], gasPrice, chain,
  }));
  return { wrapTx, approveWhbarTx, approveSauceTx, lpTx, account: acct.address, hbarTinybar: hbarUsed, sauceUnits };
}

export async function swapHbarToSauce(amountTinybar: bigint) {
  const client = wallet();
  const acct = account();
  if (amountTinybar < 1_000_000n) throw new Error('swap too small');
  const wrapTx = await mined(await client.writeContract({ account: acct, address: WHBAR_CONTRACT, abi: tokenAbi, functionName: 'deposit', value: amountTinybar * 10_000_000_000n, gasPrice, chain }));
  const approveTx = await mined(await client.writeContract({ account: acct, address: WHBAR_TOKEN, abi: tokenAbi, functionName: 'approve', args: [V1_ROUTER, amountTinybar], gasPrice, chain }));
  const deadline = BigInt(Math.floor(Date.now()/1000) + 3600);
  const swapTx = await mined(await client.writeContract({
    account: acct, address: V1_ROUTER, abi: routerAbi, functionName: 'swapExactTokensForTokens',
    args: [amountTinybar, 0n, [WHBAR_TOKEN, SAUCE], acct.address, deadline], gasPrice, chain,
  }));
  return { wrapTx, approveTx, swapTx, account: acct.address };
}

export async function swapSauceToHbar(amountUnits: bigint) {
  const client = wallet();
  const acct = account();
  if (amountUnits < 1_000n) throw new Error('swap too small');
  const approveTx = await mined(await client.writeContract({ account: acct, address: SAUCE, abi: tokenAbi, functionName: 'approve', args: [V1_ROUTER, amountUnits], gasPrice, chain }));
  const deadline = BigInt(Math.floor(Date.now()/1000) + 3600);
  const swapTx = await mined(await client.writeContract({
    account: acct, address: V1_ROUTER, abi: routerAbi, functionName: 'swapExactTokensForTokens',
    args: [amountUnits, 0n, [SAUCE, WHBAR_TOKEN], acct.address, deadline], gasPrice, chain,
  }));
  return { approveTx, swapTx, account: acct.address };
}

export async function executeDecision(d: Decision, state: MarketState) {
  if (d.action === 'add-liquidity') {
    const hbarTinybar = BigInt(Math.min(1_00000000, Math.floor(state.hbar * 0.1 * 1e8)));
    return addLiquidityHbar(hbarTinybar, state.mid);
  }
  if (d.action === 'sell-sauce') {
    const units = BigInt(Math.floor(state.sauce * 1e6 * 0.05));
    return swapSauceToHbar(units);
  }
  if (d.action === 'buy-sauce') {
    const tinybar = BigInt(Math.floor(Math.min(2, state.hbar * 0.05) * 1e8));
    return swapHbarToSauce(tinybar);
  }
  return { skipped: 'hold' };
}
