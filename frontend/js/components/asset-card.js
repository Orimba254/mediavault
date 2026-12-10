// Read-only media card. Edit here to extend read-only media card.
import { el, icon } from "../core/dom.js";
import { pageUrl } from "../core/router.js";
import { canReviewPreview, statusFor } from "../services/rights-service.js";
import { getStorageProvider } from "../services/storage-provider.js";
export function assetCard(asset, ctx) {
  const { data, role } = ctx;
  const status = statusFor(asset, data);
  const path = canReviewPreview(asset, data, role) ? getStorageProvider().previewPath(asset) : null;
  const type = data.taxonomy.assetTypes.find(t => t.id === asset.type)?.label ?? asset.type;
  const typeIcon = asset.type === "video" ? "video" : asset.type === "photo" ? "images" : "document";
  return el("a", { class: "asset-card", href: pageUrl("asset.html", { id: asset.id }) }, el("div", { class: "asset-card__image" }, path ? el("img", { src: path, alt: asset.verifiedMetadata.altText, loading: "lazy" }) : el("div", { class: "asset-card__restricted" }, icon("lock"), "Preview restricted"), el("span", { class: "asset-card__type" }, icon(typeIcon), type)), el("div", { class: "asset-card__body" }, el("h3", { class: "asset-card__title" }, asset.title), el("p", { class: "asset-card__meta" }, [asset.county, asset.programme, null].filter(Boolean).join(" · ")), el("p", { class: "asset-card__status" }, el("span", { class: `badge badge--${status === "Approved" ? "success" : status === "Withdrawn" || status === "Safeguarding hold" ? "danger" : "warning"}` }, status))));
}
