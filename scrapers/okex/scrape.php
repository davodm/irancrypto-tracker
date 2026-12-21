<?php

/** @return list<array<string,mixed>> */
function parse_okex(mixed $data, array $coins): array
{
    if (!is_array($data) || $data === []) {
        throw new RuntimeException('OKEX: empty');
    }
    $out = [];
    $lu = last_update_now();
    foreach ($data as $row) {
        if (!is_array($row) || empty($row['asset'])) {
            continue;
        }
        if (empty($row['allowBuy']) && empty($row['allowSell'])) {
            continue;
        }
        $symbol = strtoupper((string) $row['asset']);
        if (!coin_allowed($coins, $symbol)) {
            continue;
        }
        $mid = ((float) ($row['buyAmt'] ?? 0) + (float) ($row['sellAmt'] ?? 0)) / 2;
        $price = num($mid, ['multiply' => 10, 'decimalPlaces' => 8]);
        if ($price <= 0) {
            continue;
        }
        $out[] = [
            'currency' => 'IRR',
            'symbol' => $symbol,
            'price' => $price,
            'volume_1d' => 0,
            'coin_volume_1d' => 0,
            'change_1d' => num($row['priceChange'] ?? 0, ['decimalPlaces' => 2]),
            'source' => 'okex',
            'last_update' => $lu,
        ];
    }
    return $out;
}

function job_okex(): array
{
    return ['url' => 'https://azapi.ok-ex.io/api/v1/asset/otc/tickers'];
}

function register_okex(): array
{
    return [
        'coin_use' => 'all',
        'job' => 'job_okex',
        'parse' => 'parse_okex',
    ];
}
