import dayjs from "dayjs";
import num from "../../runtime/js/num.js";
import { axiosRequest } from "../../runtime/js/request.js";

const PLATFORM = "Balinex";
const URL = "https://api.balinex.com/landing/v3/markets";
const LIMIT = 500;
const BODY = {
  sortMarkets: "MOST_VOLUME",
  filterLabels: [],
  search: "",
  favorite: false,
  sort: [],
  populate: [],
  query: [],
};

export const COIN_USE = "all";

export async function scrape($coins = []) {
  return await getLatest($coins);
}

export async function getLatest($filterCoins = []) {
  const all = [];
  let offset = 0;
  while (true) {
    const response = await axiosRequest({
      method: "post",
      url: `${URL}/${offset}/${LIMIT}`,
      data: BODY,
    });
    const items = response?.result?.items;
    if (!Array.isArray(items) || items.length === 0) break;
    all.push(...items);
    offset += items.length;
    if (offset >= (Number(response.result.total) || 0)) break;
  }

  if (!all.length) {
    throw new Error("Response data is empty");
  }
  return parseBalinex(all, $filterCoins);
}

/**
 * IRT markets only; price and quote volume are Toman (x10 to Rial).
 * @param {any[]} $list
 * @param {string[]} $coinsFilter
 */
export function parseBalinex($list, $coinsFilter = []) {
  const date = dayjs();
  return $list
    .filter((data) => {
      if (data?.quoteCurrency !== "IRT" || data?.enabled === false || !data?.baseCurrency) {
        return false;
      }
      const symbol = String(data.baseCurrency).toUpperCase();
      return $coinsFilter.length === 0 || $coinsFilter.includes(symbol);
    })
    .map((data) => ({
      source: PLATFORM.toLowerCase(),
      currency: "IRR",
      symbol: String(data.baseCurrency).toUpperCase(),
      price: num(data.price, { multiply: 10, decimalPlaces: 8 }),
      volume_1d: num(data.volume, { roundUp: true, multiply: 10 }),
      coin_volume_1d: num(data.volume24h),
      change_1d: num(data.percentChange24h, { decimalPlaces: 2 }),
      last_update: {
        date: date.toISOString(),
        timestamp: date.unix(),
        moment: date,
      },
    }))
    .filter((row) => row.price > 0);
}
