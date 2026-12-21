def parse_abantether(data: Any, coins: list[str]) -> list[dict[str, Any]]:
    rows = data.get("data") if isinstance(data, dict) else None
    if not isinstance(rows, list) or not rows:
        raise RuntimeError("AbanTether: empty")
    out: list[dict[str, Any]] = []
    for row in rows:
        if not isinstance(row, dict) or not row.get("symbol"):
            continue
        if row.get("coin_type") != "COIN" or not row.get("is_active"):
            continue
        symbol = str(row["symbol"]).upper()
        if not coin_allowed(coins, symbol):
            continue
        mid = (float(row.get("price_buy") or 0) + float(row.get("price_sell") or 0)) / 2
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
                "change_1d": num(row.get("percent_change_24h", 0), {"decimalPlaces": 2}),
                "source": "abantether",
            }
        )
    return out

def job_abantether() -> dict[str, Any]:
    return {"url": "https://api.abantether.ir/api/v2/manager/coins"}

def register_abantether() -> dict[str, Any]:
    return {
        "coin_use": "all",
        "job": job_abantether,
        "parse": parse_abantether,
    }
