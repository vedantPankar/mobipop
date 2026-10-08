import db from "../db.server";

export async function loader({ request }) {
  const url = new URL(request.url);
  const shop = url.searchParams.get("shop");

  if (!shop) {
    return new Response(JSON.stringify({ error: "Missing shop" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const purchase = await db.purchase.findFirst({
    where: { shop },
    orderBy: { createdAt: "desc" },
  });

  return new Response(
    JSON.stringify({
      purchase: purchase
        ? {
            id: purchase.id,
            productName: purchase.productName,
            productImage: purchase.productImage,
            quantity: purchase.quantity,
            createdAt: purchase.createdAt,
          }
        : null,
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    },
  );
}
