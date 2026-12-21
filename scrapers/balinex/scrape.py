def parse_balinex(rows: list[Any], coins: list[str]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        if row.get("quoteCurrency") != "IRT" or row.get("enabled") is False or not row.get("baseCurrency"):
            continue
        symbol = str(row["baseCurrency"]).upper()
        if not coin_allowed(coins, symbol):
            continue
        price = num(row.get("price"), {"multiply": 10, "decimalPlaces": 8})
        if price <= 0:
            continue
        out.append(
            {
                "currency": "IRR",
                "symbol": symbol,
                "price": price,
                "volume_1d": num(row.get("volume"), {"roundUp": True, "multiply": 10}),
                "coin_volume_1d": num(row.get("volume24h")),
                "change_1d": num(row.get("percentChange24h"), {"decimalPlaces": 2}),
                "source": "balinex",
            }
        )
    return out

def scrape_balinex(coins: list[str]) -> list[dict[str, Any]]:
    body = json.dumps(
        {
            "sortMarkets": "MOST_VOLUME",
            "filterLabels": [],
            "search": "",
            "favorite": False,
            "sort": [],
            "populate": [],
            "query": [],
        }
    ).encode("utf-8")
    all_rows: list[Any] = []
    offset = 0
    while True:
        response = http_request(
            "POST",
            f"https://api.balinex.com/landing/v3/markets/{offset}/500",
            headers={"Content-Type": "application/json"},
            body=body,
            verify_ssl=SSL_VERIFY_EXCHANGE,
        )["json"]
        result = response.get("result") if isinstance(response, dict) else None
        items = result.get("items") if isinstance(result, dict) else None
        if not isinstance(items, list) or not items:
            break
        all_rows.extend(items)
        offset += len(items)
        if offset >= int(result.get("total") or 0):
            break
    if not all_rows:
        raise RuntimeError("Balinex: empty")
    return parse_balinex(all_rows, coins)

def register_balinex() -> dict[str, Any]:
    return {
        "coin_use": "all",
        "scrape": scrape_balinex,
    }
