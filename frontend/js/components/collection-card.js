// Collection gallery card. Edit here to extend read-only collection card.
import { el, icon } from "../core/dom.js";
import { pageUrl } from "../core/router.js";
import { collectionAssets } from "../services/collection-service.js";
import { canReviewPreview } from "../services/rights-service.js";
import { getStorageProvider } from "../services/storage-provider.js";
export function collectionCard(collection, ctx) {
  const items = collectionAssets(collection.id, ctx.data, ctx.role);
  const cover = items.find(a => a.id === collection.coverAssetId && canReviewPreview(a, ctx.data, ctx.role)) ?? items.find(a => canReviewPreview(a, ctx.data, ctx.role));
  const path = cover ? getStorageProvider().previewPath(cover) : null;
  return el("a", { class: "collection-card", href: pageUrl("collections.html", { id: collection.id }) }, el("div", { class: "collection-card__cover" }, path ? el("img", { src: path, alt: `Cover for ${collection.title}`, loading: "lazy" }) : el("div", { class: "asset-card__restricted" }, icon("folder"), "No permitted preview")), el("div", { class: "collection-card__body" }, el("div", {}, el("h3", {}, collection.title), el("p", {}, `${items.length} assets`)), icon("arrow")));
}
