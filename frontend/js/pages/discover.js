// Discover homepage and data-backed previews. Edit here to extend discover homepage and data-backed previews.
import { bootstrap } from "../core/bootstrap.js";
import { config } from "../core/config.js";
import { el, linkButton, sectionTitle } from "../core/dom.js";
import { pageUrl } from "../core/router.js";
import { searchBar } from "../components/search-bar.js";
import { chip } from "../components/tag-chip.js";
import { assetCard } from "../components/asset-card.js";
import { collectionCard } from "../components/collection-card.js";
import { emptyState } from "../components/empty-state.js";
import { statusFor, canReviewPreview } from "../services/rights-service.js";
import { recentAssets, visibleAssets } from "../services/asset-service.js";
import { visibleCollections } from "../services/collection-service.js";
bootstrap("discover", (main, ctx) => {
  const { data, role } = ctx;
  const copy = data["demo-content"].discover;
  const collections = visibleCollections(data, role).filter(c => c.featured);
  const recent = recentAssets(data, role, copy.recentlyAddedLimit);
  const inventory=visibleAssets(data,role);
  const countyCount=new Set(inventory.map(a=>a.county).filter(c=>data.taxonomy.counties.includes(c))).size;
  const overview=el("section",{class:"discover-overview","aria-label":"Your archive overview"}, ...[[String(inventory.length),"Visible media", "library.html"],[String(visibleCollections(data,role).length),"Visible collections","collections.html"],[String(countyCount),"Counties represented","library.html"]].map(([value,label,href])=>el("a",{class:"discover-metric",href},el("strong",{},value),el("span",{},label))));
  main.classList.add("app-main--discover");
  const heroAssets=recent.filter(a=>canReviewPreview(a,data,role)).slice(0,3);
  const hero = el("section", { class: "discover-hero", "aria-labelledby": "hero-title" }, el("div", { class: "discover-hero__copy" }, el("p", { class: "eyebrow" }, data["users-roles"].organizations[0]?.name||config.organizationLabel, " · Visual archive"), el("h1", { id: "hero-title" }, copy.headline), el("p", {}, copy.subline), el("div", { class: "button-group" }, linkButton("Explore library", "library.html", "primary", "arrow"), linkButton("View collections", "collections.html", "secondary"))), el("div", { class: "discover-hero__visual", "aria-label": "Photographs from the private archive" }, heroAssets.map(a => el("div", { class: "discover-hero__tile" }, el("img", { src:a.storage.previewPath, alt:a.title })))));
  const search = el("section", { class: "discover-search", "aria-label": "Media discovery" }, el("p", { class: "discover-search__heading" }, "Find the right asset"), config.features.previewSearch ? searchBar(copy.searchPlaceholder) : null, el("div", { class: "chips" }, chip("All assets", "library.html", true), data.taxonomy.assetTypes.map(t => chip(t.label, pageUrl("library.html", { type: t.id })))), el("p", { class: "search-bar__hint" }, "Search titles, captions, counties and tags."));
  const shortcuts = el("section", {class:"discover-shortcuts", "aria-label":"Quick access"}, linkButton("All media", "library.html", "secondary", "images"), linkButton("My favorites", pageUrl("library.html", {favorites:"1"}), "secondary"), linkButton("Browse collections", "collections.html", "secondary", "folder"));
  const reviewQueue=["admin","communications-manager"].includes(role.id)?el("section",{class:"discover-review-queue","aria-label":"Archive review priorities"},el("div",{},el("p",{class:"eyebrow"},"YOUR NEXT ACTIONS"),el("h2",{},"Archive review"),el("p",{class:"small muted"},"Editorial and consent decisions remain separate from original-media verification.")),el("div",{class:"discover-review-links"},el("a",{href:"archive-integrity.html?filter=metadata",class:"discover-review-link"},el("strong",{},String(inventory.filter(a=>a.verifiedMetadata?.status!=="verified").length)),el("span",{},"Metadata awaiting review")),el("a",{href:"archive-integrity.html?filter=consent",class:"discover-review-link"},el("strong",{},String(inventory.filter(a=>["Pending","Unknown"].includes(statusFor(a,data))).length)),el("span",{},"Consent awaiting review")),linkButton("Open archive integrity","archive-integrity.html","secondary","shield"))):null;
  main.append(el("div", { class: "discover-label" }, el("span", { class: "badge" }, config.batchLabel), el("span", { class: "muted small" }, "Private media archive")), hero, overview, search, shortcuts, reviewQueue, el("section", { class: "page-section" }, sectionTitle("Featured collections", "Curated thematic galleries", "collections.html"), collections.length ? el("div", { class: "card-grid" }, collections.map(c => collectionCard(c, ctx))) : emptyState("No featured collections", "No collections are visible for your account.")), el("section", { class: "page-section" }, sectionTitle("Recently added", "Browse the latest photographs", "library.html"), recent.length ? el("div", { class: "asset-grid" }, recent.map(a => assetCard(a, ctx))) : emptyState("No visible media", "No media is available to your account.")));
});
