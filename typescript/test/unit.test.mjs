// Unit tests against a fake fetch: request shape, key header, errors, rate-limit headers. No network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DoggyDiamondz, DoggyDiamondzError } from "../dist/esm/index.js";

function fakeFetch(status, body, headers = {}) {
  const calls = [];
  const f = async (url, init) => {
    calls.push({ url: String(url), init });
    return new Response(body == null ? "" : JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
  };
  return { f, calls };
}

test("reads send no key and hit the right path", async () => {
  const { f, calls } = fakeFetch(200, { updatedAt: 1, baskets: [] }, { "x-ratelimit-limit": "60", "x-ratelimit-remaining": "59", "x-ratelimit-reset": "100" });
  const dd = new DoggyDiamondz({ fetch: f });
  const r = await dd.baskets();
  assert.deepEqual(r, { updatedAt: 1, baskets: [] });
  assert.equal(calls[0].url, "https://launchpad-api.diamondz.one/v1/baskets");
  assert.equal(calls[0].init.headers["x-api-key"], undefined);
  assert.deepEqual(dd.lastRateLimit, { limit: 60, remaining: 59, reset: 100 });
});

test("basket() unwraps and encodes the id", async () => {
  const { f, calls } = fakeFetch(200, { updatedAt: 1, basket: { id: "BG1" } });
  const b = await new DoggyDiamondz({ fetch: f }).basket("bg1");
  assert.equal(b.id, "BG1");
  assert.ok(calls[0].url.endsWith("/v1/baskets/bg1"));
});

test("dex.quote builds the query, bigint amounts become strings", async () => {
  const { f, calls } = fakeFetch(200, { amountOut: "1" });
  await new DoggyDiamondz({ fetch: f }).dex.quote({ chainId: 8453, tokenIn: "0xa", tokenOut: "0xb", amountIn: 1000000000n, slippageBps: 30 });
  const u = new URL(calls[0].url);
  assert.equal(u.pathname, "/v1/dex/quote");
  assert.equal(u.searchParams.get("amountIn"), "1000000000");
  assert.equal(u.searchParams.get("slippageBps"), "30");
});

test("dex.tokens omits an empty search", async () => {
  const { f, calls } = fakeFetch(200, { tokens: [{ symbol: "USDC" }] });
  const t = await new DoggyDiamondz({ fetch: f }).dex.tokens(8453);
  assert.equal(t[0].symbol, "USDC");
  assert.equal(new URL(calls[0].url).searchParams.has("q"), false);
});

test("partner calls POST JSON with the key", async () => {
  const { f, calls } = fakeFetch(200, { kind: "deposit" });
  await new DoggyDiamondz({ fetch: f, apiKey: "ddv_x", baseUrl: "https://example.test/" }).partner.deposit("BG1", { amount: "100000000", from: "0x1", feeBps: 50 });
  assert.equal(calls[0].url, "https://example.test/v1/baskets/BG1/deposit");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.headers["x-api-key"], "ddv_x");
  assert.deepEqual(JSON.parse(calls[0].init.body), { amount: "100000000", from: "0x1", feeBps: 50 });
});

test("API errors become DoggyDiamondzError with code and Retry-After", async () => {
  const { f } = fakeFetch(429, { error: { code: "rate_limited", message: "Limit is 60 requests a minute without a key." } }, { "retry-after": "12" });
  await assert.rejects(new DoggyDiamondz({ fetch: f }).baskets(), (e) => e instanceof DoggyDiamondzError && e.status === 429 && e.code === "rate_limited" && e.retryAfter === 12);
});

test("non-JSON failures still give a status", async () => {
  const f = async () => new Response("bad gateway", { status: 502 });
  await assert.rejects(new DoggyDiamondz({ fetch: f }).baskets(), (e) => e instanceof DoggyDiamondzError && e.status === 502 && e.code === "http_error");
});

test("a body that stalls ends as a timeout, not a hang", async () => {
  const f = async (_url, init) =>
    new Response(new ReadableStream({ start() { /* never enqueues, never closes */ } }), { status: 200, headers: { "content-type": "application/json" } });
  const t0 = Date.now();
  await assert.rejects(new DoggyDiamondz({ fetch: f, timeoutMs: 150 }).baskets(), (e) => e instanceof DoggyDiamondzError && e.code === "timeout");
  assert.ok(Date.now() - t0 < 2000);
});

test("requests refuse redirects (an API key is never re-sent elsewhere)", async () => {
  const { f, calls } = fakeFetch(200, { updatedAt: 1, baskets: [] });
  await new DoggyDiamondz({ fetch: f, apiKey: "ddv_x" }).baskets();
  assert.equal(calls[0].init.redirect, "error");
});
