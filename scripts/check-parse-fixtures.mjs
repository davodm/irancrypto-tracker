#!/usr/bin/env node
import { spawnSync } from "node:child_process";
/**
 * Golden parse fixtures across JS helpers + PHP + Python:
 * bitpin / ariomex / nobitex row filters, and Toman→Rial unit handling for
 * ompfinex (already Rial) / bidarz / sarmayex (Toman, ×10).
 * Run: node scripts/check-parse-fixtures.mjs
 * PHP/Python are skipped locally if the binary is missing; CI always has them.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import num from "../runtime/js/num.js";
import { JSONizeResponse } from "../runtime/js/request.js";
import { parseAbantether } from "../scrapers/abantether/scrape.js";
import { parseBalinex } from "../scrapers/balinex/scrape.js";
import { parsePage as parseBidarzPage } from "../scrapers/bidarz/scrape.js";
import { parseBit24 } from "../scrapers/bit24/scrape.js";
import { parseOkex } from "../scrapers/okex/scrape.js";
import { parseMarkets as parseOmpfinexMarkets } from "../scrapers/ompfinex/scrape.js";
import { processList as parseSarmayexList } from "../scrapers/sarmayex/scrape.js";
import { processList as parseTetherlandList } from "../scrapers/tetherland/scrape.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fixtures = path.join(root, "fixtures/parse");
const requireAll = Boolean(process.env.CI || process.env.REQUIRE_ALL_RUNTIMES);

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(fixtures, name), "utf8"));
}

function readText(name) {
  return fs.readFileSync(path.join(fixtures, name), "utf8");
}

/** Expected Rial values shared by all three runtimes. */
const UNITS = {
  ompfinexUsdtPrice: 2351700,
  ompfinexUsdtVolume: 3779899365521,
  bidarzUsdtPrice: 2343700,
  bidarzUsdtVolume: 550554819650,
  sarmayexUsdtPrice: 2345150,
  sarmayexBtcPrice: 196861052430,
  okexBtcPrice: 130637243492.5,
  okexUsdtPrice: 2895500,
  abantherUsdtPrice: 2899130,
  abantherBtcPrice: 130804135983.3,
  bit24BtcPrice: 130867275000,
  bit24BtcVolume: 4345780066100,
  balinexBtcPrice: 130847045060,
  balinexBtcVolume: 272859373150,
  tetherlandBtcPrice: 130565684900,
  tetherlandUsdtPrice: 2894500,
};

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function hasBin(bin) {
  const r = spawnSync(bin, ["-v"], { encoding: "utf8" });
  return /** @type {any} */ (r.error)?.code !== "ENOENT" && (r.status === 0 || Boolean(r.stdout));
}

function run(bin, args, label) {
  if (!hasBin(bin)) {
    if (requireAll) {
      throw new Error(`${label}: ${bin} required in CI`);
    }
    console.warn(`SKIP ${label}: ${bin} not found`);
    return;
  }
  const r = spawnSync(bin, args, { encoding: "utf8" });
  if (r.status !== 0) {
    console.error(r.stdout || "", r.stderr || "");
    throw new Error(`${label} failed`);
  }
}

// --- JS: proxy unwrap + num ---
{
  const wrapped = JSONizeResponse({ data: { data: { ok: true, n: 1 } } }, { unwrapProxy: true });
  assert(wrapped.ok === true && wrapped.n === 1, "proxy unwrap nested data");
  const direct = JSONizeResponse({ data: [{ a: 1 }] }, { unwrapProxy: true });
  assert(Array.isArray(direct) && direct[0].a === 1, "proxy unwrap array passthrough");
  assert(Number(num("12.5", { multiply: 10 })) === 125, "num multiply");
}

