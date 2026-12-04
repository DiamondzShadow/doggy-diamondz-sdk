"""Response shapes of the Doggy Diamondz API v1, as TypedDicts (plain dicts at runtime).

Amounts in a token's smallest unit are strings; convert with int() when you need arithmetic.
"""
from __future__ import annotations

from typing import List, Literal, Optional, TypedDict, Union


class Holding(TypedDict):
    token: str
    symbol: str
    decimals: int
    amount: str
    valueUsd: float
    weightPct: float
    targetPct: Optional[float]


class Basket(TypedDict):
    id: str
    name: str
    chainId: int
    chain: str
    address: str
    url: str
    tvlUsd: float
    sharePriceUsd: Optional[float]
    sinceLaunchPct: Optional[float]
    totalShares: str
    holdings: List[Holding]
    excludedRegions: List[str]


class Position(TypedDict):
    id: str
    name: str
    chainId: int
    chain: str
    address: str
    shares: str
    valueUsd: float
    costUsd: Optional[float]
    earnedUsd: Optional[float]
    earnedPct: Optional[float]
    userMade: bool


class Positions(TypedDict):
    address: str
    updatedAt: int
    totalUsd: float
    costUsd: Optional[float]
    earnedUsd: Optional[float]
    positions: List[Position]
    incomplete: List[str]


class SellCheck(TypedDict):
    checked: bool
    routeFound: Optional[bool]
    roundTripLossPct: Optional[float]
    warning: bool
    note: Optional[str]


class TokenCheck(TypedDict):
    chainId: int
    address: str
    status: Literal["verified", "fake", "copycat", "suspicious", "unflagged", "unscanned"]
    reasons: List[str]
    realAddress: Optional[str]
    verdict: Optional[str]
    scannedAt: Optional[str]
    sellCheck: SellCheck


class DexChain(TypedDict):
    chainId: int
    name: str


class DexToken(TypedDict):
    address: str
    symbol: str
    name: str
    decimals: int
    logo: Optional[str]
    verified: bool
    unverified: bool


class DexQuote(TypedDict):
    chainId: int
    tokenIn: str
    tokenOut: str
    amountIn: str
    amountOut: str
    minimumOut: str
    priceImpactPct: Optional[float]
    gasFeeUsd: Union[float, str, None]
    expiresAt: Union[int, str, None]
    dexFeeBps: Optional[int]
    swapUrl: str


class Tx(TypedDict):
    to: str
    data: str
    value: str


class Approval(TypedDict):
    token: str
    spender: str
    amount: str
    transaction: Tx


class Deposit(TypedDict):
    kind: str
    basket: str
    chainId: int
    token: dict
    amount: str
    fee: dict
    sharesOut: str
    mintFee: dict
    estimatedValueUsd: float
    balanceOk: bool
    approval: Optional[Approval]
    transaction: Tx
    validForSeconds: int


class Withdrawal(TypedDict):
    kind: str
    basket: str
    chainId: int
    token: dict
    shares: str
    fee: dict
    minimumOut: str
    estimatedOut: str
    paidInKind: List[dict]
    paidDirect: List[dict]
    balanceOk: bool
    approval: Optional[Approval]
    transaction: Tx
    validForSeconds: int


class RateLimit(TypedDict):
    limit: Optional[int]
    remaining: Optional[int]
    reset: Optional[int]
