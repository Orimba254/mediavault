// Private communications request register. Approval is editorial only; never changes media rights.
import {randomUUID} from 'node:crypto';
import {canReviewPreview,usageAllowed} from '../frontend/js/services/rights-service.js';
const managers=['admin','communications-manager'], allowed=[...managers,'staff','field-contributor'];
const usages=['internal','website','social','donorDistribution','partnerDistribution'];
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const text=(v,max,min=1)=>{if(typeof v!=='string'||v.trim().length<min||v.trim().length>max||/[\u0000-\u0008\u000b-\u001f\u007f]/.test(v))throw fail('Invalid request text.');return v.trim();};
const date=v=>{if(v===''||v==null)return null;if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw fail('Invalid due date.');return v;};
const manager=u=>managers.includes(u.roleId);
const permitted=u=>{if(!allowed.includes(u.roleId))throw fail('Communications request access required.',403);};
const visible=(r,u)=>r.organizationId===u.organizationId&&(manager(u)||r.requester===u.id||r.assignee===u.id);
const list=d=>d.editorialRequests||[];
export function editorialView(d,u,role){permitted(u);const m=manager(u);return {revision:d.reviewRevision,requests:list(d).filter(r=>visible(r,u)).slice().reverse().map(r=>{const copy=structuredClone(r);if(!m){delete copy.assetIds;delete copy.deliveries;}return copy;}),assignees:m?d['users-roles'].users.filter(x=>x.active&&x.organizationId===u.organizationId&&allowed.includes(x.roleId)).map(({id,displayName})=>({id,displayName})):[],assets:m?d.assets.assets.filter(a=>a.organizationId===u.organizationId&&canReviewPreview(a,d,role)).slice(0,200).map(({id,title})=>({id,title})):[],usageOptions:usages};}
export function editorialCommand(d,u,role,p){permitted(u);if(p.revision!==d.reviewRevision)throw fail('Records changed. Reload and retry.',409);const now=new Date().toISOString(),m=manager(u);d.editorialRequests??=[];let r;
 if(p.action==='create'){if(list(d).length>=500)throw fail('Request register capacity reached.',409);if(!usages.includes(p.usage))throw fail('Invalid intended usage.');r={id:randomUUID(),organizationId:u.organizationId,requester:u.id,assignee:null,title:text(p.title,120),brief:text(p.brief,2000),usage:p.usage,due:date(p.due),status:'requested',createdAt:now,updatedAt:now,assetIds:[],history:[],deliveries:[]};d.editorialRequests.push(r);}
 else{r=list(d).find(x=>x.id===p.id&&visible(x,u));if(!r)throw fail('Request unavailable.',404);if(r.history.length>=100)throw fail('Request history capacity reached.',409);if(['delivered','cancelled'].includes(r.status))throw fail('Request is closed.',409);
  if(p.action==='assign'){if(!m||!['requested','assigned','changes-requested'].includes(r.status))throw fail('Assignment unavailable.',403);const a=d['users-roles'].users.find(x=>x.id===p.assignee&&x.organizationId===u.organizationId&&x.active&&allowed.includes(x.roleId));if(!a)throw fail('Assignee unavailable.');r.assignee=a.id;r.status='assigned';}
  else if(p.action==='link'){if(!m||!['requested','assigned','changes-requested'].includes(r.status))throw fail('Asset linking unavailable.',403);if(!Array.isArray(p.assetIds)||p.assetIds.length>10||new Set(p.assetIds).size!==p.assetIds.length||!p.assetIds.every(id=>typeof id==='string'&&d.assets.assets.some(a=>a.id===id&&a.organizationId===u.organizationId&&canReviewPreview(a,d,role))))throw fail('Select up to ten reviewable assets.');r.assetIds=p.assetIds.slice();}
  else if(p.action==='submit'){if(r.assignee!==u.id||!['assigned','changes-requested'].includes(r.status))throw fail('Only the assignee may submit assigned work.',403);r.status='in-review';r.submittedBy=u.id;}
  else if(['approve','changes'].includes(p.action)){if(!m||r.status!=='in-review'||u.id===r.submittedBy)throw fail('Independent manager review required.',403);r.status=p.action==='approve'?'editorial-approved':'changes-requested';}
  else if(p.action==='deliver'){if(!m||r.status!=='editorial-approved')throw fail('Editorial approval required.',403);if(!r.assetIds.length||!r.assetIds.every(id=>{const a=d.assets.assets.find(x=>x.id===id&&x.organizationId===u.organizationId);return a&&a.verifiedMetadata?.status==='verified'&&usageAllowed(a,d,role,r.usage);}))throw fail('Current media rights and verified metadata required for all linked assets.',409);r.deliveries.push({at:now,actor:u.id,reference:text(p.reference,300),usage:r.usage});r.status='delivered';}
  else if(p.action==='cancel'){if(!m&&!(r.requester===u.id&&r.status==='requested'))throw fail('Cancellation restricted.',403);r.status='cancelled';}
  else throw fail('Unknown request action.');
 }
 const note=p.action==='create'?'':text(p.note,500);r.updatedAt=now;r.history.push({at:now,actor:u.id,action:p.action,note});return {id:r.id,action:p.action,status:r.status};}
