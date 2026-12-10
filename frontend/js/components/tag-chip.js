// Reusable filter chip. Edit here to extend reusable filter chip.
import { el } from "../core/dom.js";
export function chip(label, href, active = false) {
  return el("a", { class: "chip", href, "aria-current": active ? "true" : null }, label);
}
