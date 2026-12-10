// Status toast. Edit here to extend status toast.
import { el } from "../core/dom.js";
export function toast(message) {
  const target = document.querySelector("#toast-region");
  if (!target) return;
  target.replaceChildren(el("div", { class: "toast" }, message));
  setTimeout(() => target.replaceChildren(), 4000);
}
