<?php

/** @return list<array<string,mixed>> */
function parse_tetherland(mixed $data, array $coins): array
{
    $rows = is_array($data) ? ($data['data'] ?? null) : null;
    if (!is_array($rows) || $rows === []) {
        throw new RuntimeException('Tetherland: empty currencies');
    }
    $out = [];
    $lu = last_update_now();
    foreach ($rows as $item) {
        if (!is_array($item) || empty($item['symbol'])) {
            continue;
        }
        $symbol = strtoupper((string) $item['symbol']);
        if (!coin_allowed($coins, $symbol)) {
            continue;
        }
        $price = num($item['toman_amount'] ?? null, ['multiply' => 10, 'decimalPlaces' => 8]);
        if ($price <= 0) {
            continue;
        }
        $out[] = [
            'currency' => 'IRR',
            'symbol' => $symbol,
            'price' => $price,
            'volume_1d' => 0,
            'coin_volume_1d' => 0,
            'change_1d' => num($item['changes_24h'] ?? 0, ['decimalPlaces' => 2]),
            'source' => 'tetherland',
            'last_update' => $lu,
        ];
    }
    return $out;
}

function job_tetherland(): array
{
    return [
        'url' => 'https://service.tetherland.ir/api/v5/currencies',
    ];
}

function register_tetherland(): array
{
    return [
        'coin_use' => 'all',
        'job' => 'job_tetherland',
        'parse' => 'parse_tetherland',
    ];
}
