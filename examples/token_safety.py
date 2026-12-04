"""python examples/token_safety.py <chainId> <tokenAddress>   (from the repo root)

Checks a token before you touch it: the scam scan's verdict and a live sell-back test.
"""
import sys

sys.path.insert(0, "python")
from doggy_diamondz import DoggyDiamondz  # noqa: E402

chain_id, address = int(sys.argv[1]), sys.argv[2]
c = DoggyDiamondz().check_token(chain_id, address)
print(f"status: {c['status']}")
for r in c["reasons"]:
    print(f"  - {r}")
if c["realAddress"]:
    print(f"the real token is {c['realAddress']}")
s = c["sellCheck"]
if s["checked"]:
    print(f"sell-back: route {'found' if s['routeFound'] else 'NOT found'}, round trip loses {s['roundTripLossPct']}%")
if s["warning"]:
    print("WARNING: hard or costly to sell")
