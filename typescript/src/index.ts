// Doggy Diamondz SDK: the Doggy Diamondz API in a few typed calls.
// Reads need no key. Partner keys also build deposit and withdrawal transactions for your users to sign.
import type {
  Basket, Deposit, DepositRequest, DexChain, DexQuote, DexToken, Positions, RateLimit, TokenCheck, Withdrawal, WithdrawRequest,
} from "./types.js";

export * from "./types.js";

export const DEFAULT_BASE_URL = "https://launchpad-api.diamondz.one";

export interface ClientOptions {
  /** A partner or high-limit key. Not needed for reads. */
  apiKey?: string;
  /** Defaults to the production API. */
  baseUrl?: string;
  /** A fetch implementation; defaults to the global fetch (Node 18+, browsers). */
  fetch?: typeof fetch;
  /** Abort a request after this many milliseconds (default 30 000). */
  timeoutMs?: number;
}

/** Any error the API returns, with its machine-readable code ("not_found", "rate_limited", "region_locked", …). */
export class DoggyDiamondzError extends Error {
  readonly status: number;
  readonly code: string;
  /** Seconds to wait, when the API sent Retry-After (rate limits). */
  readonly retryAfter: number | null;
  constructor(status: number, code: string, message: string, retryAfter: number | null = null) {
    super(message);
    this.name = "DoggyDiamondzError";
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

const num = (v: string | null) => (v == null || v === "" ? null : Number(v));

export class DoggyDiamondz {
  private readonly base: string;
  private readonly key?: string;
  private readonly f: typeof fetch;
  private readonly timeoutMs: number;
  /** Rate-limit headers from the most recent response. */
  lastRateLimit: RateLimit = { limit: null, remaining: null, reset: null };

  constructor(opts: ClientOptions = {}) {
    this.base = (opts.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.key = opts.apiKey;
    const f = opts.fetch ?? globalThis.fetch;
    if (!f) throw new Error("No fetch available: pass one in ClientOptions.fetch (Node 18+ has it built in).");
    this.f = f.bind(globalThis);
    this.timeoutMs = opts.timeoutMs ?? 30_000;
  }

  private async req<T>(method: "GET" | "POST", path: string, query?: Record<string, string | number | undefined>, body?: unknown): Promise<T> {
    const url = new URL(this.base + path);
    for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined) url.searchParams.set(k, String(v));
    const headers: Record<string, string> = { accept: "application/json" };
    if (this.key) headers["x-api-key"] = this.key;
    if (body !== undefined) headers["content-type"] = "application/json";
    // The timeout covers the whole exchange, body included: a response that stalls mid-body still ends as a timeout.
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), this.timeoutMs);
    const failed = (e: any) =>
      ctl.signal.aborted || e?.name === "AbortError"
        ? new DoggyDiamondzError(0, "timeout", `No complete answer within ${this.timeoutMs} ms.`)
        : new DoggyDiamondzError(0, "network_error", String(e?.message ?? e));
    let res: Response;
    let text: string;
    try {
      res = await this.f(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal, redirect: "error" });
      this.lastRateLimit = { limit: num(res.headers.get("x-ratelimit-limit")), remaining: num(res.headers.get("x-ratelimit-remaining")), reset: num(res.headers.get("x-ratelimit-reset")) };
      text = await Promise.race([
        res.text(),
        new Promise<never>((_, reject) => ctl.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })), { once: true })),
      ]);
    } catch (e: any) {
      throw failed(e);
    } finally {
      clearTimeout(timer);
    }
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      /* not JSON */
    }
    if (!res.ok) {
      const e = json?.error;
      throw new DoggyDiamondzError(res.status, e?.code ?? "http_error", e?.message ?? `HTTP ${res.status}`, num(res.headers.get("retry-after")));
    }
    return json as T;
  }

  // ---------- baskets ----------

  /** Every managed basket on Arbitrum, Base and Robinhood Chain: value, share price, holdings. */
  async baskets(): Promise<{ updatedAt: number; baskets: Basket[] }> {
    return this.req("GET", "/v1/baskets");
  }

  /** One basket by id ("G1", "BG1", "S1", …), any case. */
  async basket(id: string): Promise<Basket> {
    return (await this.req<{ basket: Basket }>("GET", `/v1/baskets/${encodeURIComponent(id)}`)).basket;
  }

  // ---------- wallets ----------

  /** A wallet's shares in every basket, valued at the live share price. */
  async positions(address: string): Promise<Positions> {
    return this.req("GET", `/v1/wallets/${encodeURIComponent(address)}/positions`);
  }

  // ---------- tokens ----------

  /** The scam scan's verdict for a token plus a sell-back check. */
  async checkToken(chainId: number, address: string): Promise<TokenCheck> {
    return this.req("GET", `/v1/tokens/${chainId}/${encodeURIComponent(address)}/check`);
  }

  // ---------- DEX ----------

  readonly dex = {
    /** The chains the Doggy Diamondz Dex swaps on. */
    chains: async (): Promise<DexChain[]> => (await this.req<{ chains: DexChain[] }>("GET", "/v1/dex/chains")).chains,
    /** The DEX token list for a chain; search by name, symbol or address. */
    tokens: async (chainId: number, q?: string): Promise<DexToken[]> =>
      (await this.req<{ tokens: DexToken[] }>("GET", "/v1/dex/tokens", { chainId, q })).tokens,
    /** A live swap price on the DEX, its fee included. A price only: no wallet, no transaction. */
    quote: async (p: { chainId: number; tokenIn: string; tokenOut: string; amountIn: string | bigint; slippageBps?: number }): Promise<DexQuote> =>
      this.req("GET", "/v1/dex/quote", { chainId: p.chainId, tokenIn: p.tokenIn, tokenOut: p.tokenOut, amountIn: String(p.amountIn), slippageBps: p.slippageBps }),
  };

  // ---------- partners ----------

  readonly partner = {
    /** Build a one-step deposit (and its approval) for your user to sign. Needs a partner key. */
    deposit: async (basketId: string, r: DepositRequest): Promise<Deposit> => this.req("POST", `/v1/baskets/${encodeURIComponent(basketId)}/deposit`, undefined, r),
    /** Build a one-step withdrawal to dollars (and its approval). Needs a partner key. */
    withdraw: async (basketId: string, r: WithdrawRequest): Promise<Withdrawal> => this.req("POST", `/v1/baskets/${encodeURIComponent(basketId)}/withdraw`, undefined, r),
  };
}

export default DoggyDiamondz;
