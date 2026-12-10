// Empty and error states. Edit here to extend empty and error states.
import { el, icon, linkButton } from "../core/dom.js";
export function emptyState(title, message, href, label = "Return to Discover") {
  return el("div", { class: "empty-state" }, icon("info"), el("h3", {}, title), el("p", {}, message), href ? linkButton(label, href, "secondary") : null);
}
