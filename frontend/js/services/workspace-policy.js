// Workspace event validation and role projection. Edit here to adjust collaboration policies.
// Extension point: enforce these rules in authenticated server transactions in Phase 2.
import {canList,isPreviewAllowed} from './rights-service.js';
export const projectStatuses=['draft','in-review','completed','archived'];
export const taskStatuses=['open','in-progress','done'];
const validText=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const uniqueIds=(v)=>Array.isArray(v)&&v.every(x=>typeof x==='string')&&new Set(v).size===v.length;
export const managesWorkspaces=role=>role.permissions.includes('workspace.manage');
export function workspaceActor(data,role){return data['users-roles'].users.find(u=>u.id===(data.currentUser?.id??data['users-roles'].users.find(x=>x.roleId===role.id)?.id)&&u.roleId===role.id&&u.organizationId===data['users-roles'].organizations[0].id);}
export function eligibleMembers(data,org){return data['users-roles'].users.filter(u=>u.active!==false&&u.organizationId===org&&data['users-roles'].roles.some(r=>r.id===u.roleId&&(managesWorkspaces(r)||r.permissions.includes('workspace.comment'))));}
export function mayViewWorkspace(w,actor,role){return Boolean(w&&actor&&w.organizationId===actor.organizationId&&(managesWorkspaces(role)||(role.permissions.includes('workspace.comment')&&w.memberIds.includes(actor.id))));}
export function workspaceAssets(w,data,role,now=Date.now()){return data.assets.assets.filter(a=>a.organizationId===w.organizationId&&w.assetIds.includes(a.id)&&canList(a,data,role,now));}
export function latestApproval(w,id){return [...w.approvals].reverse().find(a=>a.assetId===id);}
export function effectiveApproval(w,a,data,role,now=Date.now()){
  if(!w.shortlistAssetIds.includes(a.id))return 'not-shortlisted';
  if(!isPreviewAllowed(a,data,role,now))return 'restricted';
  return latestApproval(w,a.id)?.status??'pending';
}
function resetApproval(w,id,actor,event){if(latestApproval(w,id))w.approvals.push({assetId:id,reviewerId:actor.id,status:'pending',at:event.at,note:'Selection changed; new review required.'});}
export function applyWorkspaceEvent(data,event,actor,role){
  const p=event.payload??{},org=actor.organizationId,all=data.workspaces?.workspaces;
  if(!Array.isArray(all)||!validText(p.workspaceId,100))return false;
  let w=all.find(x=>x.id===p.workspaceId);
  const manage=managesWorkspaces(role),now=Date.parse(event.at);
  if(event.kind==='workspace-save'){
    if(!manage||(w&&w.organizationId!==org)||!validText(p.title,120)||typeof p.description!=='string'||p.description.length>800||!projectStatuses.includes(p.status)||!uniqueIds(p.memberIds)||!uniqueIds(p.assetIds))return false;
    if(!p.memberIds.length||!p.memberIds.every(id=>eligibleMembers(data,org).some(u=>u.id===id)))return false;
    if(!p.assetIds.every(id=>data.assets.assets.some(a=>a.id===id&&a.organizationId===org&&canList(a,data,role,now))))return false;
    if(w&&w.tasks.some(t=>t.assigneeId&&!p.memberIds.includes(t.assigneeId)&&t.status!=='done'))return false;
    if(!w){w={id:p.workspaceId,organizationId:org,shortlistAssetIds:[],comments:[],approvals:[],tasks:[],demo:false};all.push(w);}
    for(const id of w.shortlistAssetIds.filter(id=>!p.assetIds.includes(id)))resetApproval(w,id,actor,event);
    Object.assign(w,{title:p.title.trim(),description:p.description.trim(),status:p.status,memberIds:[...p.memberIds],assetIds:[...p.assetIds],shortlistAssetIds:w.shortlistAssetIds.filter(id=>p.assetIds.includes(id)),updatedAt:event.at});return true;
  }
  if(!mayViewWorkspace(w,actor,role)||w.status==='archived'||w.status==='completed')return false;
  const a=workspaceAssets(w,data,role,now).find(a=>a.id===p.assetId);
  if(event.kind==='workspace-shortlist'){
    if(!manage||!a||typeof p.selected!=='boolean'||(p.selected&&!isPreviewAllowed(a,data,role,now))||w.shortlistAssetIds.includes(a.id)===p.selected)return false;
    if(p.selected)w.shortlistAssetIds.push(a.id);else{w.shortlistAssetIds=w.shortlistAssetIds.filter(id=>id!==a.id);resetApproval(w,a.id,actor,event);}return true;
  }
  if(event.kind==='workspace-comment'){
    if(!validText(p.text,1000)||(p.assetId!==null&&(!a||!isPreviewAllowed(a,data,role,now))))return false;
    w.comments.push({id:event.id,assetId:p.assetId,authorId:actor.id,text:p.text.trim(),createdAt:event.at});return true;
  }
  if(event.kind==='workspace-approval'){
    if(!manage||!a||!w.shortlistAssetIds.includes(a.id)||!isPreviewAllowed(a,data,role,now)||!['approved','changes-requested','pending'].includes(p.status)||!validText(p.note,500))return false;
    w.approvals.push({assetId:a.id,reviewerId:actor.id,status:p.status,note:p.note.trim(),at:event.at});return true;
  }
  if(event.kind==='workspace-task-save'){
    if(!manage||!validText(p.taskId,100)||!validText(p.title,160)||!w.memberIds.includes(p.assigneeId)||!taskStatuses.includes(p.status))return false;
    const task=w.tasks.find(t=>t.id===p.taskId);
    const patch={title:p.title.trim(),assigneeId:p.assigneeId,status:p.status,updatedAt:event.at};
    if(task)Object.assign(task,patch);else w.tasks.push({id:p.taskId,...patch});return true;
  }
  if(event.kind==='workspace-task-status'){
    const task=w.tasks.find(t=>t.id===p.taskId);
    if(!task||(!manage&&task.assigneeId!==actor.id)||!taskStatuses.includes(p.status))return false;
    task.status=p.status;task.updatedAt=event.at;return true;
  }
  return false;
}
