// Personal browser-local favorites. Edit here to change persistence; scope by organization and account.
import { read, write } from '../core/storage.js';
export function favorites(ctx) {
  const key = `favorites.${ctx.data['users-roles'].organizations[0].id}.${ctx.data.currentUser?.id??ctx.role.id}`;
  const stored = read(key, []);
  const ids = new Set(Array.isArray(stored) ? stored.filter(x => typeof x === 'string') : []);
  return { list:()=>[...ids], has: id => ids.has(id), toggle(id) { if (ids.has(id)) ids.delete(id); else ids.add(id); return write(key, [...ids]); } };
}
