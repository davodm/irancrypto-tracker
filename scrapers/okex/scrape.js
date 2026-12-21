import dayjs from "dayjs";
import num from "../../runtime/js/num.js";
import { axiosRequest } from "../../runtime/js/request.js";

const PLATFORM = "OKEX";
const URL = "https://azapi.ok-ex.io/api/v1/asset/otc/tickers";

export const COIN_USE = "all";

export async function scrape($coins = []) {
  return await getLatest($coins);
}

export async function getLatest($filterCoins = []) {
  const data = await axiosRequest({ method: "get", url: URL });
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error("Response data is empty");
  }
  return parseOkex(data, $filterCoins);
}

/**
 * OTC tickers, prices in Toman. buyAmt/sellAmt are swapped on some rows, so use their mid.
 * @param {any[]} $list
 * @param {string[]} $coinsFilter
 */
export function parseOkex($list, $coinsFilter = []) {
  const date = dayjs();
  return $list
    .filter((data) => {
      if (!data?.asset || (!data.allowBuy && !data.allowSell)) return false;
      const symbol = String(data.asset).toUpperCase();
      return $coinsFilter.length === 0 || $coinsFilter.includes(symbol);
    })
    .map((data) => ({
      source: PLATFORM.toLowerCase(),
      currency: "IRR",
      symbol: String(data.asset).toUpperCase(),
      price: num((Number(data.buyAmt) + Number(data.sellAmt)) / 2, {
        multiply: 10,
        decimalPlaces: 8,
      }),
      volume_1d: 0,
      coin_volume_1d: 0,
      change_1d: num(data.priceChange, { decimalPlaces: 2 }),
      last_update: {
        date: date.toISOString(),
        timestamp: date.unix(),
        moment: date,
      },
    }))
    .filter((row) => row.price > 0);
}
