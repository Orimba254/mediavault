// Validated gallery, portal and sharing mutations. Edit here to extend the demo event policy.
// Extension point: replace with transactional server-side authorization in Phase 2.
import { isPreviewAllowed } from './rights-service.js';
export const canManageCollections = role => role?.permissions.includes('asset.edit') && role.permissions.includes('portal.manage');
export const canManagePortals = role => role?.permissions.includes('portal.manage');
export const audienceRole = (data, audience) => data['users-roles'].roles.find(r=>r.id===audience);
const validText=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const unique=a=>Array.isArray(a)&&new Set(a).size===a.length;
export function applyCollectionEvent(data,e,actor,role){
  const p=e.payload??{},org=actor.organizationId,cols=data.collections.collections,assets=data.assets.assets,portals=data.portals.portals;
  const col=id=>cols.find(c=>c.id===id&&c.organizationId===org);
  const asset=id=>assets.find(a=>a.id===id&&a.organizationId===org);
  const portal=id=>portals.find(p=>p.id===id&&p.organizationId===org);
  const shares=data.portalShares??(data.portalShares=[]);
  if(e.kind==='collection-save'){
    if(!canManageCollections(role)||!validText(p.id,100)||!validText(p.title,120)||typeof p.description!=='string'||p.description.length>500||typeof p.featured!=='boolean'||!unique(p.assetIds)||!p.assetIds.every(id=>asset(id)))return false;
    const existing=col(p.id);if(!existing&&(!p.id.startsWith('col-local-')||cols.some(c=>c.id===p.id)))return false;
    if(p.parentId!==null&&!col(p.parentId))return false;
    const seen=new Set([p.id]);let cursor=p.parentId;
    while(cursor!==null){if(seen.has(cursor))return false;seen.add(cursor);const parent=col(cursor);if(!parent)return false;cursor=parent.parentId;}
    if(p.coverAssetId!==null&&(!p.assetIds.includes(p.coverAssetId)||!isPreviewAllowed(asset(p.coverAssetId),data,role,Date.parse(e.at))))return false;
    const record={id:p.id,title:p.title.trim(),description:p.description.trim(),parentId:p.parentId,coverAssetId:p.coverAssetId,featured:p.featured,organizationId:org,demo:false};
    if(existing)Object.assign(existing,record);else{cols.push(record);const staff=portals.find(v=>v.audience==='staff'&&v.organizationId===org);if(staff)staff.collectionIds.push(p.id);}
    for(const a of assets.filter(a=>a.organizationId===org)){a.collections=a.collections.filter(id=>id!==p.id);if(p.assetIds.includes(a.id))a.collections.push(p.id);}
    return true;
  }
  if(e.kind==='collection-delete'){
    const c=col(p.id);if(!canManageCollections(role)||!c||cols.some(x=>x.parentId===c.id)||assets.some(a=>a.collections.includes(c.id)))return false;
    cols.splice(cols.indexOf(c),1);for(const v of portals.filter(v=>v.organizationId===org))v.collectionIds=v.collectionIds.filter(id=>id!==c.id);return true;
  }
  if(e.kind==='portal-save'){
    const v=portal(p.id);if(!canManagePortals(role)||!v||!validText(p.title,120)||typeof p.description!=='string'||p.description.length>500||!unique(p.collectionIds)||!p.collectionIds.every(id=>col(id)))return false;
    v.displayTitle=p.title.trim();v.description=p.description.trim();v.collectionIds=[...p.collectionIds];return true;
  }
  if(e.kind==='share-create'){
    const v=portal(p.portalId),expiry=Date.parse(p.expiresAt),created=Date.parse(e.at);
    if(!canManagePortals(role)||!v||!validText(p.id,100)||!p.id.startsWith('share-')||shares.some(s=>s.id===p.id)||!validText(p.title,120)||!unique(p.collectionIds)||!p.collectionIds.length||!p.collectionIds.every(id=>v.collectionIds.includes(id)&&col(id))||!Number.isFinite(expiry)||expiry<=created||expiry-created>30*86400000+1000)return false;
    shares.push({id:p.id,organizationId:org,portalId:v.id,title:p.title.trim(),collectionIds:[...p.collectionIds],expiresAt:p.expiresAt,createdAt:e.at,revokedAt:null,demo:false});return true;
  }
  if(e.kind==='share-revoke'){
    const s=shares.find(s=>s.id===p.id&&s.organizationId===org);if(!canManagePortals(role)||!s||s.revokedAt)return false;s.revokedAt=e.at;return true;
  }
  return false;
}