// --- JS row filters ---
{
  const bitpin = readJson("bitpin-page.json");
  const coins = ["BTC", "ETH"];
  const rows = bitpin.results.filter((data) => {
    if (data?.currency2?.code !== "IRT") return false;
    if (data?.currency1?.forTest || !data?.order_book_info?.price) return false;
    const code = String(data.currency1.code || "").toUpperCase();
    return coins.includes(code);
  });
  assert(rows.length === 2, `bitpin js filter expected 2, got ${rows.length}`);
}

{
  const ario = readJson("ariomex-page.json");
  const coins = ["BTC", "SOL"];
  const rows = ario.result.filter((data) => {
    if (!data?.last_price || Number(data.last_price) <= 0) return false;
    return coins.includes(String(data.base).toUpperCase());
  });
  assert(rows.length === 2, `ariomex js filter expected 2, got ${rows.length}`);
}

{
  const nob = readJson("nobitex-stats.json");
  const upper = ["btc"].map((c) => c.toUpperCase());
  const rows = [];
  for (const [key, row] of Object.entries(nob.stats)) {
    if (row.isClosed) continue;
    const symbol = String(key).toUpperCase().split("-")[0];
    if (!upper.includes(symbol)) continue;
    if (!row.latest || Number(row.latest) <= 0) continue;
    rows.push(symbol);
  }
  assert(
    rows.length === 1 && rows[0] === "BTC",
    `nobitex casing expected [BTC], got ${JSON.stringify(rows)}`,
  );
}

// --- JS unit handling (Toman vs Rial) ---
{
  const omp = parseOmpfinexMarkets(readJson("ompfinex-market.json").data, []);
  const usdt = omp.find((r) => r.symbol === "USDT");
  assert(omp.length === 2, `ompfinex js expected 2 IRR rows, got ${omp.length}`);
  assert(usdt?.price === UNITS.ompfinexUsdtPrice, `ompfinex js USDT price ${usdt?.price}`);
  assert(
    usdt?.volume_1d === UNITS.ompfinexUsdtVolume,
    `ompfinex js USDT volume ${usdt?.volume_1d}`,
  );

  const bidarz = parseBidarzPage(readText("bidarz-usdt.html"), "usdt");
  assert(bidarz?.price === UNITS.bidarzUsdtPrice, `bidarz js USDT price ${bidarz?.price}`);
  assert(
    bidarz?.volume_1d === UNITS.bidarzUsdtVolume,
    `bidarz js USDT volume ${bidarz?.volume_1d}`,
  );
  assert(bidarz?.change_1d === 0.74, `bidarz js USDT change ${bidarz?.change_1d}`);
  assert(
    parseBidarzPage(readText("bidarz-xrp-idle.html"), "xrp") === null,
    "bidarz js idle market",
  );

  const sarmayexData = readJson("sarmayex-currencies.json");
  const sarmayex = parseSarmayexList(
    sarmayexData.data.currencies,
    [],
    Number(sarmayexData.data.setting.lastUpdate) || 0,
  );
  const price = (symbol) => sarmayex.find((r) => r.symbol === symbol)?.price;
  assert(sarmayex.length === 2, `sarmayex js expected 2 rows, got ${sarmayex.length}`);
  assert(price("USDT") === UNITS.sarmayexUsdtPrice, `sarmayex js USDT price ${price("USDT")}`);
  assert(price("BTC") === UNITS.sarmayexBtcPrice, `sarmayex js BTC price ${price("BTC")}`);
}

