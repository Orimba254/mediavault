// Safe DOM helpers and common UI primitives. Edit here to extend safe dom helpers and common ui primitives.
const SVG_NS = "http://www.w3.org/2000/svg";
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key === "checked" || key === "disabled") node[key] = Boolean(value);
    else node.setAttribute(key, value === true ? "" : String(value));
  }
  for (const child of children.flat(Infinity)) if (child !== null && child !== undefined) node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  return node;
}
export function icon(name) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(SVG_NS, "use");
  use.setAttribute("href", `assets/icons/icons.svg#${name}`);
  svg.append(use);
  return svg;
}
export function linkButton(label, href, kind = "primary", symbol) {
  return el("a", { class: `button button--${kind}`, href }, symbol ? icon(symbol) : null, label);
}
export function button(label, kind = "secondary", symbol) {
  return el("button", { class: `button button--${kind}`, type: "button" }, symbol ? icon(symbol) : null, label);
}
export function heading(title, description, kicker = "MEDIA WORKSPACE") {
  return el("header", { class: "page-heading" }, el("div", {}, el("p", { class: "eyebrow" }, kicker), el("h1", {}, title), el("p", {}, description)));
}
export function notice(text) {
  return el("div", { class: "page-notice" }, icon("info"), el("p", {}, text));
}
export function panel(title, ...children) {
  return el("section", { class: "panel" }, el("h3", {}, title), ...children);
}
export function sectionTitle(title, description, href, label = "View all") {
  return el("div", { class: "section-title" }, el("div", {}, el("h2", {}, title), description ? el("p", { class: "muted small" }, description) : null), href ? el("a", { href, class: "small" }, label, " →") : null);
}
