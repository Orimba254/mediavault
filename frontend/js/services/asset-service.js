// Read-only asset access. Edit here to extend read-only asset access.
import { canList } from "./rights-service.js";
export function visibleAssets(data, role) {
  return data.assets.assets.filter(a => canList(a, data, role));
}
export function recentAssets(data, role, limit) {
  return visibleAssets(data, role).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}