// --- JS: Toman-quoted exchanges (x10 to Rial) ---
{
  const priceOf = (rows, symbol) => rows.find((r) => r.symbol === symbol)?.price;

  const okex = parseOkex(readJson("okex-tickers.json"), []);
  assert(okex.length === 2, `okex js expected 2 rows, got ${okex.length}`);
  assert(priceOf(okex, "BTC") === UNITS.okexBtcPrice, `okex js BTC price ${priceOf(okex, "BTC")}`);
  assert(priceOf(okex, "USDT") === UNITS.okexUsdtPrice, "okex js USDT price");

  const aban = parseAbantether(readJson("abantether-coins.json").data, []);
  assert(aban.length === 2, `abantether js expected 2 rows, got ${aban.length}`);
  assert(priceOf(aban, "USDT") === UNITS.abantherUsdtPrice, "abantether js USDT price");
  assert(priceOf(aban, "BTC") === UNITS.abantherBtcPrice, "abantether js BTC price");

  const bit24 = parseBit24(readJson("bit24-markets.json"), []);
  assert(bit24.length === 1, `bit24 js expected 1 row, got ${bit24.length}`);
  assert(bit24[0].price === UNITS.bit24BtcPrice, `bit24 js BTC price ${bit24[0].price}`);
  assert(bit24[0].volume_1d === UNITS.bit24BtcVolume, `bit24 js BTC volume ${bit24[0].volume_1d}`);
  assert(bit24[0].change_1d === -3.48, "bit24 js BTC change");

  const balinex = parseBalinex(readJson("balinex-markets.json"), []);
  assert(balinex.length === 1, `balinex js expected 1 row, got ${balinex.length}`);
  assert(balinex[0].price === UNITS.balinexBtcPrice, `balinex js BTC price ${balinex[0].price}`);
  assert(
    balinex[0].volume_1d === UNITS.balinexBtcVolume,
    `balinex js BTC volume ${balinex[0].volume_1d}`,
  );

  const teth = parseTetherlandList(readJson("tetherland-currencies.json").data, []);
  assert(teth.length === 2, `tetherland js expected 2 rows, got ${teth.length}`);
  assert(priceOf(teth, "BTC") === UNITS.tetherlandBtcPrice, "tetherland js BTC price");
  assert(priceOf(teth, "USDT") === UNITS.tetherlandUsdtPrice, "tetherland js USDT price");
}

