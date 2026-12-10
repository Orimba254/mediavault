// Keyword search form. Edit here to extend keyword search form.
import { el, icon } from "../core/dom.js";
export function searchBar(placeholder, value = "") {
  return el("form", { class: "search-bar", action: "library.html", method: "get", role: "search" }, icon("search"), el("label", { class: "sr-only", for: "global-search" }, "Search media library"), el("input", { id: "global-search", type: "search", name: "q", placeholder, value, autocomplete: "off" }), el("button", { class: "button button--primary search-bar__submit", type: "submit" }, "Search"));
}
