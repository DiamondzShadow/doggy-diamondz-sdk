// Live tests against the production API (reads only, no key). npm run test:live
import { test } from "node:test";
import assert from "node:assert/strict";
import { DoggyDiamondz, DoggyDiamondzError } from "../dist/esm/index.js";

const dd = new DoggyDiamondz();
const USDC_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const WETH_BASE = "0x4200000000000000000000000000000000000006";

test("baskets and one basket", async () => {
  const { baskets } = await dd.baskets();
  assert.ok(baskets.length > 0);
  const b = await dd.basket(baskets[0].id);
  assert.equal(b.id, baskets[0].id);
  assert.ok(Array.isArray(b.holdings));
});

test("unknown basket is a not_found error", async () => {
  await assert.rejects(dd.basket("NOPE"), (e) => e instanceof DoggyDiamondzError && e.code === "not_found");
});

test("positions for an empty wallet", async () => {
  const p = await dd.positions("0x000000000000000000000000000000000000dEaD");
  assert.equal(typeof p.totalUsd, "number");
});

test("token check", async () => {
  const c = await dd.checkToken(8453, WETH_BASE);
  assert.ok(["verified", "unflagged", "unscanned"].includes(c.status));
});

test("DEX chains, tokens and a quote", async () => {
  assert.ok((await dd.dex.chains()).some((c) => c.chainId === 8453));
  assert.ok((await dd.dex.tokens(8453, "USDC")).some((t) => t.address.toLowerCase() === USDC_BASE.toLowerCase()));
  const q = await dd.dex.quote({ chainId: 8453, tokenIn: USDC_BASE, tokenOut: WETH_BASE, amountIn: 100_000_000n });
  assert.ok(BigInt(q.amountOut) > 0n);
  assert.ok(dd.lastRateLimit.limit != null);
});
