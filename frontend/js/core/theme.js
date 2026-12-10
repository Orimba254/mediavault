// Theme preference and immediate initialization. Edit here to extend theme preference and immediate initialization.
import { config } from "./config.js";
import { read, write } from "./storage.js";
export function getTheme() {
  const saved = read("theme");
  return config.themes.includes(saved) ? saved : config.defaultTheme;
}
export function applyTheme(theme = getTheme()) {
  const next = config.themes.includes(theme) ? theme : config.defaultTheme;
  document.documentElement.dataset.theme = next;
  write("theme", next);
  return next;
}
export function toggleTheme() {
  return applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
}
applyTheme();
