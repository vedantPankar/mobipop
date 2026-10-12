import { authenticate } from "../shopify.server";
import db from "../db.server";

const MAX_PURCHASES_PER_SHOP = 100;

async function getProductImage(admin, productId) {
  if (!admin || !productId) {
    return null;
  }

  try {
    const response = await admin.graphql(
      `#graphql
        query GetProductImage($id: ID!) {
          product(id: $id) {
            featuredImage {
              url
            }
          }
        }
      `,
      {
        variables: {
          id: `gid://shopify/Product/${productId}`,
        },
      },
    );

    const data = await response.json();

    if (data?.errors) {
      console.error("Shopify API returned errors while fetching product image:", {
        productId,
        errors: data.errors.map?.((error) => error.message) ?? "unknown",
      });
      return null;
    }

    return data?.data?.product?.featuredImage?.url || null;
  } catch (error) {
    console.error("Failed to fetch product image from Shopify API:", {
      productId,
      error: error.message,
    });
    return null;
  }
}

// Keep only the most recent purchases per shop. Failures here must never
// affect the webhook response.
async function pruneOldPurchases(shop) {
  try {
    const stale = await db.purchase.findMany({
      where: { shop },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: MAX_PURCHASES_PER_SHOP,
      select: { id: true },
    });

    if (stale.length > 0) {
      await db.purchase.deleteMany({
        where: { id: { in: stale.map((purchase) => purchase.id) } },
      });
    }
  } catch (error) {
    console.error("Failed to prune old purchases:", { shop, error: error.message });
  }
}

export const action = async ({ request }) => {
  const { shop, topic, payload, admin } = await authenticate.webhook(request);

  const orderId = payload?.id;

  if (orderId === undefined || orderId === null) {
    console.warn("Ignoring webhook with invalid payload (no order id):", { shop, topic });
    return new Response("Invalid payload", { status: 400 });
  }

  console.log("Received Shopify webhook:", { shop, topic, orderId });

  const lineItem = Array.isArray(payload.line_items) ? payload.line_items[0] : null;

  if (!lineItem) {
    console.log("No line items found in order:", { shop, orderId });
    return new Response("OK", { status: 200 });
  }

  const productImage = await getProductImage(admin, lineItem.product_id);

  const createdAt = payload.created_at ? new Date(payload.created_at) : new Date();
  const purchaseData = {
    productId: lineItem.product_id ? String(lineItem.product_id) : null,
    productName: lineItem.title || lineItem.name || "Product",
    productImage,
    quantity: lineItem.quantity || 1,
    createdAt: Number.isNaN(createdAt.getTime()) ? new Date() : createdAt,
  };

  try {
    const purchase = await db.purchase.upsert({
      where: {
        shop_orderId: {
          shop,
          orderId: String(orderId),
        },
      },
      update: purchaseData,
      create: {
        shop,
        orderId: String(orderId),
        ...purchaseData,
      },
    });

    console.log("Purchase saved:", { id: purchase.id, shop, orderId });
  } catch (error) {
    console.error("Failed to save purchase to database:", {
      shop,
      orderId,
      error: error.message,
    });
    // Non-2xx so Shopify retries the delivery.
    return new Response("Database error", { status: 500 });
  }

  await pruneOldPurchases(shop);

  return new Response("OK", { status: 200 });
};
