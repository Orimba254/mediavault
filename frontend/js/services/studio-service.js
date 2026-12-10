// Studio recipes and export authorization. Edit here to add formats and verified caption rules.
import { studioEligible,validateStudioSelection } from './studio-policy.js';
import { journal,commitOrganizationEvent } from './review-service.js';
export function eligibleAssets(ctx,tool,usage){return ctx.data.assets.assets.filter(a=>studioEligible(a,ctx.data,ctx.role,tool,usage));}
export function checkStudio(ctx,recipe){
  return validateStudioSelection(ctx.data,ctx.role,recipe.tool,recipe.usage,recipe.ids);
}
export function verifiedCaption(a){
  if(!a||a.verifiedMetadata?.status!=='verified')throw new Error('Verified metadata is required.');
  return `${a.title}. ${[a.programme,a.county==='—'?null:a.county,a.country,a.capturedDate].filter(Boolean).join(' · ')}.\n${a.description}\nCredit: ${a.credit}`;
}
export function fittedRect(sw,sh,dw,dh,mode='contain'){
  if(![sw,sh,dw,dh].every(n=>Number.isFinite(n)&&n>0)||!['contain','cover'].includes(mode))throw new Error('Invalid image dimensions or fit.');
  const scale=(mode==='cover'?Math.max:Math.min)(dw/sw,dh/sh),width=sw*scale,height=sh*scale;
  return {x:(dw-width)/2,y:(dh-height)/2,width,height};
}
export function validateDimensions(width,height){return Number.isInteger(width)&&Number.isInteger(height)&&width>=64&&height>=64&&width<=4096&&height<=4096&&width*height<=12000000;}
export function recordStudioExport(ctx,recipe,filename){
  const check=checkStudio(ctx,recipe);if(!check.ok)return check;
  const r=commitOrganizationEvent(ctx,'studio-export',{tool:recipe.tool,usage:recipe.usage,assetIds:recipe.ids,filename});
  return {...r,reason:r.message};
}
export function studioHistory(ctx){
  const map=new Map();
  for(const a of ctx.data.assets.assets){if(!ctx.role.permissions.includes('studio.use'))break;
    for(const u of a.usageLog.filter(u=>u.event==='studio-export-request'&&ctx.data['users-roles'].users.some(x=>x.id===u.actorId&&x.roleId===ctx.role.id))){
      const entry=map.get(u.id)??{...u,count:0};entry.count++;entry.followUpRequired||=u.followUpRequired;map.set(u.id,entry);
    }
  }return [...map.values()].sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt));
}
