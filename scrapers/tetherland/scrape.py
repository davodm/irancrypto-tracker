def parse_tetherland(data: Any, coins: list[str]) -> list[dict[str, Any]]:
    rows = data.get("data") if isinstance(data, dict) else None
    if not isinstance(rows, list) or not rows:
        raise RuntimeError("Tetherland: empty currencies")
    out: list[dict[str, Any]] = []
    for item in rows:
        if not isinstance(item, dict) or not item.get("symbol"):
            continue
        symbol = str(item["symbol"]).upper()
        if not coin_allowed(coins, symbol):
            continue
        price = num(item.get("toman_amount"), {"multiply": 10, "decimalPlaces": 8})
        if price <= 0:
            continue
        out.append({
            "currency": "IRR",
            "symbol": symbol,
            "price": price,
            "volume_1d": 0,
            "coin_volume_1d": 0,
            "change_1d": num(item.get("changes_24h", 0), {"decimalPlaces": 2}),
            "source": "tetherland",
        })
    return out

def job_tetherland() -> dict[str, Any]:
    return {"url": "https://service.tetherland.ir/api/v5/currencies"}

def register_tetherland() -> dict[str, Any]:
    return {
        "coin_use": "all",
        "job": job_tetherland,
        "parse": parse_tetherland,
    }
