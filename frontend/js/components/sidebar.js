// Responsive workspace navigation. Edit here to extend responsive workspace navigation.
import {canNavigate} from "../core/session.js";
import { config } from "../core/config.js";
import { el, icon } from "../core/dom.js";
export function renderSidebar(container, { page, role, data }) {
  const organization=data?.["users-roles"]?.organizations?.[0];const name=organization?.name||config.organizationLabel;const initials=organization?.id&&organization.id!==config.organizationId?name.split(/\s+/).slice(0,3).map(w=>w[0]).join("").toUpperCase():"MWA";
  function group(label, items) {
    if(!items.some(n=>canNavigate(n.id,role,data?.subscription)))return null;
    return el("div", { class: "sidebar__group" }, el("p", { class: "sidebar__label" }, label), items.filter(n=>canNavigate(n.id,role,data?.subscription)).map(n => el("a", { class: "sidebar__link", href: n.href, "aria-current": page === n.id ? "page" : null }, icon(n.icon), n.label)));
  }
  const sidebar = el("aside", { class: "sidebar", id: "workspace-sidebar" }, el("div", { class: "sidebar__workspace" }, el("div", { class: "sidebar__monogram", "aria-hidden": "true" }, data?.organizationBrand?.logo?el("img",{src:"/api/brand/logo",alt:"",class:"tenant-logo"}):initials), el("div", {}, el("strong", {}, name), el("small", {}, "Private archive"))), el("nav", { "aria-label": "Workspace navigation" }, group("Media", config.primaryNav), group("Creative & field tools", config.secondaryNav.filter(n=>["intelligence","field","studio","workflows","editorial"].includes(n.id))), group("Governance & distribution", config.secondaryNav.filter(n=>["portal","rights","archive-integrity","storage","analytics"].includes(n.id))), group("Account & collaboration", config.secondaryNav.filter(n=>["users","collaboration","organization","account"].includes(n.id)))), el("p", { class: "sidebar__foot" }, config.batchLabel, " · ", config.notices.role));
  const overlay = el("div", { class: "sidebar-backdrop", hidden: true });
  const main=document.querySelector("#main-content"),footer=document.querySelector("#app-footer");
  container.replaceChildren(sidebar, overlay);
  const menu = document.querySelector("#mobile-menu");
  function setOpen(open, restore = false) {
    sidebar.dataset.open = String(open);
    if(main)main.inert=open;if(footer)footer.inert=open;
    document.documentElement.classList?.toggle("navigation-open",open);
    overlay.hidden = !open;
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    menu.replaceChildren(icon(open ? "close" : "menu"));
    if (open) sidebar.querySelector("a")?.focus(); else if (restore) menu.focus();
  }
  menu.addEventListener("click", () => setOpen(sidebar.dataset.open !== "true", true));
  overlay.addEventListener("click", () => setOpen(false, true));
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && sidebar.dataset.open === "true") { e.preventDefault();setOpen(false, true); }
    if(e.key==="Tab"&&sidebar.dataset.open==="true"){const links=[...sidebar.querySelectorAll("a[href]")], cycle=[menu,...links];const i=cycle.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();cycle.at(-1)?.focus();}else if(!e.shiftKey&&(i===cycle.length-1||i<0)){e.preventDefault();menu.focus();}}
  });
  matchMedia("(min-width:901px)").addEventListener("change", e => {
    if (e.matches) setOpen(false);
  });
}
