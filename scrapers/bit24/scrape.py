def parse_bit24(rows: list[Any], coins: list[str]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        base = row.get("base_coin") or {}
        if (row.get("quote_coin") or {}).get("symbol") != "IRT" or not base.get("symbol"):
            continue
        symbol = str(base["symbol"]).upper()
        if not coin_allowed(coins, symbol):
            continue
        info = row.get("market_24h_information") or {}
        price = num(
            float(info.get("last_price") or 0) or float(row.get("each_price") or 0),
            {"multiply": 10, "decimalPlaces": 8},
        )
        if price <= 0:
            continue
        out.append(
            {
                "currency": "IRR",
                "symbol": symbol,
                "price": price,
                "volume_1d": num(info.get("quote_volume", 0), {"roundUp": True, "multiply": 10}),
                "coin_volume_1d": num(info.get("base_volume", 0)),
                "change_1d": num(info.get("change_percent", 0), {"decimalPlaces": 2}),
                "source": "bit24",
            }
        )
    return out

def scrape_bit24(coins: list[str]) -> list[dict[str, Any]]:
    all_rows: list[Any] = []
    page = 1
    last_page = 1
    while page <= last_page:
        response = http_get_json(
            "https://pro.bit24.cash/api/v3/markets", {"per_page": 100, "page": page}
        )
        data = response.get("data") if isinstance(response, dict) else None
        results = data.get("results") if isinstance(data, dict) else None
        if not isinstance(results, list) or not results:
            break
        all_rows.extend(results)
        last_page = int(data.get("last_page") or 1)
        page += 1
    if not all_rows:
        raise RuntimeError("Bit24: empty")
    return parse_bit24(all_rows, coins)

def register_bit24() -> dict[str, Any]:
    return {
        "coin_use": "all",
        "scrape": scrape_bit24,
    }
