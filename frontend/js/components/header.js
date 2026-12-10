// Shared application header. Edit here to extend shared application header.
import { config } from "../core/config.js";
import { el, icon, button } from "../core/dom.js";
import { toggleTheme } from "../core/theme.js";
import { canNavigate } from "../core/session.js";
export function renderHeader(container, ctx) {
  const { page, role, data } = ctx;
  const nav = el("nav", { class: "header__nav", "aria-label": "Primary navigation" }, config.primaryNav.filter(n=>canNavigate(n.id,role)).map(n => el("a", { class: "header__link", href: n.href, "aria-current": page === n.id ? "page" : null }, n.label)));
  const theme = button("", "ghost", "moon");
  theme.classList.add("button--icon");
  function updateTheme() {
    const dark = document.documentElement.dataset.theme === "dark";
    theme.replaceChildren(icon(dark ? "sun" : "moon"));
    theme.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    theme.title = theme.getAttribute("aria-label");
  }
  updateTheme();
  theme.addEventListener("click", () => {
    toggleTheme();
    updateTheme();
  });
  const menu = button("", "ghost", "menu");
  menu.classList.add("button--icon", "header__menu");
  menu.setAttribute("aria-label", "Open navigation");
  menu.setAttribute("aria-controls", "workspace-sidebar");
  menu.setAttribute("aria-expanded", "false");
  menu.id = "mobile-menu";
  const logout = button("Sign out", "ghost");logout.classList.add("header__logout");const feedback=el("p",{class:"header__feedback",role:"status"});logout.addEventListener("click", async()=>{logout.disabled=true;try{const r=await fetch("/api/logout",{method:"POST"});if(!r.ok&&r.status!==401)throw Error("Could not sign out. Try again.");location.replace("/login.html");}catch{feedback.textContent="Could not sign out. Retry when connected.";logout.disabled=false;}});
  const inbox=el('a',{href:'collaboration.html',class:'header__inbox small','aria-label':'Collaboration activity'},'Activity');
  if(typeof document.visibilityState==='string'){
    const poll=async()=>{if(document.visibilityState!=='visible')return;try{const r=await fetch('/api/collaboration/status',{cache:'no-store'});if(!r.ok)return;const d=await r.json();inbox.textContent=d.unread?`Activity (${d.unread})`:'Activity';}catch{}};poll();setInterval(poll,15000);
  }
  container.replaceChildren(el("header", { class: "header" }, menu, el("a", { class: "header__brand", href: "index.html", "aria-label": "MediaVault home" }, el("img", { src: config.brand.light, alt: "MediaVault", class: "header__brand-light" }), el("img", { src: config.brand.dark, alt: "MediaVault", class: "header__brand-dark" })), nav, el("div", { class: "header__actions" }, el("a",{href:"account.html",class:"small header__account"},data.currentUser?.displayName??role.label), inbox, config.features.themeSwitch ? theme : null, logout)),feedback);
}