// --- PHP harness file ---
{
  const phpPath = path.join(fixtures, "_harness.php");
  const php = `<?php
declare(strict_types=1);
function num($v, $opts = []) {
  $n = (float)$v;
  if (isset($opts['multiply'])) $n *= (float)$opts['multiply'];
  if (isset($opts['divide'])) $n /= (float)$opts['divide'];
  if (!empty($opts['roundUp'])) $n = ceil($n);
  $dp = $opts['decimalPlaces'] ?? 14;
  return round($n, (int)$dp);
}
function coin_allowed(array $filter, string $symbol): bool {
  if ($filter === []) return true;
  $upper = array_map(static fn($c) => strtoupper((string)$c), $filter);
  return in_array(strtoupper($symbol), $upper, true);
}
function last_update_now(): array {
  $ts = time();
  return ['date' => gmdate('c', $ts), 'timestamp' => $ts];
}
require ${JSON.stringify(path.join(root, "scrapers/bitpin/scrape.php"))};
require ${JSON.stringify(path.join(root, "scrapers/ariomex/scrape.php"))};
require ${JSON.stringify(path.join(root, "scrapers/nobitex/scrape.php"))};
require ${JSON.stringify(path.join(root, "scrapers/ompfinex/scrape.php"))};
require ${JSON.stringify(path.join(root, "scrapers/bidarz/scrape.php"))};
require ${JSON.stringify(path.join(root, "scrapers/sarmayex/scrape.php"))};
require ${JSON.stringify(path.join(root, "scrapers/okex/scrape.php"))};
require ${JSON.stringify(path.join(root, "scrapers/abantether/scrape.php"))};
require ${JSON.stringify(path.join(root, "scrapers/bit24/scrape.php"))};
require ${JSON.stringify(path.join(root, "scrapers/balinex/scrape.php"))};
require ${JSON.stringify(path.join(root, "scrapers/tetherland/scrape.php"))};
$bitpin = json_decode(file_get_contents(${JSON.stringify(path.join(fixtures, "bitpin-page.json"))}), true);
$out = parse_bitpin_list($bitpin['results'], ['btc', 'ETH']);
if (count($out) !== 2) { fwrite(STDERR, 'bitpin php count '.count($out).PHP_EOL); exit(1); }
$ario = json_decode(file_get_contents(${JSON.stringify(path.join(fixtures, "ariomex-page.json"))}), true);
$out2 = parse_ariomex_list($ario['result'], ['BTC', 'SOL']);
if (count($out2) !== 2) { fwrite(STDERR, 'ariomex php count '.count($out2).PHP_EOL); exit(1); }
$nob = json_decode(file_get_contents(${JSON.stringify(path.join(fixtures, "nobitex-stats.json"))}), true);
$out3 = parse_nobitex($nob, ['btc']);
if (count($out3) !== 1 || ($out3[0]['symbol'] ?? '') !== 'BTC') { fwrite(STDERR, 'nobitex php fail'.PHP_EOL); exit(1); }
function expect(bool $cond, string $msg): void { if (!$cond) { fwrite(STDERR, $msg.PHP_EOL); exit(1); } }
function by_symbol(array $rows, string $symbol): ?array { foreach ($rows as $r) { if ($r['symbol'] === $symbol) return $r; } return null; }
$omp = parse_ompfinex(json_decode(file_get_contents(${JSON.stringify(path.join(fixtures, "ompfinex-market.json"))}), true), []);
expect(count($omp) === 2, 'ompfinex php count '.count($omp));
expect(by_symbol($omp, 'USDT')['price'] == ${UNITS.ompfinexUsdtPrice}, 'ompfinex php USDT price');
expect(by_symbol($omp, 'USDT')['volume_1d'] == ${UNITS.ompfinexUsdtVolume}, 'ompfinex php USDT volume');
$bidarz = parse_bidarz_page(file_get_contents(${JSON.stringify(path.join(fixtures, "bidarz-usdt.html"))}), 'usdt');
expect(($bidarz['price'] ?? 0) == ${UNITS.bidarzUsdtPrice}, 'bidarz php USDT price');
expect(($bidarz['volume_1d'] ?? 0) == ${UNITS.bidarzUsdtVolume}, 'bidarz php USDT volume');
expect(parse_bidarz_page(file_get_contents(${JSON.stringify(path.join(fixtures, "bidarz-xrp-idle.html"))}), 'xrp') === null, 'bidarz php idle market');
$sarmayex = parse_sarmayex(json_decode(file_get_contents(${JSON.stringify(path.join(fixtures, "sarmayex-currencies.json"))}), true), []);
expect(count($sarmayex) === 2, 'sarmayex php count '.count($sarmayex));
expect(by_symbol($sarmayex, 'USDT')['price'] == ${UNITS.sarmayexUsdtPrice}, 'sarmayex php USDT price');
expect(by_symbol($sarmayex, 'BTC')['price'] == ${UNITS.sarmayexBtcPrice}, 'sarmayex php BTC price');
$okex = parse_okex(json_decode(file_get_contents(${JSON.stringify(path.join(fixtures, "okex-tickers.json"))}), true), []);
expect(count($okex) === 2, 'okex php count '.count($okex));
expect(by_symbol($okex, 'BTC')['price'] == ${UNITS.okexBtcPrice}, 'okex php BTC price');
expect(by_symbol($okex, 'USDT')['price'] == ${UNITS.okexUsdtPrice}, 'okex php USDT price');
$aban = parse_abantether(json_decode(file_get_contents(${JSON.stringify(path.join(fixtures, "abantether-coins.json"))}), true), []);
expect(count($aban) === 2, 'abantether php count '.count($aban));
expect(by_symbol($aban, 'USDT')['price'] == ${UNITS.abantherUsdtPrice}, 'abantether php USDT price');
expect(by_symbol($aban, 'BTC')['price'] == ${UNITS.abantherBtcPrice}, 'abantether php BTC price');
$bit24 = parse_bit24(json_decode(file_get_contents(${JSON.stringify(path.join(fixtures, "bit24-markets.json"))}), true), []);
expect(count($bit24) === 1, 'bit24 php count '.count($bit24));
expect($bit24[0]['price'] == ${UNITS.bit24BtcPrice}, 'bit24 php BTC price');
expect($bit24[0]['volume_1d'] == ${UNITS.bit24BtcVolume}, 'bit24 php BTC volume');
expect($bit24[0]['change_1d'] == -3.48, 'bit24 php BTC change');
$balinex = parse_balinex(json_decode(file_get_contents(${JSON.stringify(path.join(fixtures, "balinex-markets.json"))}), true), []);
expect(count($balinex) === 1, 'balinex php count '.count($balinex));
expect($balinex[0]['price'] == ${UNITS.balinexBtcPrice}, 'balinex php BTC price');
expect($balinex[0]['volume_1d'] == ${UNITS.balinexBtcVolume}, 'balinex php BTC volume');
$teth = parse_tetherland(json_decode(file_get_contents(${JSON.stringify(path.join(fixtures, "tetherland-currencies.json"))}), true), []);
expect(count($teth) === 2, 'tetherland php count '.count($teth));
expect(by_symbol($teth, 'BTC')['price'] == ${UNITS.tetherlandBtcPrice}, 'tetherland php BTC price');
expect(by_symbol($teth, 'USDT')['price'] == ${UNITS.tetherlandUsdtPrice}, 'tetherland php USDT price');
echo "php ok\\n";
`;
  fs.writeFileSync(phpPath, php);
  try {
    run("php", [phpPath], "php fixtures");
  } finally {
    fs.unlinkSync(phpPath);
  }
}

