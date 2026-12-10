# Doggy Diamondz SDK

**Live index baskets and a 22-chain DEX, in a few lines of code.**

Doggy Diamondz runs two things on-chain: the **Vault**, a set of index baskets on Arbitrum, Base and Robinhood Chain that hold gold, oil, Bitcoin, tech and yield together, priced by Chainlink and kept on target by an agent that follows published rules; and the **Dex**, a swap router across 22 chains. This SDK puts both in your app.

- **Every number comes from the chain.** Basket values, share prices and holdings are read at request time from the baskets' own Chainlink-priced oracles.
- **No key to start.** Every read works anonymously: baskets, wallet positions, token safety checks, DEX tokens and live swap prices.
- **Partners earn on the flow they bring.** A partner key builds one-step deposits and withdrawals for your users to sign, with your own fee (up to 1%) paid to your wallet in the same transaction, plus a share of the vault's mint fee.
- **Two languages, no dependencies.** TypeScript for Node and the browser; Python for scripts, research and bots.

| | Install |
|---|---|
| TypeScript / JavaScript | `npm install @doggydiamondzvaultz/sdk` |
| Python | `pip install doggy-diamondz` |

## Thirty seconds

```ts
import { DoggyDiamondz } from "@doggydiamondzvaultz/sdk";

const dd = new DoggyDiamondz();

const { baskets } = await dd.baskets();
for (const b of baskets) console.log(`${b.name} on ${b.chain}: $${b.tvlUsd.toFixed(2)}, share $${b.sharePriceUsd?.toFixed(4)}`);

const q = await dd.dex.quote({
  chainId: 8453,
  tokenIn: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", // USDC on Base
  tokenOut: "0x4200000000000000000000000000000000000006", // WETH on Base
  amountIn: 1_000_000_000n, // $1,000
});
console.log(`$1,000 buys ${Number(q.amountOut) / 1e18} WETH right now`);
```

```python
from doggy_diamondz import DoggyDiamondz

dd = DoggyDiamondz()
for b in dd.baskets()["baskets"]:
    print(f'{b["name"]} on {b["chain"]}: ${b["tvlUsd"]:.2f}')

check = dd.check_token(8453, "0x4200000000000000000000000000000000000006")
print(check["status"], check["sellCheck"]["warning"])
```

## What you can call

| | TypeScript | Python |
|---|---|---|
| Every basket | `dd.baskets()` | `dd.baskets()` |
| One basket | `dd.basket("BG1")` | `dd.basket("BG1")` |
| A wallet's positions | `dd.positions(address)` | `dd.positions(address)` |
| Is this token safe? | `dd.checkToken(chainId, address)` | `dd.check_token(chain_id, address)` |
| DEX chains | `dd.dex.chains()` | `dd.dex.chains()` |
| DEX tokens | `dd.dex.tokens(chainId, "USDC")` | `dd.dex.tokens(chain_id, "USDC")` |
| A live swap price | `dd.dex.quote({...})` | `dd.dex.quote(chain_id, token_in, token_out, amount_in)` |
| Build a deposit (partner key) | `dd.partner.deposit("BG1", {...})` | `dd.partner.deposit("BG1", amount, from_)` |
| Build a withdrawal (partner key) | `dd.partner.withdraw("BG1", {...})` | `dd.partner.withdraw("BG1", shares, from_)` |

Errors arrive as `DoggyDiamondzError` with an HTTP `status`, a stable `code` (`not_found`, `rate_limited`, `region_locked`, …) and, on rate limits, `retryAfter` (`retry_after` in Python).

## Limits

Without a key: 60 requests a minute per IP. With a key: the key's own limit, 600 a minute by default. Every client keeps the last response's limits in `lastRateLimit` (`last_rate_limit`).

## Partners

A partner key turns the SDK into a deposit button. `partner.deposit` returns the approval (when one is needed) and a single transaction that takes your fee, buys every token in the basket at live prices, mints the shares to your user and refunds anything left over. Fees are capped at 1% on-chain and recorded with your reference, so every deposit you bring in is credited to you.

Robinhood Chain baskets hold Robinhood Stock Tokens and are not open to US persons; they open for a partner key once the partner confirms it blocks US users.

## Learn more

- [Vault API reference](https://diamondzshadowmovies.gitbook.io/doggy-diamondz/developers/vault-api), with a live Try it for every endpoint
- [Vault litepaper](https://diamondzshadowmovies.gitbook.io/doggy-diamondz/vault-papers/litepaper) and [whitepaper](https://diamondzshadowmovies.gitbook.io/doggy-diamondz/vault-papers/whitepaper)
- [Smart contracts](https://github.com/DiamondzShadow/doggy-diamondz-contracts): baskets, zapper, bonds, oracles, with Foundry tests
- The vault: [vault.diamondz.one](https://vault.diamondz.one) · The DEX: [dex.diamondz.one](https://dex.diamondz.one)
- [OpenAPI 3.1 spec](https://launchpad-api.diamondz.one/v1/openapi.json)

MIT licensed.
