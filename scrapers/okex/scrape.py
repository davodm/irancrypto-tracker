def parse_okex(data: Any, coins: list[str]) -> list[dict[str, Any]]:
    if not isinstance(data, list) or not data:
        raise RuntimeError("OKEX: empty")
    out: list[dict[str, Any]] = []
    for row in data:
        if not isinstance(row, dict) or not row.get("asset"):
            continue
        if not row.get("allowBuy") and not row.get("allowSell"):
            continue
        symbol = str(row["asset"]).upper()
        if not coin_allowed(coins, symbol):
            continue
        mid = (float(row.get("buyAmt") or 0) + float(row.get("sellAmt") or 0)) / 2
        price = num(mid, {"multiply": 10, "decimalPlaces": 8})
        if price <= 0:
            continue
        out.append(
            {
                "currency": "IRR",
                "symbol": symbol,
                "price": price,
                "volume_1d": 0,
                "coin_volume_1d": 0,
                "change_1d": num(row.get("priceChange", 0), {"decimalPlaces": 2}),
                "source": "okex",
            }
        )
    return out

def job_okex() -> dict[str, Any]:
    return {"url": "https://azapi.ok-ex.io/api/v1/asset/otc/tickers"}

def register_okex() -> dict[str, Any]:
    return {
        "coin_use": "all",
        "job": job_okex,
        "parse": parse_okex,
    }
