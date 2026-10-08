import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }) => {
  const { shop, topic, payload, admin } = await authenticate.webhook(request);

  console.log("Received Shopify webhook:", {
    shop,
    topic,
    orderId: payload?.id,
  });

  const lineItem = payload?.line_items?.[0];

  if (!lineItem) {
    console.log("No line items found in order");
    return new Response("OK", { status: 200 });
  }

  let productImage = null;

  if (lineItem.product_id && admin) {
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
            id: `gid://shopify/Product/${lineItem.product_id}`,
          },
        },
      );

      const data = await response.json();

      productImage = data?.data?.product?.featuredImage?.url || null;

      console.log("Product image:", productImage);
    } catch (error) {
      console.error("Failed to fetch product image:", error);
    }
  }

  const purchase = await db.purchase.upsert({
    where: {
      shop_orderId: {
        shop,
        orderId: String(payload.id),
      },
    },
    update: {
      productId: lineItem.product_id ? String(lineItem.product_id) : null,
      productName: lineItem.title || lineItem.name || "Product",
      productImage,
      quantity: lineItem.quantity || 1,
      createdAt: payload.created_at ? new Date(payload.created_at) : new Date(),
    },
    create: {
      shop,
      orderId: String(payload.id),
      productId: lineItem.product_id ? String(lineItem.product_id) : null,
      productName: lineItem.title || lineItem.name || "Product",
      productImage,
      quantity: lineItem.quantity || 1,
      createdAt: payload.created_at ? new Date(payload.created_at) : new Date(),
    },
  });

  console.log("Purchase saved:", purchase);

  return new Response("OK", { status: 200 });
};
