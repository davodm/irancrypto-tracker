<?php

/** @return list<array<string,mixed>> */
function parse_bit24(array $rows, array $coins): array
{
    $out = [];
    $lu = last_update_now();
    foreach ($rows as $row) {
        if (!is_array($row)) {
            continue;
        }
        $base = $row['base_coin'] ?? [];
        if (($row['quote_coin']['symbol'] ?? '') !== 'IRT' || empty($base['symbol'])) {
            continue;
        }
        $symbol = strtoupper((string) $base['symbol']);
        if (!coin_allowed($coins, $symbol)) {
            continue;
        }
        $info = $row['market_24h_information'] ?? [];
        $last = (float) ($info['last_price'] ?? 0);
        $price = num($last > 0 ? $last : (float) ($row['each_price'] ?? 0), ['multiply' => 10, 'decimalPlaces' => 8]);
        if ($price <= 0) {
            continue;
        }
        $out[] = [
            'currency' => 'IRR',
            'symbol' => $symbol,
            'price' => $price,
            'volume_1d' => num($info['quote_volume'] ?? 0, ['roundUp' => true, 'multiply' => 10]),
            'coin_volume_1d' => num($info['base_volume'] ?? 0),
            'change_1d' => num($info['change_percent'] ?? 0, ['decimalPlaces' => 2]),
            'source' => 'bit24',
            'last_update' => $lu,
        ];
    }
    return $out;
}

/** @return list<array<string,mixed>> */
function scrape_bit24(array $coins): array
{
    $all = [];
    $page = 1;
    $lastPage = 1;
    while ($page <= $lastPage) {
        if (!assert_time_budget(HTTP_TIMEOUT_SEC + 5)) {
            break;
        }
        $response = http_get_json('https://pro.bit24.cash/api/v3/markets', ['per_page' => 100, 'page' => $page]);
        $results = is_array($response) ? ($response['data']['results'] ?? null) : null;
        if (!is_array($results) || $results === []) {
            break;
        }
        foreach ($results as $row) {
            $all[] = $row;
        }
        $lastPage = (int) ($response['data']['last_page'] ?? 1);
        $page++;
    }
    if ($all === []) {
        throw new RuntimeException('Bit24: empty');
    }
    return parse_bit24($all, $coins);
}

function register_bit24(): array
{
    return [
        'coin_use' => 'all',
        'scrape' => 'scrape_bit24',
    ];
}
