# doggy-diamondz

Python SDK for the Doggy Diamondz API: live index baskets on Arbitrum, Base and Robinhood Chain, wallet positions, token safety checks, and prices on a 22-chain DEX. Every read works without a key. Partner keys build one-step deposits and withdrawals with your own fee.

```bash
pip install doggy-diamondz
```

```python
from doggy_diamondz import DoggyDiamondz

dd = DoggyDiamondz()  # reads need no key
baskets = dd.baskets()["baskets"]
me = dd.positions("0xYourWallet")
safe = dd.check_token(8453, "0x4200000000000000000000000000000000000006")
price = dd.dex.quote(8453, "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", "0x4200000000000000000000000000000000000006", 1_000_000_000)

# Partners: build a deposit for your user to sign, with your 0.5% fee
partner = DoggyDiamondz(api_key="ddv_your_key")
dep = partner.partner.deposit("BG1", 100_000_000, "0xUsersWallet", fee_bps=50, ref="order-1042")
```

Python 3.9+, standard library only, typed (TypedDict responses). Errors are `DoggyDiamondzError` with `status`, `code` and `retry_after`.

Full guide: https://github.com/DiamondzShadow/doggy-diamondz-sdk · Reference: https://diamondzshadowmovies.gitbook.io/doggy-diamondz/developers/vault-api
