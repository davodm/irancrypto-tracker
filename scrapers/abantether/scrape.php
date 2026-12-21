<?php

/** @return list<array<string,mixed>> */
function parse_abantether(mixed $data, array $coins): array
{
    $rows = is_array($data) ? ($data['data'] ?? null) : null;
    if (!is_array($rows) || $rows === []) {
        throw new RuntimeException('AbanTether: empty');
    }
    $out = [];
    $lu = last_update_now();
    foreach ($rows as $row) {
        if (!is_array($row) || empty($row['symbol'])) {
            continue;
        }
        if (($row['coin_type'] ?? '') !== 'COIN' || empty($row['is_active'])) {
            continue;
        }
        $symbol = strtoupper((string) $row['symbol']);
        if (!coin_allowed($coins, $symbol)) {
            continue;
        }
        $mid = ((float) ($row['price_buy'] ?? 0) + (float) ($row['price_sell'] ?? 0)) / 2;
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
            'change_1d' => num($row['percent_change_24h'] ?? 0, ['decimalPlaces' => 2]),
            'source' => 'abantether',
            'last_update' => $lu,
        ];
    }
    return $out;
}

function job_abantether(): array
{
    return ['url' => 'https://api.abantether.ir/api/v2/manager/coins'];
}

function register_abantether(): array
{
    return [
        'coin_use' => 'all',
        'job' => 'job_abantether',
        'parse' => 'parse_abantether',
    ];
}
