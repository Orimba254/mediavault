// Validated local demo review events. Edit here to extend review commands and replay rules.
// Extension point: replace the browser journal with authenticated server transactions in Phase 2.
import { read, write } from '../core/storage.js';
import { applyStudioEvent } from './studio-policy.js';
import { applyWorkspaceEvent } from './workspace-policy.js';
import { applyCollectionEvent } from './collection-policy.js';
import { rightsFor, canList, usageAllowed } from './rights-service.js';
const key = 'batch3-review-events-v1';
export const permissionNames = ['internal','website','social','thirdPartyCommercial','donorDistribution','partnerDistribution'];
export const audiences = ['staff','partner','donor','public'];
const statusNames = ['approved','pending','unknown','rejected'];
const text = (v,max=500) => typeof v==='string' && v.length<=max;
export function journal(){const events=read(key,[]);return Array.isArray(events)?events:[];}
export function applyEvent(data,event){
  if(!event || !text(event.id,100) || !Number.isFinite(Date.parse(event.at))) return false;
  const actor=data['users-roles'].users.find(u=>u.id===event.actorId);
  const role=data['users-roles'].roles.find(r=>r.id===actor?.roleId);
  if(role && actor && ['collection-save','collection-delete','portal-save','share-create','share-revoke'].includes(event.kind)) return applyCollectionEvent(data,event,actor,role);
  if(role && actor && event.kind==='studio-export') return applyStudioEvent(data,event,actor,role);
  if(role && actor && typeof event.kind==='string' && event.kind.startsWith('workspace-')) return applyWorkspaceEvent(data,event,actor,role);
  if(event.kind==='metadata-batch'){
    const p=event.payload??{};if(!role?.permissions.includes('asset.edit')||!Array.isArray(p.ids)||!p.ids.length||p.ids.length>500||new Set(p.ids).size!==p.ids.length||typeof p.county!=='string'||typeof p.theme!=='string'||(p.county&&!data.taxonomy.counties.includes(p.county))||(p.theme&&!data.taxonomy.thematicAreas.includes(p.theme))||!Array.isArray(p.tags)||p.tags.length>30||!p.tags.every(t=>text(t,80)))return false;
    const targets=p.ids.map(id=>data.assets.assets.find(a=>a.id===id&&a.organizationId===actor.organizationId));if(targets.some(a=>!a))return false;
    for(const a of targets){if(p.county){a.county=p.county;const countyId='col-'+p.county.toLowerCase();if(data.collections.collections.some(c=>c.id===countyId)){a.collections=a.collections.filter(id=>!data.taxonomy.counties.map(c=>'col-'+c.toLowerCase()).includes(id));a.collections.push(countyId);}}if(p.theme)a.thematicArea=p.theme;if(p.tags.length)a.draftMetadata={tags:[...new Set([...(a.draftMetadata?.tags??[]),...p.tags])].slice(0,100)};a.verifiedMetadata.status='pending';}return true;
  }
  const a=data.assets.assets.find(a=>a.id===event.assetId && a.organizationId===actor?.organizationId);
  if(!role || !a || !canList(a,data,role,Date.parse(event.at))) return false;
  const r=rightsFor(a,data), p=event.payload??{};
  if(!r) return false;
  if(event.kind==='metadata-edit'){
    if(!role.permissions.includes('asset.edit')||!text(p.title,120)||!p.title.trim()||!text(p.description,5000)||!text(p.credit,500)||!text(p.note,500)||!p.note.trim()||!data.taxonomy.counties.includes(p.county)||!data.taxonomy.thematicAreas.includes(p.theme)||!text(p.intervention,200)||!text(p.altText,300)||!Array.isArray(p.tags)||p.tags.length>40||!p.tags.every(t=>text(t,80))||!['pending','verified'].includes(p.status))return false;
    if(p.programme!==undefined&&!data.taxonomy.programmes.includes(p.programme)||p.country!==undefined&&!data.taxonomy.countries.includes(p.country))return false;
    if(p.capturedDate!==null&&(!/^\d{4}-\d{2}-\d{2}$/.test(p.capturedDate)||!Number.isFinite(Date.parse(p.capturedDate))||new Date(p.capturedDate).toISOString().slice(0,10)!==p.capturedDate))return false;
    if(p.status==='verified'&&(!p.description.trim()||!p.credit.trim()||!p.intervention.trim()||!p.altText.trim()||!p.capturedDate))return false;
    Object.assign(a,{...(p.programme!==undefined?{programme:p.programme}:{}),...(p.country!==undefined?{country:p.country}:{}),title:p.title.trim(),description:p.description,credit:p.credit,county:p.county,thematicArea:p.theme,intervention:p.intervention,capturedDate:p.capturedDate});a.verifiedMetadata={status:p.status,tags:[...new Set(p.tags)],altText:p.altText,verificationNote:p.note,reviewedBy:actor.id,reviewedAt:event.at};return true;
  }
  if(event.kind==='suggestion'){
    if(!role.permissions.includes('asset.edit'))return false;
    const s=a.aiSuggestedMetadata.find(s=>s.id===p.suggestionId);
    if(!s || s.verifiedAt || !['accepted','rejected','suggested'].includes(p.status))return false;
    s.status=p.status;s.reviewedByUserId=actor.id;s.reviewedAt=event.at;
    return true;
  }
  if(event.kind==='verify-suggestion'){
    if(!role.permissions.includes('asset.edit') || !text(p.note) || !p.note.trim())return false;
    const s=a.aiSuggestedMetadata.find(s=>s.id===p.suggestionId);
    if(!s || s.status!=='accepted' || !['tag','description'].includes(s.field) || s.verifiedAt)return false;
    s.verifiedAt=event.at;s.verifiedByUserId=actor.id;s.verificationNote=p.note;
    if(s.field==='tag')a.verifiedMetadata.tags=[...new Set([...a.verifiedMetadata.tags,s.value])];
    else a.description=s.value;
    return true;
  }
  if(event.kind==='rights-edit'){
    if(!role.permissions.includes('rights.manage') || r.consent.status==='withdrawn' || !statusNames.includes(p.status))return false;
    if(!permissionNames.every(k=>typeof p.permissions?.[k]==='boolean') || !Array.isArray(p.allowedAudiences) || !p.allowedAudiences.every(v=>audiences.includes(v)) || typeof p.safeguardingFlag!=='boolean')return false;
    if(p.embargoDate!==null && (!text(p.embargoDate,10)||!/^\d{4}-\d{2}-\d{2}$/.test(p.embargoDate)||!Number.isFinite(Date.parse(p.embargoDate))||new Date(p.embargoDate).toISOString().slice(0,10)!==p.embargoDate))return false;
    if(!text(p.copyrightHolder,200)||!text(p.license,200)||!text(p.evidenceReference,200)||!text(p.restriction)||!text(p.note)||!p.note.trim())return false;
    r.consent={...r.consent,status:p.status,evidenceReference:p.evidenceReference||null,reviewedByUserId:actor.id,reviewedAt:event.at};
    r.permissions=Object.fromEntries(permissionNames.map(k=>[k,p.status==='approved'&&p.permissions[k]]));
    r.allowedAudiences=[...new Set(p.allowedAudiences)];r.safeguardingFlag=p.safeguardingFlag;r.embargoDate=p.embargoDate;
    r.copyrightHolder=p.copyrightHolder;r.license=p.license;r.restrictions=[p.restriction].filter(Boolean);
    r.publicationApprovalHistory.push({decision:'rights-updated: '+p.status,actorId:actor.id,at:event.at,note:p.note});
    Object.assign(a,{consentStatus:p.status,safeguardingFlag:r.safeguardingFlag,embargoDate:r.embargoDate});return true;
  }
  if(event.kind==='withdraw'){
    if(!role.permissions.includes('rights.manage')||r.consent.status==='withdrawn'||!text(p.note)||!p.note.trim())return false;
    r.consent={...r.consent,status:'withdrawn',withdrawnAt:event.at,reviewedAt:event.at,reviewedByUserId:actor.id};
    r.permissions=Object.fromEntries(permissionNames.map(k=>[k,false]));r.allowedAudiences=[];
    r.followUpRequired=true;a.consentStatus='withdrawn';
    for(const u of a.usageLog)u.followUpRequired=true;
    r.publicationApprovalHistory.push({decision:'consent-withdrawn',actorId:actor.id,at:event.at,note:p.note});return true;
  }
  if(event.kind==='download'){
    // Replay historical requests as history, independent of today's embargo clock.
    if(!usageAllowed(a,data,role,p.usage,Date.parse(event.at)) || p.versionId!==a.versionHistory.find(v=>v.kind==='placeholder')?.id)return false;
    const audience=['public','partner','donor'].includes(role.id)?role.id:'staff';
    if(p.audience!==audience)return false;
    a.usageLog.push({id:event.id,event:'demo-placeholder-download-request',actorId:actor.id,audience:p.audience,usage:p.usage,occurredAt:event.at,followUpRequired:r.consent.status==='withdrawn',demo:true});return true;
  }
  return false;
}
export function replayReviews(data,events=journal()){
  const seen=new Set();for(const e of events){if(e && !seen.has(e.id)){applyEvent(data,e);seen.add(e.id);}}
  return data;
}
export function commitReview(ctx,assetId,kind,payload){
  // Transitional synchronous bridge for existing page controllers; local server only.
  try{const xhr=new XMLHttpRequest();xhr.open('POST','/api/events',false);xhr.setRequestHeader('Content-Type','application/json');xhr.send(JSON.stringify({assetId,kind,payload,revision:ctx.data.reviewRevision}));const r=JSON.parse(xhr.responseText);if(xhr.status!==200)return {ok:false,message:r.message||'Save failed.'};Object.assign(ctx.data,r.data);return {ok:true,persisted:true,message:r.message};}catch(e){return {ok:false,message:'Unable to save: '+e.message};}
}
export function commitOrganizationEvent(ctx,kind,payload){return commitReview(ctx,null,kind,payload);}
