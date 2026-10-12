/* eslint-disable react/prop-types */
import { POPUP_TEMPLATES } from "../utils/popup-templates";

const SAMPLE_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <rect width="120" height="120" fill="#e8eef7"/>
      <path d="M38 48h44l4 40H34z" fill="#5c6ac4"/>
      <path d="M48 48c0-8 5-14 12-14s12 6 12 14" fill="none" stroke="#3f4eae" stroke-width="5" stroke-linecap="round"/>
    </svg>`,
  );

const SHADOWS = {
  none: "none",
  soft: "0 4px 12px rgba(0, 0, 0, 0.1)",
  medium: "0 12px 32px rgba(0, 0, 0, 0.16), 0 2px 6px rgba(0, 0, 0, 0.08)",
  strong: "0 18px 48px rgba(0, 0, 0, 0.28), 0 4px 10px rgba(0, 0, 0, 0.14)",
};

const IMAGE_SIZES = { small: 44, medium: 60, large: 76 };

const POSITION_STYLES = {
  "bottom-right": { bottom: 12, right: 12 },
  "bottom-left": { bottom: 12, left: 12 },
  "top-right": { top: 12, right: 12 },
  "top-left": { top: 12, left: 12 },
};

/**
 * Static preview of the storefront sales popup. It uses sample data only and
 * does not depend on a real Shopify order.
 */
export function MobipopPreview({
  position = "bottom-right",
  backgroundColor = "#ffffff",
  textColor = "#111111",
  borderRadius = 12,
  showCloseButton = true,
  notificationText = "Someone",
  productName = "The Collection Snowboard: Hydrogen",
  timeText = "1 minute ago",
  height = 220,
  templateId = "default",
  shadow = "medium",
  imageSize = "medium",
  width = 340,
  children = null,
}) {
  const template = POPUP_TEMPLATES.find((item) => item.id === templateId);
  const useTemplate = template && template.id !== "default";
  return (
    <div
      style={{
        position: "relative",
        height,
        overflow: "hidden",
        borderRadius: 8,
        border: "1px solid #dfe3e8",
        background: "linear-gradient(135deg, #f6f6f7 0%, #ebedf0 100%)",
      }}
      aria-label="Sales popup preview"
    >
      {children}
      <div
        style={{
          position: "absolute",
          display: "flex",
          alignItems: "center",
          gap: 14,
          boxSizing: "border-box",
          width,
          maxWidth: "calc(100% - 24px)",
          padding: "14px 36px 14px 14px",
          background: useTemplate ? template.background : backgroundColor,
          color: useTemplate ? template.color : textColor,
          borderRadius: `${borderRadius}px`,
          boxShadow: SHADOWS[shadow] ?? SHADOWS.medium,
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif',
          ...(POSITION_STYLES[position] ?? POSITION_STYLES["bottom-right"]),
        }}
      >
        {showCloseButton && (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              top: 4,
              right: 6,
              width: 28,
              height: 28,
              lineHeight: "28px",
              textAlign: "center",
              fontSize: 18,
              opacity: 0.5,
            }}
          >
            &times;
          </span>
        )}
        <img
          src={SAMPLE_IMAGE}
          alt=""
          width={IMAGE_SIZES[imageSize] ?? 60}
          height={IMAGE_SIZES[imageSize] ?? 60}
          style={{
            flexShrink: 0,
            borderRadius: 10,
            objectFit: "cover",
            boxShadow: "0 1px 3px rgba(0, 0, 0, 0.12)",
          }}
        />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, lineHeight: 1.4, opacity: 0.75 }}>
            {notificationText} just purchased
          </div>
          <div
            style={{
              marginTop: 2,
              fontSize: 14,
              fontWeight: 600,
              lineHeight: 1.3,
              overflowWrap: "anywhere",
            }}
          >
            {productName}
          </div>
          <div style={{ marginTop: 4, fontSize: 11, opacity: 0.6 }}>
            {timeText}
          </div>
        </div>
      </div>
    </div>
  );
}
