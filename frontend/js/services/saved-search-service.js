// Saved filter presets. Edit here to change persistence and preset limits.
import { read, write } from '../core/storage.js';
export function savedSearches(ctx) {
  const key = `searches.${ctx.data['users-roles'].organizations[0].id}.${ctx.data.currentUser?.id??ctx.role.id}`;
  const stored = read(key, []);
  let items = Array.isArray(stored) ? stored.filter(x => x && typeof x.name === 'string' && x.filters && typeof x.filters === 'object') : [];
  return { list: () => items.slice(), save(name, filters) {
    name = name.trim().slice(0, 60); if (!name) return false;
    items = [{ name, filters: {...filters} }, ...items.filter(x => x.name !== name)].slice(0, 30);
    return write(key, items);
  }, remove(name) { items = items.filter(x => x.name !== name); return write(key, items); } };
}
