import dayjs from "dayjs";
import num from "../../runtime/js/num.js";
import { axiosRequest } from "../../runtime/js/request.js";

const PLATFORM = "AbanTether";
const URL = "https://api.abantether.ir/api/v2/manager/coins";

export const COIN_USE = "all";

export async function scrape($coins = []) {
  return await getLatest($coins);
}

export async function getLatest($filterCoins = []) {
  const data = await axiosRequest({ method: "get", url: URL });
  if (!Array.isArray(data?.data) || data.data.length === 0) {
    throw new Error("Response data is empty");
  }
  return parseAbantether(data.data, $filterCoins);
}

/**
 * Prices in Toman (mid of buy/sell). volume24h is USDT-denominated, so volume is left 0.
 * @param {any[]} $list
 * @param {string[]} $coinsFilter
 */
export function parseAbantether($list, $coinsFilter = []) {
  const date = dayjs();
  return $list
    .filter((data) => {
      if (!data?.symbol || data.coin_type !== "COIN" || !data.is_active) return false;
      const symbol = String(data.symbol).toUpperCase();
      return $coinsFilter.length === 0 || $coinsFilter.includes(symbol);
    })
    .map((data) => ({
      source: PLATFORM.toLowerCase(),
      currency: "IRR",
      symbol: String(data.symbol).toUpperCase(),
      price: num((Number(data.price_buy) + Number(data.price_sell)) / 2, {
        multiply: 10,
        decimalPlaces: 8,
      }),
      volume_1d: 0,
      coin_volume_1d: 0,
      change_1d: num(data.percent_change_24h, { decimalPlaces: 2 }),
      last_update: {
        date: date.toISOString(),
        timestamp: date.unix(),
        moment: date,
      },
    }))
    .filter((row) => row.price > 0);
}
