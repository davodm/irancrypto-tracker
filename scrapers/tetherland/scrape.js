import dayjs from "dayjs";
import num from "../../runtime/js/num.js";
import { axiosRequest } from "../../runtime/js/request.js";

const PLATFORM = "Tetherland";
const URL = "https://service.tetherland.ir/api/v5/currencies";

export const COIN_USE = "all";

export async function scrape($coins = []) {
  return await getLatest($coins);
}

export async function getLatest($filterCoins = []) {
  const data = await axiosRequest({ method: "get", url: URL });
  if (!Array.isArray(data?.data) || data.data.length === 0) {
    throw new Error("Response data is empty");
  }
  return processList(data.data, $filterCoins);
}

/**
 * toman_amount is Toman, x10 to Rial.
 * @param {any[]} $list
 * @param {string[]} $coinsFilter
 */
export function processList($list, $coinsFilter = []) {
  const date = dayjs();
  return $list
    .filter((data) => {
      if (!data?.symbol) return false;
      const symbol = String(data.symbol).toUpperCase();
      return $coinsFilter.length === 0 || $coinsFilter.includes(symbol);
    })
    .map((data) => ({
      source: PLATFORM.toLowerCase(),
      currency: "IRR",
      symbol: String(data.symbol).toUpperCase(),
      price: num(data.toman_amount, { multiply: 10, decimalPlaces: 8 }),
      volume_1d: 0,
      coin_volume_1d: 0,
      change_1d: num(data.changes_24h, { decimalPlaces: 2 }),
      last_update: {
        date: date.toISOString(),
        timestamp: date.unix(),
        moment: date,
      },
    }))
    .filter((row) => row.price > 0);
}
