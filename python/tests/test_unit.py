"""Unit tests against a fake transport: request shape, key header, errors, rate-limit headers. No network."""
import io
import json
import unittest
import urllib.error
from email.message import Message

from doggy_diamondz import DoggyDiamondz, DoggyDiamondzError


def headers(d):
    m = Message()
    for k, v in d.items():
        m[k] = v
    return m


class FakeResp:
    def __init__(self, status, body, hdrs):
        self.status, self.headers, self._b = status, headers(hdrs), body

    def read(self):
        return self._b


def opener(status=200, body=None, hdrs=None, calls=None):
    raw = json.dumps(body).encode() if body is not None else b""
    def f(req, timeout=None):
        if calls is not None:
            calls.append(req)
        if status >= 400:
            raise urllib.error.HTTPError(req.full_url, status, "err", headers(hdrs or {}), io.BytesIO(raw))
        return FakeResp(status, raw, hdrs or {})
    return f


class Unit(unittest.TestCase):
    def test_reads_have_no_key_and_track_limits(self):
        calls = []
        dd = DoggyDiamondz(opener=opener(body={"updatedAt": 1, "baskets": []}, hdrs={"x-ratelimit-limit": "60", "x-ratelimit-remaining": "59", "x-ratelimit-reset": "100"}, calls=calls))
        self.assertEqual(dd.baskets(), {"updatedAt": 1, "baskets": []})
        self.assertEqual(calls[0].full_url, "https://launchpad-api.diamondz.one/v1/baskets")
        self.assertIsNone(calls[0].get_header("X-api-key"))
        self.assertEqual(dd.last_rate_limit, {"limit": 60, "remaining": 59, "reset": 100})

    def test_basket_unwraps(self):
        dd = DoggyDiamondz(opener=opener(body={"updatedAt": 1, "basket": {"id": "BG1"}}))
        self.assertEqual(dd.basket("bg1")["id"], "BG1")

    def test_dex_quote_query(self):
        calls = []
        DoggyDiamondz(opener=opener(body={"amountOut": "1"}, calls=calls)).dex.quote(8453, "0xa", "0xb", 1_000_000_000, slippage_bps=30)
        self.assertIn("/v1/dex/quote?", calls[0].full_url)
        self.assertIn("amountIn=1000000000", calls[0].full_url)
        self.assertIn("slippageBps=30", calls[0].full_url)

    def test_partner_posts_json_with_key(self):
        calls = []
        DoggyDiamondz(api_key="ddv_x", base_url="https://example.test/", opener=opener(body={"kind": "deposit"}, calls=calls)).partner.deposit("BG1", 100_000_000, "0x1", fee_bps=50)
        r = calls[0]
        self.assertEqual(r.full_url, "https://example.test/v1/baskets/BG1/deposit")
        self.assertEqual(r.get_method(), "POST")
        self.assertEqual(r.get_header("X-api-key"), "ddv_x")
        self.assertEqual(json.loads(r.data), {"amount": "100000000", "from": "0x1", "feeBps": 50})

    def test_errors_carry_code_and_retry_after(self):
        dd = DoggyDiamondz(opener=opener(429, {"error": {"code": "rate_limited", "message": "Limit is 60 requests a minute without a key."}}, {"retry-after": "12"}))
        with self.assertRaises(DoggyDiamondzError) as cm:
            dd.baskets()
        self.assertEqual((cm.exception.status, cm.exception.code, cm.exception.retry_after), (429, "rate_limited", 12))

    def test_string_error_body_is_still_our_error(self):
        dd = DoggyDiamondz(opener=opener(500, {"error": "boom"}))
        with self.assertRaises(DoggyDiamondzError) as cm:
            dd.baskets()
        self.assertEqual((cm.exception.status, cm.exception.code, cm.exception.message), (500, "http_error", "boom"))

    def test_non_dict_json_error_body(self):
        dd = DoggyDiamondz(opener=opener(502, ["unexpected"]))
        with self.assertRaises(DoggyDiamondzError) as cm:
            dd.baskets()
        self.assertEqual(cm.exception.code, "http_error")

    def test_default_transport_refuses_redirects(self):
        """A redirect must not be followed (it would carry x-api-key elsewhere); it surfaces as an error."""
        import http.server
        import threading
        seen = {"other": 0}

        class H(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                if self.path.startswith("/v1/"):
                    self.send_response(302)
                    self.send_header("Location", f"http://127.0.0.1:{self.server.server_port}/elsewhere")
                    self.end_headers()
                else:
                    seen["other"] += 1
                    self.send_response(200)
                    self.end_headers()
                    self.wfile.write(b"{}")

            def log_message(self, *a):
                pass

        srv = http.server.HTTPServer(("127.0.0.1", 0), H)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        try:
            dd = DoggyDiamondz(api_key="ddv_secret", base_url=f"http://127.0.0.1:{srv.server_port}")
            with self.assertRaises(DoggyDiamondzError) as cm:
                dd.baskets()
            self.assertEqual(cm.exception.code, "unexpected_redirect")
            self.assertEqual(seen["other"], 0)
        finally:
            srv.shutdown()


if __name__ == "__main__":
    unittest.main()
