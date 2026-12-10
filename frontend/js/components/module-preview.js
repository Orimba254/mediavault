// Shared later-module preview component. Edit here to extend shared later-module preview component.
import { el, heading, notice, panel, linkButton } from "../core/dom.js";
import { has } from "../core/session.js";
import { emptyState } from "./empty-state.js";
export function preview(main, ctx, { title, description, batch, permission, permissions, render }) {
  main.append(heading(title, description, "MODULE PREVIEW"));
  if ((permission && !has(ctx.role, permission)) || (permissions && !permissions.some(p => has(ctx.role, p)))) {
    main.append(emptyState("Unavailable for this account", "Switch to an appropriate demonstration role. This is a client-side simulation, not security enforcement."));
    return;
  }
  main.append(notice(`Read-only foundation preview. Full ${title.toLowerCase()} workflows are scheduled for ${batch}. No changes or real submissions are made.`), render(ctx));
}
export function recordGrid(records, format) {
  return records.length ? el("div", { class: "card-grid" }, records.map(format)) : emptyState("No visible records", "There are no matching demonstration records.");
}
export function previewPanel(title, description, detail) {
  return panel(title, el("p", {}, description), detail ? el("p", { class: "small muted" }, detail) : null);
}
