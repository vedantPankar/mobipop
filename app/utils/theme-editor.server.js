// Handle of the app embed block: extensions/mobipop/blocks/star_rating.liquid
const BLOCK_HANDLE = "star_rating";

// Shopify-supported deep link that opens the Theme Editor's App embeds panel
// with this app's block activated.
export function getThemeEditorUrl(shop) {
  // eslint-disable-next-line no-undef
  const apiKey = process.env.SHOPIFY_API_KEY || "";

  return `https://${shop}/admin/themes/current/editor?context=apps&activateAppId=${apiKey}/${BLOCK_HANDLE}`;
}
