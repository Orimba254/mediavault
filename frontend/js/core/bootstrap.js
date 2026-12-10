// Application shell initialization and error handling. Edit here to extend application shell initialization and error handling.
import { loadData } from "../services/data-service.js";
import { getRole,canNavigate } from "./session.js";
import { renderHeader } from "../components/header.js";
import { renderSidebar } from "../components/sidebar.js";
import { renderFooter } from "../components/footer.js";
import { emptyState } from "../components/empty-state.js";
import { applyTheme } from "./theme.js";
export async function bootstrap(page, render) {
  applyTheme();
  const main = document.querySelector("#main-content");
  try {
    const data = await loadData(page);
    const role = getRole(data["users-roles"].roles, data.currentUser);
    const ctx = { page, data, role };
    renderHeader(document.querySelector("#app-header"), ctx);
    renderSidebar(document.querySelector("#app-sidebar"), ctx);
    renderFooter(document.querySelector("#app-footer"));
    main.replaceChildren();
    if(!canNavigate(page,role,data.subscription))main.append(emptyState("Access restricted","Your account does not have permission to use this module.","index.html","Return to Discover"));else await render(main, ctx);
    // Private media is not service-worker cached in the connected edition.
  } catch (error) {
    console.error(error);
    main.replaceChildren(emptyState("Unable to load MediaVault", "Check your connection and sign-in session, then reload. If running locally, ensure MediaVault is started with npm start.", "index.html", "Reload Discover"));
  } finally {
    main.removeAttribute("aria-busy");
  }
}
