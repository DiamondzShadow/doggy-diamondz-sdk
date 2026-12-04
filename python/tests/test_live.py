"""Live tests against the production API (reads only, no key). Run with DD_LIVE=1."""
import os
import unittest

from doggy_diamondz import DoggyDiamondz, DoggyDiamondzError

USDC_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"
WETH_BASE = "0x4200000000000000000000000000000000000006"


@unittest.skipUnless(os.environ.get("DD_LIVE"), "set DD_LIVE=1 to run live tests")
class Live(unittest.TestCase):
    dd = DoggyDiamondz()

    def test_baskets(self):
        bs = self.dd.baskets()["baskets"]
        self.assertTrue(bs)
        self.assertEqual(self.dd.basket(bs[0]["id"])["id"], bs[0]["id"])

    def test_not_found(self):
        with self.assertRaises(DoggyDiamondzError) as cm:
            self.dd.basket("NOPE")
        self.assertEqual(cm.exception.code, "not_found")

    def test_positions_and_token_check(self):
        self.assertIsInstance(self.dd.positions("0x000000000000000000000000000000000000dEaD")["totalUsd"], float)
        self.assertIn(self.dd.check_token(8453, WETH_BASE)["status"], {"verified", "unflagged", "unscanned"})

    def test_dex(self):
        self.assertTrue(any(c["chainId"] == 8453 for c in self.dd.dex.chains()))
        self.assertTrue(any(t["address"].lower() == USDC_BASE.lower() for t in self.dd.dex.tokens(8453, "USDC")))
        self.assertGreater(int(self.dd.dex.quote(8453, USDC_BASE, WETH_BASE, 100_000_000)["amountOut"]), 0)


if __name__ == "__main__":
    unittest.main()
