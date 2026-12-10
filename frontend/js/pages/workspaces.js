// Workspace overview and collaboration controller. Edit here to change project navigation and panels.
import {bootstrap} from '../core/bootstrap.js';
import {el,heading,notice,button,panel,linkButton} from '../core/dom.js';
import {query,pageUrl} from '../core/router.js';
import {visibleWorkspaces,workspaceView} from '../services/workspace-service.js';
import {managesWorkspaces} from '../services/workspace-policy.js';
import {editWorkspace} from '../components/workspace-editor.js';
import {workspaceReview,workspaceComments} from '../components/workspace-review.js';
import {workspaceTasks} from '../components/workspace-tasks.js';
import {loadData} from '../services/data-service.js';
import {emptyState} from '../components/empty-state.js';
bootstrap('workspaces',(main,ctx)=>{
 let active=query('id')||null, tab='assets', message='';
 const manage=managesWorkspaces(ctx.role);
 const stale=el('p',{class:'small muted',role:'status'});
 if(typeof document.visibilityState==='string')setInterval(async()=>{if(document.visibilityState!=='visible')return;try{const r=await fetch('/api/collaboration/status',{cache:'no-store'});if(r.ok){const d=await r.json();stale.textContent=d.revision!==ctx.data.reviewRevision?'Changes are available. Refresh project data before editing.':'';}}catch{}},15000);
 function open(id,result){active=id;tab='assets';message=result?.message??'';globalThis.history?.replaceState(null,'',pageUrl('workspaces.html',{id}));draw();}
 function outcome(r){message=r.message;draw();}
 function draw(){
  const all=visibleWorkspaces(ctx),view=active?workspaceView(ctx,active):null;
  const head=heading(view?.workspace.title??'Workspaces',view?.workspace.description??'Organize creative projects, select assets and coordinate team reviews.');
  const actions=el('div',{class:'button-group'});
  if(manage){const add=button(view?'Edit project':'New workspace','primary');add.addEventListener('click',()=>editWorkspace(ctx,view?.workspace??null,open));actions.append(add);}
  if(view)actions.append(linkButton('All workspaces','workspaces.html','secondary'));
  const refresh=button('Refresh project');refresh.addEventListener('click',async()=>{try{Object.assign(ctx.data,await loadData());stale.textContent='';message='Project refreshed.';draw();}catch(e){message=e.message;draw();}});actions.append(refresh,linkButton('Activity & shares','collaboration.html','secondary'));
  head.append(actions);main.replaceChildren(head,stale,notice('Project records are shared through the server. Creative approval never grants publication rights.'));
  if(message)main.append(el('p',{class:'gallery-feedback',role:'status'},message));
  if(active&&!view){main.append(emptyState('Workspace unavailable','This project is not visible to the selected account.','workspaces.html','All workspaces'));return;}
  if(!view){
   if(!all.length){main.append(emptyState('No visible workspaces','Create a workspace to begin.'));return;}
   main.append(el('div',{class:'workspace-project-grid'},all.map(w=>{const v=workspaceView(ctx,w.id);return el('article',{class:'workspace-project panel'},el('div',{class:'workspace-project__eyebrow'},el('span',{class:'workspace-status'},w.status.replaceAll('-',' ')),el('span',{class:'muted small'},'PROJECT')),el('h2',{},el('a',{href:pageUrl('workspaces.html',{id:w.id})},w.title)),el('p',{class:'muted'},w.description),el('div',{class:'workspace-project__metrics'},el('span',{},el('strong',{},v.assets.length),' visible assets'),el('span',{},el('strong',{},v.shortlist.length),' shortlisted'),el('span',{},el('strong',{},w.memberIds.length),' members')),el('p',{class:'small muted'},`${v.tasks.filter(t=>t.status==='done').length} / ${v.tasks.length} visible tasks completed`),el('progress',{max:100,value:v.progress,'aria-label':'Visible task completion'}),linkButton('Open workspace',pageUrl('workspaces.html',{id:w.id}),'secondary'));})));return;
  }
  const w=view.workspace,users=ctx.data['users-roles'].users;
  main.append(el('nav',{class:'gallery-trail','aria-label':'Workspace breadcrumb'},el('a',{href:'workspaces.html'},'All workspaces'),' / ',el('span',{'aria-current':'page'},w.title)),el('div',{class:'workspace-summary'},el('span',{class:'workspace-status'},w.status.replaceAll('-',' ')),el('span',{},`${view.assets.length} visible assets`),el('span',{},`${view.shortlist.length} shortlisted`),el('span',{},`${view.approvals.filter(a=>a.status==='approved').length} currently eligible creative approvals`)));
  if(!view.editable)main.append(notice('This project is completed or archived. A manager may reopen it through Edit project.'));
  const tabs=[['assets','Assets'],['shortlist','Shortlist'],['discussion','Discussion'],['tasks','Tasks'],['team','Team']];
  const navigation=el('nav',{class:'workspace-tabs','aria-label':'Project sections'},tabs.map(([id,label])=>{const b=button(label,tab===id?'primary':'secondary');b.setAttribute('aria-pressed',String(tab===id));b.addEventListener('click',()=>{tab=id;draw();});return b;}));main.append(navigation);
  if(tab==='assets'||tab==='shortlist')main.append(workspaceReview(ctx,view,outcome,tab==='shortlist'));
  if(tab==='discussion')main.append(workspaceComments(ctx,view,outcome));
  if(tab==='tasks')main.append(workspaceTasks(ctx,view,outcome));
  if(tab==='team')main.append(panel('Project team',el('p',{class:'muted small'},'Membership does not grant additional media or publication permissions.'),...w.memberIds.map(id=>{const u=users.find(u=>u.id===id);return el('div',{class:'workspace-member'},el('span',{class:'workspace-avatar','aria-hidden':'true'},(u?.displayName??'Member').split(' ').slice(-1)[0].slice(0,2).toUpperCase()),el('div',{},el('strong',{},u?.displayName??'Member'),el('p',{class:'muted small'},ctx.data['users-roles'].roles.find(r=>r.id===u?.roleId)?.label??'Account')));}))); 
 }
 draw();
});
