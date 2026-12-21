<?php

/** @return list<array<string,mixed>> */
function parse_balinex(array $rows, array $coins): array
{
    $out = [];
    $lu = last_update_now();
    foreach ($rows as $row) {
        if (!is_array($row)) {
            continue;
        }
        if (($row['quoteCurrency'] ?? '') !== 'IRT' || ($row['enabled'] ?? true) === false || empty($row['baseCurrency'])) {
            continue;
        }
        $symbol = strtoupper((string) $row['baseCurrency']);
        if (!coin_allowed($coins, $symbol)) {
            continue;
        }
        $price = num($row['price'] ?? null, ['multiply' => 10, 'decimalPlaces' => 8]);
        if ($price <= 0) {
            continue;
        }
        $out[] = [
            'currency' => 'IRR',
            'symbol' => $symbol,
            'price' => $price,
            'volume_1d' => num($row['volume'] ?? null, ['roundUp' => true, 'multiply' => 10]),
            'coin_volume_1d' => num($row['volume24h'] ?? null),
            'change_1d' => num($row['percentChange24h'] ?? null, ['decimalPlaces' => 2]),
            'source' => 'balinex',
            'last_update' => $lu,
        ];
    }
    return $out;
}

/** @return list<array<string,mixed>> */
function scrape_balinex(array $coins): array
{
    $body = json_encode([
        'sortMarkets' => 'MOST_VOLUME',
        'filterLabels' => [],
        'search' => '',
        'favorite' => false,
        'sort' => [],
        'populate' => [],
        'query' => [],
    ]);
    $all = [];
    $offset = 0;
    while (true) {
        if (!assert_time_budget(HTTP_TIMEOUT_SEC + 5)) {
            break;
        }
        $response = http_request(
            'POST',
            "https://api.balinex.com/landing/v3/markets/{$offset}/500",
            [],
            ['Content-Type' => 'application/json'],
            $body,
        )['json'];
        $items = is_array($response) ? ($response['result']['items'] ?? null) : null;
        if (!is_array($items) || $items === []) {
            break;
        }
        foreach ($items as $row) {
            $all[] = $row;
        }
        $offset += count($items);
        if ($offset >= (int) ($response['result']['total'] ?? 0)) {
            break;
        }
    }
    if ($all === []) {
        throw new RuntimeException('Balinex: empty');
    }
    return parse_balinex($all, $coins);
}

function register_balinex(): array
{
    return [
        'coin_use' => 'all',
        'scrape' => 'scrape_balinex',
    ];
}
