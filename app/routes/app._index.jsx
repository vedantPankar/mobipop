import { useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import {
  DASHBOARD_CSS,
  DashboardHeader,
  HeroBanner,
  KpiRow,
  QuickActionsCard,
  RecentPurchasesCard,
} from "../components/dashboard/sections";
import { parseRangeDays } from "../utils/dashboard-stats";
import { loadDashboardStats } from "../utils/dashboard-stats.server";
import { getThemeEditorUrl } from "../utils/theme-editor.server";
import { formatTimeAgo } from "../utils/time-ago";

const RECENT_PURCHASES_LIMIT = 5;

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);

  let purchases = [];
  let purchasesFailed = false;

  try {
    // Only generic purchase data is selected: no customer information exists
    // in this table.
    const rows = await db.purchase.findMany({
      where: { shop: session.shop },
      orderBy: { createdAt: "desc" },
      take: RECENT_PURCHASES_LIMIT,
      select: {
        id: true,
        productName: true,
        productImage: true,
        quantity: true,
        createdAt: true,
      },
    });

    purchases = rows.map((row) => ({
      id: row.id,
      productName: row.productName,
      productImage: row.productImage,
      quantity: row.quantity,
      timeAgo: formatTimeAgo(row.createdAt),
    }));
  } catch (error) {
    console.error("Failed to load recent purchases:", error.message);
    purchasesFailed = true;
  }

  const rangeDays = parseRangeDays(new URL(request.url).searchParams.get("range"));
  let stats = null;

  try {
    stats = await loadDashboardStats(db, session.shop, rangeDays);
  } catch (error) {
    console.error("Failed to load dashboard stats:", error.message);
  }

  return {
    themeEditorUrl: getThemeEditorUrl(session.shop),
    purchases,
    purchasesFailed,
    rangeDays,
    stats,
  };
};

const EMPTY_STATS = {
  kpis: {
    shown: { value: 0, delta: null },
    clicks: { value: 0, delta: null },
    clickRate: { value: 0, delta: null },
    sold: { value: 0, delta: null },
  },
  sparks: { shown: [0, 0, 0, 0, 0, 0, 0], clicks: [0, 0, 0, 0, 0, 0, 0], clickRate: [0, 0, 0, 0, 0, 0, 0], sold: [0, 0, 0, 0, 0, 0, 0] },
};

export default function Dashboard() {
  const data = useLoaderData();

  return (
    <s-page heading="Dashboard">
      <s-button slot="primary-action" href={data.themeEditorUrl} target="_blank">
        Customize in Theme Editor
      </s-button>

      <style>{DASHBOARD_CSS}</style>
      <div className="spd">
        <DashboardHeader rangeDays={data.rangeDays} />
        <KpiRow stats={data.stats || EMPTY_STATS} />
        <HeroBanner latest={data.purchases[0]} />
        <div className="spd-cols">
          <RecentPurchasesCard {...data} />
          <QuickActionsCard />
        </div>
      </div>
    </s-page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
