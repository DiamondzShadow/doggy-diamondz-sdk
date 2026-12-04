// Response shapes of the Doggy Diamondz API v1 (https://launchpad-api.diamondz.one/v1/openapi.json).
// Amounts in a token's smallest unit are strings: they can exceed what a JavaScript number holds exactly.

export interface Holding {
  token: string;
  symbol: string;
  decimals: number;
  /** Raw amount held by the basket, in the token's smallest unit. */
  amount: string;
  valueUsd: number;
  /** Share of the basket's value right now, 0–100. */
  weightPct: number;
  /** The weight the basket rebalances toward, 0–100; null until its first rebalance. */
  targetPct: number | null;
}

export interface Basket {
  id: string;
  name: string;
  chainId: number;
  chain: string;
  address: string;
  /** The basket's page on the vault site. */
  url: string;
  tvlUsd: number;
  /** Value of one share; null before the first deposit. Every basket launched at $1.00. */
  sharePriceUsd: number | null;
  /** Share price change since launch, in percent. */
  sinceLaunchPct: number | null;
  /** Shares outstanding (18 decimals). */
  totalShares: string;
  holdings: Holding[];
  /** ISO country codes the basket is not open to (Robinhood Chain baskets list "US"). */
  excludedRegions: string[];
}

export interface Position {
  id: string;
  name: string;
  chainId: number;
  chain: string;
  address: string;
  shares: string;
  valueUsd: number;
  costUsd: number | null;
  earnedUsd: number | null;
  earnedPct: number | null;
  /** A basket someone built with the basket maker on Base. */
  userMade: boolean;
}

export interface Positions {
  address: string;
  updatedAt: number;
  totalUsd: number;
  costUsd: number | null;
  earnedUsd: number | null;
  positions: Position[];
  /** Baskets whose chain read failed on this request; ask again to fill them in. */
  incomplete: string[];
}

export type TokenStatus = "verified" | "fake" | "copycat" | "suspicious" | "unflagged" | "unscanned";

export interface TokenCheck {
  chainId: number;
  address: string;
  status: TokenStatus;
  reasons: string[];
  /** For a copycat: the real token's address. */
  realAddress: string | null;
  verdict: string | null;
  scannedAt: string | null;
  sellCheck: {
    checked: boolean;
    routeFound: boolean | null;
    roundTripLossPct: number | null;
    /** No route sells it back, or the round trip loses more than 15%. */
    warning: boolean;
    note: string | null;
  };
}

export interface DexChain {
  chainId: number;
  name: string;
}

export interface DexToken {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  logo: string | null;
  verified: boolean;
  /** Shown only because its exact address was searched; treat with care. */
  unverified: boolean;
}

export interface DexQuote {
  chainId: number;
  tokenIn: string;
  tokenOut: string;
  amountIn: string;
  /** Expected output in tokenOut's smallest unit, after the DEX fee. */
  amountOut: string;
  minimumOut: string;
  priceImpactPct: number | null;
  gasFeeUsd: number | string | null;
  expiresAt: number | string | null;
  /** The Doggy Diamondz Dex fee included in the price, in basis points. */
  dexFeeBps: number | null;
  swapUrl: string;
}

export interface Tx {
  to: string;
  data: string;
  value: string;
}

export interface Approval {
  token: string;
  spender: string;
  amount: string;
  transaction: Tx;
}

export interface PartnerFee {
  bps: number;
  amount: string;
  /** Withdrawals: the fee on minimumOut's payout, the least it can be. */
  minimum?: string;
  recipient: string;
  ref: string;
}

export interface DepositRequest {
  /** Dollars to deposit in the token's smallest unit (6 decimals): "100000000" is $100. */
  amount: string;
  /** The wallet that signs and pays; leftovers are refunded to it. */
  from: string;
  /** Who receives the shares. Defaults to `from`. */
  receiver?: string;
  /** Your fee in basis points, up to your key's limit (at most 100). */
  feeBps?: number;
  /** Your own reference, recorded on-chain: up to 31 characters or a 0x-prefixed 32-byte hex value. */
  ref?: string;
}

export interface WithdrawRequest {
  /** Shares to cash out (18 decimals). */
  shares: string;
  from: string;
  receiver?: string;
  feeBps?: number;
  ref?: string;
}

export interface Deposit {
  kind: "deposit";
  basket: string;
  chainId: number;
  token: { address: string; symbol: string; decimals: number };
  amount: string;
  fee: PartnerFee;
  /** Shares the receiver gets, after the basket's mint fee. */
  sharesOut: string;
  mintFee: { bps: number; shares: string };
  estimatedValueUsd: number;
  /** Whether `from` holds enough of the token right now. */
  balanceOk: boolean;
  /** Send first, unless null. */
  approval: Approval | null;
  transaction: Tx;
  /** Send within this many seconds of building: the routes inside are live quotes. */
  validForSeconds: number;
}

export interface Withdrawal {
  kind: "withdraw";
  basket: string;
  chainId: number;
  token: { address: string; symbol: string; decimals: number };
  shares: string;
  fee: PartnerFee;
  /** The least the receiver gets, after the fee; the transaction reverts below it. */
  minimumOut: string;
  estimatedOut: string;
  /** Tokens with no sale route right now, paid back as themselves. */
  paidInKind: { token: string; symbol: string; amount: string }[];
  paidDirect: { token: string; symbol: string; amount: string }[];
  balanceOk: boolean;
  approval: Approval | null;
  transaction: Tx;
  validForSeconds: number;
}

export interface RateLimit {
  limit: number | null;
  remaining: number | null;
  /** Unix seconds when the current minute ends. */
  reset: number | null;
}
