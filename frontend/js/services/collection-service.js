// Collection hierarchy and membership queries. Edit here to extend gallery discovery.
import { visibleAssets } from './asset-service.js';
import { canManageCollections } from './collection-policy.js';
import { commitOrganizationEvent } from './review-service.js';
export function collectionAssets(id,data,role){return visibleAssets(data,role).filter(a=>a.collections.includes(id));}
export function visibleCollections(data,role){
  const org=data['users-roles'].organizations[0].id;
  const all=data.collections.collections.filter(c=>c.organizationId===org);
  if(canManageCollections(role))return all;
  const p=data.portals.portals.find(p=>p.organizationId===org&&p.roleIds.includes(role.id));
  return all.filter(c=>p?.collectionIds.includes(c.id)&&collectionAssets(c.id,data,role).length>0);
}
export function childCollections(parentId,data,role){const visible=visibleCollections(data,role);return visible.filter(c=>parentId===null?(!c.parentId||!visible.some(v=>v.id===c.parentId)):c.parentId===parentId);}
export function collectionTrail(id,data,role){const visible=visibleCollections(data,role),seen=new Set(),trail=[];let current=visible.find(c=>c.id===id);while(current&&!seen.has(current.id)){seen.add(current.id);trail.unshift(current);current=visible.find(c=>c.id===current.parentId);}return trail;}
export function saveCollection(ctx,patch){return commitOrganizationEvent(ctx,'collection-save',patch);}
export function deleteCollection(ctx,id){return commitOrganizationEvent(ctx,'collection-delete',{id});}
export function newCollectionId(){return 'col-local-'+(globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2));}
