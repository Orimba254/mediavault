// Audience projection and local share-link simulation. Edit here to extend curated portal visibility.
import { canManagePortals, audienceRole } from './collection-policy.js';
import { isPreviewAllowed } from './rights-service.js';
import { commitOrganizationEvent } from './review-service.js';
export function availablePortals(ctx){const org=ctx.data['users-roles'].organizations[0].id;return ctx.data.portals.portals.filter(p=>p.organizationId===org&&(canManagePortals(ctx.role)||p.roleIds.includes(ctx.role.id)));}
export function portalProjection(ctx,id,shareId=null,now=Date.now()){
  const p=availablePortals(ctx).find(p=>p.id===id);if(!p)return null;
  const role=audienceRole(ctx.data,p.audience);if(!role)return null;
  let ids=p.collectionIds;let share=null;
  if(shareId){share=(ctx.data.portalShares??[]).find(s=>s.id===shareId&&s.portalId===p.id&&s.organizationId===p.organizationId);if(!share||share.revokedAt||!Number.isFinite(Date.parse(share.expiresAt))||Date.parse(share.expiresAt)<=now)return null;ids=ids.filter(id=>share.collectionIds.includes(id));}
  const collections=ctx.data.collections.collections.filter(c=>c.organizationId===p.organizationId&&ids.includes(c.id));
  const assets=ctx.data.assets.assets.filter(a=>a.organizationId===p.organizationId&&a.collections.some(id=>ids.includes(id))&&isPreviewAllowed(a,ctx.data,role,now));
  return {portal:p,role,collections,assets,share};
}
export function savePortal(ctx,patch){return commitOrganizationEvent(ctx,'portal-save',patch);}
export function createShare(ctx,portalId,title,collectionIds,days){
  if(![1,7,14,30].includes(days))return {ok:false,message:'Choose a supported expiry.'};
  const id='share-'+(globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2));
  const result=commitOrganizationEvent(ctx,'share-create',{id,portalId,title,collectionIds,expiresAt:new Date(Date.now()+days*86400000).toISOString()});return {...result,id};
}
export function revokeShare(ctx,id){return commitOrganizationEvent(ctx,'share-revoke',{id});}
