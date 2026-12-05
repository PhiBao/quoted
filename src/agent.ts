import 'dotenv/config';
import { Client, AccountId, PrivateKey, TopicId, TopicMessageSubmitTransaction, Hbar } from '@hiero-ledger/sdk';
import { createWalletClient, http, defineChain, parseAbi } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

export type Decision = { at: string; kind: string; posture: 'normal'|'defensive'|'paused'; note: string; tx?: string };

const RPC = process.env.HEDERA_JSON_RPC_URL || 'https://testnet.hashio.io/api';
const WHBAR_TOKEN = '0x0000000000000000000000000000000000003ad2' as const;
const WHBAR_CONTRACT = '0x0000000000000000000000000000000000003ad1' as const;
const SAUCE = '0x0000000000000000000000000000000000120f46' as const;
const V1_ROUTER = '0x0000000000000000000000000000000000004b40' as const;

const chain = defineChain({
  id: 296,
  name: 'Hedera Testnet',
  nativeCurrency: { name: 'HBAR', symbol: 'HBAR', decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
});

const whbarAbi = parseAbi([
  'function deposit() payable',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function balanceOf(address owner) view returns (uint256)',
]);
const routerAbi = parseAbi([
  'function swapExactTokensForTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) returns (uint256[] amounts)',
  'function addLiquidity(address tokenA, address tokenB, uint256 amountADesired, uint256 amountBDesired, uint256 amountAMin, uint256 amountBMin, address to, uint256 deadline) returns (uint256,uint256,uint256)',
]);

export function hederaClient() {
  const client = Client.forTestnet();
  client.setOperator(AccountId.fromString(process.env.HEDERA_AGENT_ACCOUNT_ID!), PrivateKey.fromStringECDSA(process.env.HEDERA_AGENT_PRIVATE_KEY!));
  return client;
}

export async function logDecision(d: Decision) {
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

export async function realAddLiquidity() {
  const key = process.env.HEDERA_AGENT_PRIVATE_KEY;
  if (!key) throw new Error('missing HEDERA_AGENT_PRIVATE_KEY');
  const account = privateKeyToAccount((key.startsWith('0x') ? key : '0x' + key) as `0x${string}`);
  const client = createWalletClient({ account, chain, transport: http(RPC) });
  const gasPrice = 2_000_000_000_000n;
  const wrapTx = await client.writeContract({ account, address: WHBAR_CONTRACT, abi: whbarAbi, functionName: 'deposit', value: 50000000000000000n, gasPrice, chain });
  const a1 = await client.writeContract({ account, address: WHBAR_TOKEN, abi: whbarAbi, functionName: 'approve', args: [V1_ROUTER, 5000000n], gasPrice, chain });
  const a2 = await client.writeContract({ account, address: SAUCE, abi: whbarAbi, functionName: 'approve', args: [V1_ROUTER, 2500000n], gasPrice, chain });
  const deadline = BigInt(Math.floor(Date.now()/1000) + 3600);
  const lpTx = await client.writeContract({ account, address: V1_ROUTER, abi: routerAbi, functionName: 'addLiquidity', args: [WHBAR_TOKEN, SAUCE, 5000000n, 2500000n, 0n, 0n, account.address, deadline], gasPrice, chain });
  return { wrapTx, approveWhbarTx: a1, approveSauceTx: a2, lpTx, account: account.address };
}

export async function realSwap(amountTinybar = 10000000n) {
  const key = process.env.HEDERA_AGENT_PRIVATE_KEY;
  if (!key) throw new Error('missing HEDERA_AGENT_PRIVATE_KEY');
  const account = privateKeyToAccount((key.startsWith('0x') ? key : '0x' + key) as `0x${string}`);
  const client = createWalletClient({ account, chain, transport: http(RPC) });
  const gasPrice = 2_000_000_000_000n;
  const wrapTx = await client.writeContract({ account, address: WHBAR_CONTRACT, abi: whbarAbi, functionName: 'deposit', value: 100000000000000000n, gasPrice, chain });
  const approveTx = await client.writeContract({ account, address: WHBAR_TOKEN, abi: whbarAbi, functionName: 'approve', args: [V1_ROUTER, amountTinybar], gasPrice, chain });
  const deadline = BigInt(Math.floor(Date.now()/1000) + 3600);
  const swapTx = await client.writeContract({
    account, address: V1_ROUTER, abi: routerAbi, functionName: 'swapExactTokensForTokens',
    args: [amountTinybar, 0n, [WHBAR_TOKEN, SAUCE], account.address, deadline], gasPrice, chain,
  });
  return { wrapTx, approveTx, swapTx, account: account.address };
}
