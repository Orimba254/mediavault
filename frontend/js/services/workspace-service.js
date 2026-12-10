// Collaboration service facade. Edit here to extend project commands and view projections.
import {commitOrganizationEvent} from './review-service.js';
import {workspaceActor,mayViewWorkspace,workspaceAssets,managesWorkspaces,effectiveApproval} from './workspace-policy.js';
import {isPreviewAllowed} from './rights-service.js';
export function newWorkspaceId(prefix='workspace'){return `${prefix}-${globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2)}`;}
export function visibleWorkspaces(ctx){const actor=workspaceActor(ctx.data,ctx.role);return ctx.data.workspaces.workspaces.filter(w=>mayViewWorkspace(w,actor,ctx.role));}
export function workspaceView(ctx,id){
 const w=visibleWorkspaces(ctx).find(w=>w.id===id);if(!w)return null;
 const assets=workspaceAssets(w,ctx.data,ctx.role),actor=workspaceActor(ctx.data,ctx.role),manage=managesWorkspaces(ctx.role);
 const readable=new Set(assets.filter(a=>isPreviewAllowed(a,ctx.data,ctx.role)).map(a=>a.id));
 const tasks=w.tasks.filter(t=>manage||t.assigneeId===actor.id||ctx.role.id==='staff');
 const comments=w.comments.filter(c=>c.assetId===null||readable.has(c.assetId));
 const shortlist=assets.filter(a=>w.shortlistAssetIds.includes(a.id));
 const approvals=shortlist.map(a=>({asset:a,status:effectiveApproval(w,a,ctx.data,ctx.role)}));
 return {workspace:w,actor,manage,editable:!['archived','completed'].includes(w.status),assets,tasks,comments,shortlist,approvals,progress:tasks.length?Math.round(100*tasks.filter(t=>t.status==='done').length/tasks.length):0};
}
export const workspaceCommand=(ctx,kind,workspaceId,payload={})=>commitOrganizationEvent(ctx,`workspace-${kind}`,{...payload,workspaceId});
