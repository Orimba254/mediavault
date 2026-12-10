// Workspace editor dialog. Edit here to change project fields and member/asset selectors.
import {el,button} from '../core/dom.js';
import {openDialog} from './modal.js';
import {textField,selectField} from './library-filters.js';
import {eligibleMembers,projectStatuses,workspaceActor} from '../services/workspace-policy.js';
import {workspaceCommand,newWorkspaceId} from '../services/workspace-service.js';
import {canList,statusFor} from '../services/rights-service.js';
export function editWorkspace(ctx,w,onSave){
 const id=w?.id??newWorkspaceId(), actor=workspaceActor(ctx.data,ctx.role);
 const title=textField('workspace-title','Project name',w?.title??'');title.control.required=true;title.control.maxLength=120;
 const description=el('textarea',{id:'workspace-description',rows:3,maxlength:800},w?.description??'');
 const status=selectField('workspace-status','Project status',projectStatuses.map(s=>[s,s.replaceAll('-',' ')]),w?.status??'draft');
 function choices(items,selected,label){return items.map(item=>{const control=el('input',{type:'checkbox',value:item.id,checked:selected.includes(item.id)});return {control,id:item.id,node:el('label',{class:'gallery-picker__item'},control,el('span',{},label(item)))};});}
 const members=choices(eligibleMembers(ctx.data,actor.organizationId),w?.memberIds??[actor.id],u=>u.displayName);
 const assets=choices(ctx.data.assets.assets.filter(a=>canList(a,ctx.data,ctx.role)),w?.assetIds??[],a=>`${a.title} · ${statusFor(a,ctx.data)}`);
 const message=el('p',{role:'status',class:'small'});const save=button('Save project','primary');save.type='submit';
 const form=el('form',{class:'modal__body stack'},title.node,el('div',{class:'field'},el('label',{for:'workspace-description'},'Description'),description),status.node,el('fieldset',{class:'gallery-picker'},el('legend',{},'Team members'),members.map(x=>x.node)),el('fieldset',{class:'gallery-picker'},el('legend',{},'Project asset references'),el('p',{class:'small muted'},'Existing media only. Access and consent remain independent of membership.'),assets.map(x=>x.node)),message,save);
 const dialog=openDialog(w?'Edit project':'New workspace',form,{wide:true});
 form.addEventListener('submit',e=>{e.preventDefault();const result=workspaceCommand(ctx,'save',id,{title:title.control.value,description:description.value,status:status.control.value,memberIds:members.filter(x=>x.control.checked).map(x=>x.id),assetIds:assets.filter(x=>x.control.checked).map(x=>x.id)});if(!result.ok){message.textContent=result.message+' Keep at least one member and reassign open tasks before removing their assignee.';return;}dialog.close();onSave(id,result);});
}
