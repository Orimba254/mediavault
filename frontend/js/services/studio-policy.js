// Studio eligibility and journal replay. Edit here to change export policy and limits.
import { usageAllowed } from './rights-service.js';
import { getStorageProvider } from './storage-provider.js';
export const studioTools=['smart-resize','contact-sheets','caption-assistant','watermark-manager','brand-templates','media-kits','photo-essay','export-center'];
export const singleTools=['smart-resize','caption-assistant','watermark-manager','brand-templates','export-center'];
export const photoTools=['smart-resize','watermark-manager','brand-templates','export-center'];
export const verifiedTools=['caption-assistant','brand-templates','media-kits','photo-essay','contact-sheets'];
export const maxStudioAssets=12;
export function studioEligible(a,data,role,tool,usage,now=Date.now()){
  return Boolean(studioTools.includes(tool)&&role?.permissions.includes('studio.use')&&a&&usageAllowed(a,data,role,usage,now)&&getStorageProvider().previewPath(a)&&(!photoTools.includes(tool)||a.type==='photo')&&(!verifiedTools.includes(tool)||a.verifiedMetadata?.status==='verified'));
}
export function validateStudioSelection(data,role,tool,usage,ids,now=Date.now()){
  if(!Array.isArray(ids)||!ids.length||ids.length>maxStudioAssets||new Set(ids).size!==ids.length||(singleTools.includes(tool)&&ids.length!==1))return {ok:false,reason:'Choose the required number of eligible assets (maximum 12).'};
  const assets=ids.map(id=>data.assets.assets.find(a=>a.id===id));
  if(!assets.every(a=>studioEligible(a,data,role,tool,usage,now)))return {ok:false,reason:'One or more assets are unavailable for this tool or intended usage. Check consent, audience, verified metadata and role.'};
  return {ok:true,assets};
}
export function applyStudioEvent(data,event,actor,role){
  const p=event.payload??{};
  if(event.kind!=='studio-export'||typeof p.filename!=='string'||p.filename.length>120||!/^mediavault-[a-z0-9-]+\.(png|jpg|webp|txt|zip|html)$/.test(p.filename))return false;
  const check=validateStudioSelection(data,role,p.tool,p.usage,p.assetIds,Date.parse(event.at));
  if(!check.ok||!check.assets.every(a=>a.organizationId===actor.organizationId))return false;
  for(const a of check.assets)a.usageLog.push({id:event.id,event:'studio-export-request',actorId:actor.id,audience:'staff',usage:p.usage,occurredAt:event.at,followUpRequired:false,demo:false,studioTool:p.tool,filename:p.filename});
  return true;
}
