// Application footer. Edit here to extend application footer.
import { config } from "../core/config.js";
import { el } from "../core/dom.js";
export function renderFooter(container) {
  container.replaceChildren(el("footer", { class: "footer" }, el("span", {}, `${config.productName} · ${config.slogan}`), el("span", {}, `${config.batchLabel} · ${config.notices.demo}`)));
}
