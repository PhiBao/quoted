import test from 'node:test';
import assert from 'node:assert/strict';
import { makeQuote, inventoryValue, chooseAction } from './strategy.js';

test('quote has two sides and positive spread', () => {
  const q = makeQuote(50, 100, 20, 1000);
  assert.ok(q.bid < q.mid && q.ask > q.mid);
  assert.ok(q.spreadBps >= 150);
  assert.ok(q.bidSizeHbar > 0 && q.askSizeSauce > 0);
});

test('inventory computes skew against total', () => {
  const inv = inventoryValue(10, 0, 500, 0, 0, 100, 50);
  assert.ok(inv.totalHbar > 10);
  assert.ok(Math.abs(inv.skew) < 0.01);
});

test('adds liquidity when LP is below target', () => {
  const inv = inventoryValue(100, 0, 5000, 0, 0, 100, 50);
  const d = chooseAction(inv, 0, { maxLpHbar: 5, minHbar: 5, cooldownActive: false });
  assert.equal(d.action, 'add-liquidity');
});

test('sells sauce when overweight', () => {
  const inv = inventoryValue(0, 0, 100000, 0, 0, 100, 50);
  inv.skew = 0.5;
  const d = chooseAction(inv, 0, { maxLpHbar: 5, minHbar: 5, cooldownActive: false });
  assert.equal(d.action, 'sell-sauce');
});

test('cooldown forces hold', () => {
  const inv = inventoryValue(100, 0, 0, 0, 100, 100, 50);
  const d = chooseAction(inv, 0, { maxLpHbar: 5, minHbar: 5, cooldownActive: true });
  assert.equal(d.action, 'hold');
});
