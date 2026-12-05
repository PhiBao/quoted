import 'dotenv/config';
import { Client, AccountId, PrivateKey, TokenAssociateTransaction, TokenId } from '@hiero-ledger/sdk';
const client = Client.forTestnet();
const acct = AccountId.fromString(process.env.HEDERA_AGENT_ACCOUNT_ID!);
client.setOperator(acct, PrivateKey.fromStringECDSA(process.env.HEDERA_AGENT_PRIVATE_KEY!));
const ids = (process.env.ASSOCIATE_TOKENS || '0.0.15058,0.0.1183558').split(',');
const tx = await new TokenAssociateTransaction().setAccountId(acct).setTokenIds(ids.map(TokenId.fromString)).execute(client);
const r = await tx.getReceipt(client);
console.log(JSON.stringify({status:r.status.toString(), tx:tx.transactionId?.toString(), tokens:ids}));