// --- Python: extract only parse_* defs ---
{
  const extractParse = (src) => {
    const lines = src.split("\n");
    const out = [];
    let capturing = false;
    for (const line of lines) {
      if (/^def parse_/.test(line)) {
        capturing = true;
        out.push(line);
        continue;
      }
      if (capturing) {
        if (line.trim() === "") {
          out.push(line);
          continue;
        }
        if (/^def /.test(line)) break;
        out.push(line);
      }
    }
    return out.join("\n");
  };

  const pyPath = path.join(fixtures, "_harness.py");
  const py = `from __future__ import annotations
import json, math, re, time
from typing import Any

def num(v, opts=None):
    opts = opts or {}
    n = float(v or 0)
    if "multiply" in opts:
        n *= float(opts["multiply"])
    if "divide" in opts:
        n /= float(opts["divide"])
    if opts.get("roundUp"):
        n = math.ceil(n)
    dp = int(opts.get("decimalPlaces", 14))
    return round(n, dp)

def coin_allowed(filter_coins, symbol):
    if not filter_coins:
        return True
    upper = {c.upper() for c in filter_coins}
    return symbol.upper() in upper

${extractParse(fs.readFileSync(path.join(root, "scrapers/bitpin/scrape.py"), "utf8"))}

${extractParse(fs.readFileSync(path.join(root, "scrapers/ariomex/scrape.py"), "utf8"))}

${extractParse(fs.readFileSync(path.join(root, "scrapers/nobitex/scrape.py"), "utf8"))}

${extractParse(fs.readFileSync(path.join(root, "scrapers/ompfinex/scrape.py"), "utf8"))}

${extractParse(fs.readFileSync(path.join(root, "scrapers/bidarz/scrape.py"), "utf8"))}

${extractParse(fs.readFileSync(path.join(root, "scrapers/sarmayex/scrape.py"), "utf8"))}

${["okex", "abantether", "bit24", "balinex", "tetherland"].map((slug) => extractParse(fs.readFileSync(path.join(root, `scrapers/${slug}/scrape.py`), "utf8"))).join("\n\n")}

bitpin = json.load(open(${JSON.stringify(path.join(fixtures, "bitpin-page.json"))}))
out = parse_bitpin_list(bitpin["results"], ["btc", "ETH"])
assert len(out) == 2, out
ario = json.load(open(${JSON.stringify(path.join(fixtures, "ariomex-page.json"))}))
out2 = parse_ariomex_list(ario["result"], ["BTC", "SOL"])
assert len(out2) == 2, out2
nob = json.load(open(${JSON.stringify(path.join(fixtures, "nobitex-stats.json"))}))
out3 = parse_nobitex(nob, ["btc"])
assert len(out3) == 1 and out3[0]["symbol"] == "BTC", out3
by_symbol = lambda rows, symbol: next(r for r in rows if r["symbol"] == symbol)
omp = parse_ompfinex(json.load(open(${JSON.stringify(path.join(fixtures, "ompfinex-market.json"))})), [])
assert len(omp) == 2, omp
assert by_symbol(omp, "USDT")["price"] == ${UNITS.ompfinexUsdtPrice}, omp
assert by_symbol(omp, "USDT")["volume_1d"] == ${UNITS.ompfinexUsdtVolume}, omp
bidarz = parse_bidarz_page(open(${JSON.stringify(path.join(fixtures, "bidarz-usdt.html"))}, encoding="utf-8").read(), "usdt")
assert bidarz and bidarz["price"] == ${UNITS.bidarzUsdtPrice}, bidarz
assert bidarz["volume_1d"] == ${UNITS.bidarzUsdtVolume}, bidarz
assert parse_bidarz_page(open(${JSON.stringify(path.join(fixtures, "bidarz-xrp-idle.html"))}, encoding="utf-8").read(), "xrp") is None
_sarmayex_data = json.load(open(${JSON.stringify(path.join(fixtures, "sarmayex-currencies.json"))}))
sarmayex = parse_sarmayex(_sarmayex_data, [])
assert len(sarmayex) == 2, sarmayex
assert by_symbol(sarmayex, "USDT")["price"] == ${UNITS.sarmayexUsdtPrice}, sarmayex
assert by_symbol(sarmayex, "BTC")["price"] == ${UNITS.sarmayexBtcPrice}, sarmayex
_load = lambda name: json.load(open(${JSON.stringify(fixtures)} + "/" + name))
okex = parse_okex(_load("okex-tickers.json"), [])
assert len(okex) == 2, okex
assert by_symbol(okex, "BTC")["price"] == ${UNITS.okexBtcPrice}, okex
assert by_symbol(okex, "USDT")["price"] == ${UNITS.okexUsdtPrice}, okex
aban = parse_abantether(_load("abantether-coins.json"), [])
assert len(aban) == 2, aban
assert by_symbol(aban, "USDT")["price"] == ${UNITS.abantherUsdtPrice}, aban
assert by_symbol(aban, "BTC")["price"] == ${UNITS.abantherBtcPrice}, aban
bit24 = parse_bit24(_load("bit24-markets.json"), [])
assert len(bit24) == 1, bit24
assert bit24[0]["price"] == ${UNITS.bit24BtcPrice} and bit24[0]["volume_1d"] == ${UNITS.bit24BtcVolume}, bit24
assert bit24[0]["change_1d"] == -3.48, bit24
balinex = parse_balinex(_load("balinex-markets.json"), [])
assert len(balinex) == 1, balinex
assert balinex[0]["price"] == ${UNITS.balinexBtcPrice} and balinex[0]["volume_1d"] == ${UNITS.balinexBtcVolume}, balinex
teth = parse_tetherland(_load("tetherland-currencies.json"), [])
assert len(teth) == 2, teth
assert by_symbol(teth, "BTC")["price"] == ${UNITS.tetherlandBtcPrice}, teth
assert by_symbol(teth, "USDT")["price"] == ${UNITS.tetherlandUsdtPrice}, teth
print("python ok")
`;
  fs.writeFileSync(pyPath, py);
  try {
    run("python3", [pyPath], "python fixtures");
  } finally {
    fs.unlinkSync(pyPath);
  }
}

console.log("Parse fixtures OK");
