"""Doggy Diamondz SDK: the Doggy Diamondz API in a few calls.

Reads need no key. Partner keys also build deposit and withdrawal transactions for your users to sign.

    from doggy_diamondz import DoggyDiamondz
    dd = DoggyDiamondz()
    for b in dd.baskets()["baskets"]:
        print(b["name"], b["tvlUsd"], b["sharePriceUsd"])
"""
from __future__ import annotations

import json
import socket
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable, Dict, List, Optional, Union

from .types import (  # noqa: F401  (re-exported for type hints)
    Basket,
    Deposit,
    DexChain,
    DexQuote,
    DexToken,
    Positions,
    RateLimit,
    TokenCheck,
    Withdrawal,
)

__version__ = "1.2.2"
__all__ = ["DoggyDiamondz", "DoggyDiamondzError", "DEFAULT_BASE_URL", "__version__"]

DEFAULT_BASE_URL = "https://launchpad-api.diamondz.one"


class DoggyDiamondzError(Exception):
    """Any error the API returns, with its machine-readable code ("not_found", "rate_limited", "region_locked", ...)."""

    def __init__(self, status: int, code: str, message: str, retry_after: Optional[int] = None):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.retry_after = retry_after

    def __repr__(self) -> str:
        return f"DoggyDiamondzError(status={self.status}, code={self.code!r}, message={self.message!r})"


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    """Refuse redirects: urllib would re-send our headers, including x-api-key, to the new location.
    The API never redirects, so a redirect surfaces as an error instead of being followed."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):  # noqa: D401
        return None


_default_open = urllib.request.build_opener(_NoRedirect).open


def _num(v: Optional[str]) -> Optional[int]:
    try:
        return int(v) if v not in (None, "") else None
    except ValueError:
        return None


class _Dex:
    def __init__(self, c: "DoggyDiamondz"):
        self._c = c

    def chains(self) -> List[DexChain]:
        """The chains the Doggy Diamondz Dex swaps on."""
        return self._c._req("GET", "/v1/dex/chains")["chains"]

    def tokens(self, chain_id: int, q: Optional[str] = None) -> List[DexToken]:
        """The DEX token list for a chain; search by name, symbol or address."""
        return self._c._req("GET", "/v1/dex/tokens", {"chainId": chain_id, "q": q})["tokens"]

    def quote(self, chain_id: int, token_in: str, token_out: str, amount_in: Union[int, str], slippage_bps: Optional[int] = None) -> DexQuote:
        """A live swap price on the DEX, its fee included. A price only: no wallet, no transaction."""
        return self._c._req(
            "GET",
            "/v1/dex/quote",
            {"chainId": chain_id, "tokenIn": token_in, "tokenOut": token_out, "amountIn": str(amount_in), "slippageBps": slippage_bps},
        )


class _Partner:
    def __init__(self, c: "DoggyDiamondz"):
        self._c = c

    def deposit(self, basket_id: str, amount: Union[int, str], from_: str, receiver: Optional[str] = None,
                fee_bps: Optional[int] = None, ref: Optional[str] = None) -> Deposit:
        """Build a one-step deposit (and its approval) for your user to sign. Needs a partner key.

        amount: dollars in the token's smallest unit (6 decimals): 100_000_000 is $100.
        """
        body = {"amount": str(amount), "from": from_, "receiver": receiver, "feeBps": fee_bps, "ref": ref}
        return self._c._req("POST", f"/v1/baskets/{urllib.parse.quote(basket_id)}/deposit", body={k: v for k, v in body.items() if v is not None})

    def withdraw(self, basket_id: str, shares: Union[int, str], from_: str, receiver: Optional[str] = None,
                 fee_bps: Optional[int] = None, ref: Optional[str] = None) -> Withdrawal:
        """Build a one-step withdrawal to dollars (and its approval). Needs a partner key. shares: 18 decimals."""
        body = {"shares": str(shares), "from": from_, "receiver": receiver, "feeBps": fee_bps, "ref": ref}
        return self._c._req("POST", f"/v1/baskets/{urllib.parse.quote(basket_id)}/withdraw", body={k: v for k, v in body.items() if v is not None})


class DoggyDiamondz:
    """Client for the Doggy Diamondz API.

    api_key: a partner or high-limit key; not needed for reads.
    base_url: defaults to the production API.
    timeout: seconds before a request gives up (default 30).
    opener: a callable like urllib.request.urlopen, for tests or custom transports. The default refuses redirects,
        so an API key is never re-sent to another location.
    """

    def __init__(self, api_key: Optional[str] = None, base_url: str = DEFAULT_BASE_URL, timeout: float = 30.0,
                 opener: Optional[Callable[..., Any]] = None):
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.timeout = timeout
        self._open = opener or _default_open
        self.last_rate_limit: RateLimit = {"limit": None, "remaining": None, "reset": None}
        self.dex = _Dex(self)
        self.partner = _Partner(self)

    def _req(self, method: str, path: str, query: Optional[Dict[str, Any]] = None, body: Optional[Dict[str, Any]] = None) -> Any:
        q = {k: v for k, v in (query or {}).items() if v is not None}
        url = self.base_url + path + (("?" + urllib.parse.urlencode(q)) if q else "")
        headers = {"accept": "application/json", "user-agent": f"doggy-diamondz-python/{__version__}"}
        if self.api_key:
            headers["x-api-key"] = self.api_key
        data = None
        if body is not None:
            headers["content-type"] = "application/json"
            data = json.dumps(body).encode()
        req = urllib.request.Request(url, data=data, method=method, headers=headers)
        try:
            resp = self._open(req, timeout=self.timeout)
            status, hdrs, raw = resp.status, resp.headers, resp.read()
        except urllib.error.HTTPError as e:
            status, hdrs, raw = e.code, e.headers, e.read()
        except (urllib.error.URLError, socket.timeout, TimeoutError) as e:
            reason = getattr(e, "reason", e)
            code = "timeout" if isinstance(reason, (socket.timeout, TimeoutError)) else "network_error"
            raise DoggyDiamondzError(0, code, str(reason)) from None
        self.last_rate_limit = {
            "limit": _num(hdrs.get("x-ratelimit-limit")),
            "remaining": _num(hdrs.get("x-ratelimit-remaining")),
            "reset": _num(hdrs.get("x-ratelimit-reset")),
        }
        try:
            payload = json.loads(raw) if raw else None
        except ValueError:
            payload = None
        if status >= 300:  # 3xx: a refused redirect (see _NoRedirect) is an error too
            err = payload.get("error") if isinstance(payload, dict) else None
            if isinstance(err, dict):
                code, message = str(err.get("code", "http_error")), str(err.get("message", f"HTTP {status}"))
            elif isinstance(err, str):
                code, message = "http_error", err
            else:
                code, message = "http_error", f"HTTP {status}"
            if 300 <= status < 400:
                code, message = "unexpected_redirect", f"The API answered with a redirect (HTTP {status}); it was not followed."
            raise DoggyDiamondzError(status, code, message, _num(hdrs.get("retry-after")))
        return payload

    # ---------- baskets ----------

    def baskets(self) -> Dict[str, Any]:
        """Every managed basket on Arbitrum, Base and Robinhood Chain: {"updatedAt", "baskets": [Basket, ...]}."""
        return self._req("GET", "/v1/baskets")

    def basket(self, basket_id: str) -> Basket:
        """One basket by id ("G1", "BG1", "S1", ...), any case."""
        return self._req("GET", f"/v1/baskets/{urllib.parse.quote(basket_id)}")["basket"]

    # ---------- wallets ----------

    def positions(self, address: str) -> Positions:
        """A wallet's shares in every basket, valued at the live share price."""
        return self._req("GET", f"/v1/wallets/{urllib.parse.quote(address)}/positions")

    # ---------- tokens ----------

    def check_token(self, chain_id: int, address: str) -> TokenCheck:
        """The scam scan's verdict for a token plus a sell-back check."""
        return self._req("GET", f"/v1/tokens/{int(chain_id)}/{urllib.parse.quote(address)}/check")
