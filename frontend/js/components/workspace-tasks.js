// Task editor and progress presentation. Edit here to adjust task statuses and task controls.
import {el,button,panel} from '../core/dom.js';
import {selectField,textField} from './library-filters.js';
import {openDialog} from './modal.js';
import {taskStatuses} from '../services/workspace-policy.js';
import {newWorkspaceId,workspaceCommand} from '../services/workspace-service.js';
export function workspaceTasks(ctx,view,onResult){
 const w=view.workspace,users=ctx.data['users-roles'].users,choices=taskStatuses.map(s=>[s,s.replaceAll('-',' ')]),name=id=>users.find(u=>u.id===id)?.displayName??'Former member';
 function editor(task){
  const title=textField('task-title','Task',task?.title??'');title.control.required=true;title.control.maxLength=160;
  const assignee=selectField('task-assignee','Assigned to',w.memberIds.map(id=>[id,name(id)]),task?.assigneeId??w.memberIds[0]);
  const status=selectField('task-status','Status',choices,task?.status??'open');const message=el('p',{role:'status'}),save=button('Save task','primary');save.type='submit';
  const form=el('form',{class:'modal__body stack'},title.node,assignee.node,status.node,message,save);const dialog=openDialog(task?'Edit task':'Assign task',form);
  form.addEventListener('submit',e=>{e.preventDefault();const r=workspaceCommand(ctx,'task-save',w.id,{taskId:task?.id??newWorkspaceId('task'),title:title.control.value,assigneeId:assignee.control.value,status:status.control.value});if(!r.ok){message.textContent=r.message;return;}dialog.close();onResult(r);});
 }
 const section=panel('Tasks',el('p',{class:'muted small'},`${view.tasks.filter(t=>t.status==='done').length} of ${view.tasks.length} visible tasks complete`),el('progress',{max:100,value:view.progress,'aria-label':'Visible task completion'},`${view.progress}%`));
 if(view.manage&&view.editable){const add=button('Assign task','primary');add.addEventListener('click',()=>editor(null));section.append(add);}
 if(!view.tasks.length)section.append(el('p',{class:'muted'},'No tasks assigned in this view.'));
 for(const t of view.tasks){const row=el('article',{class:'workspace-task'},el('div',{},el('strong',{},t.title),el('p',{class:'small muted'},name(t.assigneeId))),el('span',{class:'workspace-status'},t.status.replaceAll('-',' ')));if(view.editable&&(view.manage||t.assigneeId===view.actor.id)){const field=selectField(`task-update-${t.id}`,'Update status',choices,t.status);field.control.addEventListener('change',()=>onResult(workspaceCommand(ctx,'task-status',w.id,{taskId:t.id,status:field.control.value})));row.append(field.node);}if(view.manage&&view.editable){const edit=button('Edit task');edit.addEventListener('click',()=>editor(t));row.append(edit);}section.append(row);}
 return section;
}
