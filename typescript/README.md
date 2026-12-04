# @doggydiamondzvaultz/sdk

TypeScript SDK for the Doggy Diamondz API: live index baskets on Arbitrum, Base and Robinhood Chain, wallet positions, token safety checks, and prices on a 22-chain DEX. Every read works without a key. Partner keys build one-step deposits and withdrawals with your own fee.

```bash
npm install @doggydiamondzvaultz/sdk
```

```ts
import { DoggyDiamondz } from "@doggydiamondzvaultz/sdk";

const dd = new DoggyDiamondz(); // reads need no key
const { baskets } = await dd.baskets();
const me = await dd.positions("0xYourWallet");
const safe = await dd.checkToken(8453, "0x4200000000000000000000000000000000000006");
const price = await dd.dex.quote({
  chainId: 8453,
  tokenIn: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", // USDC
  tokenOut: "0x4200000000000000000000000000000000000006", // WETH
  amountIn: 1_000_000_000n, // $1,000
});

// Partners: build a deposit for your user to sign, with your 0.5% fee
const partner = new DoggyDiamondz({ apiKey: process.env.DD_API_KEY });
const dep = await partner.partner.deposit("BG1", { amount: "100000000", from: user, feeBps: 50, ref: "order-1042" });
// send dep.approval?.transaction (if present), then dep.transaction, within dep.validForSeconds
```

Works in Node 18+ and browsers (uses `fetch`), ships ES module and CommonJS builds with full types, and has no dependencies. Errors are `DoggyDiamondzError` with `status`, `code` and `retryAfter`.

Full guide: https://github.com/DiamondzShadow/doggy-diamondz-sdk · Reference: https://diamondzshadowmovies.gitbook.io/doggy-diamondz/developers/vault-api
