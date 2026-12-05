import 'dotenv/config';
import {
  Client,
  PrivateKey,
  AccountId,
  TopicCreateTransaction,
  TopicMessageSubmitTransaction,
  TopicId,
  Hbar,
} from '@hiero-ledger/sdk';

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`missing env ${name}`);
  return v;
}

async function main() {
  const client = Client.forTestnet();
  client.setOperator(
    AccountId.fromString(need('HEDERA_AGENT_ACCOUNT_ID')),
    PrivateKey.fromStringECDSA(need('HEDERA_AGENT_PRIVATE_KEY'))
  );

  let topicId = process.env.HCS_TOPIC_ID
    ? TopicId.fromString(process.env.HCS_TOPIC_ID)
    : null;

  if (!topicId) {
    const tx = await new TopicCreateTransaction()
      .setTopicMemo('quoted-agent-decisions-v1')
      .setMaxTransactionFee(new Hbar(2))
      .execute(client);
    const receipt = await tx.getReceipt(client);
    topicId = receipt.topicId!;
    console.log(JSON.stringify({ createdTopic: topicId.toString(), tx: tx.transactionId?.toString() }));
  }

  const payload = {
    v: 1,
    kind: 'agent.boot',
    agent: 'quoted',
    account: process.env.HEDERA_AGENT_ACCOUNT_ID,
    at: new Date().toISOString(),
    note: 'HCS ledger live on Hedera testnet',
  };
  const submit = await new TopicMessageSubmitTransaction()
    .setTopicId(topicId)
    .setMessage(JSON.stringify(payload))
    .setMaxTransactionFee(new Hbar(2))
    .execute(client);
  const receipt = await submit.getReceipt(client);
  const record = await submit.getRecord(client);
  console.log(JSON.stringify({
    topicId: topicId.toString(),
    submitted: submit.transactionId?.toString(),
    status: receipt.status.toString(),
    sequence: record.receipt.topicSequenceNumber?.toString(),
  }));
  console.log('HCS_TOPIC_ID=' + topicId.toString());
}

main().catch((e) => { console.error(String(e)); process.exit(1); });
