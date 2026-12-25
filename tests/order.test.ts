import test from "node:test";
import assert from "node:assert/strict";
import fixture from "../public/materials/order.json";
import {getOrderView, money, verifyOrder, scenarioFromOrder, type Order} from "../lib/order";
const order = fixture as Order;
test("source amounts and counts", () => {
  assert.equal(verifyOrder(order), true);
  assert.equal(order.totalKopecks, 13178600);
  assert.equal(order.items.length, 10);
  assert.equal(order.processedCount, 9);
  assert.match(money(order.totalKopecks), /131.786/);
});
test("default selection is partial and payable amount is not fabricated", () => {
  const v = getOrderView(order, "matching");
  assert.equal(v.matchedCount, 9);
  assert.equal(v.pendingCount, 1);
  assert.equal(v.totalKopecks, 13178600);
  assert.equal(v.items[9].lineTotalKopecks, null);
  assert.equal(money(v.items[9].lineTotalKopecks), "—");
  assert.equal(v.invoiceAvailable, true);
  assert.equal(v.stage, 1);
  assert.equal(v.payment, "unpaid");
});
test("received state masks all offers and disables invoice", () => {
  const v = getOrderView(order, "accepted");
  assert.equal(v.matchedCount, 0);
  assert.equal(v.pendingCount, 10);
  assert.equal(v.invoiceAvailable, false);
  assert.equal(v.payment, "not-issued");
  assert.ok(v.items.every(item => item.lineTotalKopecks === null));
});
test("final offer excludes only the unresolved row without invented price", () => {
  const v = getOrderView(order, "offered");
  assert.equal(v.pendingCount, 0);
  assert.equal(v.excludedCount, 1);
  assert.equal(v.totalKopecks, 13178600);
  assert.equal(v.action, "confirm");
});
test("payment status can change without altering processing stage or totals", () => {
  const before = getOrderView(order, "confirmed");
  const after = getOrderView(order, "paid");
  assert.equal(before.stage, after.stage);
  assert.equal(before.totalKopecks, after.totalKopecks);
  assert.equal(before.payment, "unpaid");
  assert.equal(after.payment, "paid");
});
test("inconsistent row totals fail rather than rendering wrong numbers", () => {
  const corrupted = structuredClone(order);
  corrupted.items[0].lineTotalKopecks = 0;
  assert.throws(() => verifyOrder(corrupted));
});

test("initial scenario is derived from data and processing stage", () => {
  assert.equal(scenarioFromOrder(order), "matching");
  assert.equal(scenarioFromOrder({...order, processingStage: "confirmed", paymentStatus: "paid"}), "paid");
});
