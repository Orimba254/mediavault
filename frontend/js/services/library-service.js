// Library views and server-backed editing. Edit here to add filter and metadata rules.
import {commitOrganizationEvent} from './review-service.js';
import { canList, statusFor } from './rights-service.js';
export function sortAssets(assets, sort = 'recent') {
  return [...assets].sort((a,b) => sort === 'title' ? a.title.localeCompare(b.title) : sort === 'oldest' ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt));
}
export function libraryResults(assets, ctx, filters, favs) {
  return sortAssets(assets.filter(a => canList(a,ctx.data,ctx.role) && (!filters.theme || a.thematicArea === filters.theme) && (!filters.status || statusFor(a,ctx.data) === filters.status) && (!filters.favorites || favs.has(a.id))), filters.sort);
}
export function editMetadata(assets,ids,patch,ctx){return commitOrganizationEvent(ctx,'metadata-batch',{ids:[...ids],...patch});}
