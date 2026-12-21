import dayjs from "dayjs";
import num from "../../runtime/js/num.js";
import { axiosRequest } from "../../runtime/js/request.js";

const PLATFORM = "Bit24";
const URL = "https://pro.bit24.cash/api/v3/markets";

export const COIN_USE = "all";

export async function scrape($coins = []) {
  return await getLatest($coins);
}

export async function getLatest($filterCoins = []) {
  const all = [];
  let page = 1;
  let lastPage = 1;
  do {
    const response = await axiosRequest({
      method: "get",
      url: URL,
      params: { per_page: 100, page },
    });
    const results = response?.data?.results;
    if (!Array.isArray(results) || results.length === 0) break;
    all.push(...results);
    lastPage = Number(response.data.last_page) || 1;
    page += 1;
  } while (page <= lastPage);

  if (!all.length) {
    throw new Error("Response data is empty");
  }
  return parseBit24(all, $filterCoins);
}

/**
 * IRT markets only; prices and quote volume are Toman (x10 to Rial).
 * @param {any[]} $list
 * @param {string[]} $coinsFilter
 */
export function parseBit24($list, $coinsFilter = []) {
  const date = dayjs();
  return $list
    .filter((data) => {
      if (data?.quote_coin?.symbol !== "IRT" || !data?.base_coin?.symbol) return false;
      const symbol = String(data.base_coin.symbol).toUpperCase();
      return $coinsFilter.length === 0 || $coinsFilter.includes(symbol);
    })
    .map((data) => {
      const info = data.market_24h_information || {};
      return {
        source: PLATFORM.toLowerCase(),
        currency: "IRR",
        symbol: String(data.base_coin.symbol).toUpperCase(),
        price: num(Number(info.last_price) || Number(data.each_price) || 0, {
          multiply: 10,
          decimalPlaces: 8,
        }),
        volume_1d: num(info.quote_volume, { roundUp: true, multiply: 10 }),
        coin_volume_1d: num(info.base_volume),
        change_1d: num(info.change_percent, { decimalPlaces: 2 }),
        last_update: {
          date: date.toISOString(),
          timestamp: date.unix(),
          moment: date,
        },
      };
    })
    .filter((row) => row.price > 0);
}
