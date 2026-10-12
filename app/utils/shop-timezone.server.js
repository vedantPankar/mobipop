import { isValidTimeZone } from "./timezone.js";

const SHOP_TIMEZONE_QUERY = `#graphql
  query ShopTimezone {
    shop {
      ianaTimezone
    }
  }
`;

// Reads the store's IANA time zone. Returns null (never throws) when it cannot
// be read, so callers can refuse to save dates instead of guessing UTC.
export async function getShopTimeZone(admin) {
  try {
    const response = await admin.graphql(SHOP_TIMEZONE_QUERY);
    const result = await response.json();
    const zone = result?.data?.shop?.ianaTimezone;

    return isValidTimeZone(zone) ? zone : null;
  } catch {
    console.error("Could not read the store time zone.");
    return null;
  }
}
