/* global globalThis */
/*
 * MOBIPOP storefront helpers.
 *
 * Small, pure functions shared by the popup script in blocks/star_rating.liquid.
 * They touch no DOM, network or storage, so they can be unit tested in Node
 * (tests/storefront-helpers.test.js loads this file with node:vm).
 *
 * Loaded as a classic deferred script; it exposes window.MobipopHelpers.
 */
(function (root) {
  "use strict";

  var MAX_HANDLES = 5;

  // Same-site paths and https links only (no javascript:, data:, "//host").
  function safeUrl(url) {
    if (typeof url !== "string") {
      return null;
    }
    return /^\/(?!\/)/.test(url) || /^https:\/\//i.test(url) ? url : null;
  }

  // Image URLs may also be protocol-relative ("//cdn.shopify.com/...").
  function safeImage(url) {
    return typeof url === "string" && /^(https:)?\/\//i.test(url) ? url : null;
  }

  // Replaces {name} placeholders; unknown placeholders are left as they are.
  function fill(template, values) {
    return String(template || "").replace(/\{(\w+)\}/g, function (match, key) {
      return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match;
    });
  }

  // An empty or missing page list means "all pages".
  function matchesPage(pages, pageType) {
    if (!Array.isArray(pages) || pages.length === 0) {
      return true;
    }
    return pages.indexOf(pageType) !== -1;
  }

  // Picks the product handles to look up: unique, non-empty strings, never the
  // product page the visitor is already on, at most `max` (default 5).
  function selectHandles(handles, currentHandle, max) {
    var limit = typeof max === "number" && max > 0 ? Math.floor(max) : MAX_HANDLES;
    var seen = {};
    var result = [];

    if (!Array.isArray(handles)) {
      return result;
    }

    for (var i = 0; i < handles.length && result.length < limit; i += 1) {
      var handle = handles[i];

      if (typeof handle !== "string" || handle === "" || handle === currentHandle || seen[handle]) {
        continue;
      }

      seen[handle] = true;
      result.push(handle);
    }

    return result;
  }

  // A product from /products/{handle}.js can be shown only when it exists, has
  // a title and is available to buy.
  function isProductUsable(product) {
    return Boolean(
      product &&
        typeof product === "object" &&
        product.available === true &&
        typeof product.title === "string" &&
        product.title !== ""
    );
  }

  // Formats a price in cents. Returns "" when it cannot be formatted safely.
  function formatPrice(cents, currency, locale) {
    if (typeof cents !== "number" || !isFinite(cents) || cents < 0 || !currency) {
      return "";
    }

    var amount = cents / 100;

    try {
      return new Intl.NumberFormat(locale || undefined, {
        style: "currency",
        currency: currency,
        maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
      }).format(amount);
    } catch (error) {
      return currency + " " + amount.toFixed(2);
    }
  }

  // Turns a campaign and its usable products into popup content objects, one per
  // product, in order. context: { shopCurrency, activeCurrency, locale }.
  // Prices are shown only when the visitor's currency is the shop's currency;
  // nothing is ever converted or guessed.
  function buildRoundItems(campaign, products, context) {
    var ctx = context || {};
    var showPrice =
      Boolean(ctx.shopCurrency) && ctx.shopCurrency === ctx.activeCurrency;
    var code =
      campaign && typeof campaign.discountCode === "string" && campaign.discountCode
        ? "Use code " + campaign.discountCode
        : "";
    var items = [];

    (Array.isArray(products) ? products : []).forEach(function (product) {
      if (!isProductUsable(product)) {
        return;
      }

      items.push({
        title: campaign && campaign.message ? campaign.message : "",
        text: product.title,
        subtext: showPrice ? formatPrice(product.price, ctx.shopCurrency, ctx.locale) : "",
        image: safeImage(product.featured_image) || "",
        icon: "✨",
        code: code,
        buttonText: "Shop now",
        buttonUrl: safeUrl(product.url) || "",
      });
    });

    return items;
  }

  root.MobipopHelpers = {
    safeUrl: safeUrl,
    safeImage: safeImage,
    fill: fill,
    matchesPage: matchesPage,
    selectHandles: selectHandles,
    isProductUsable: isProductUsable,
    formatPrice: formatPrice,
    buildRoundItems: buildRoundItems,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
