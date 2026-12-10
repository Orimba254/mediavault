// Creative review cards and comments. Edit here to change shortlist and review presentation.
import {el,button,panel} from '../core/dom.js';
import {assetCard} from './asset-card.js';
import {openDialog} from './modal.js';
import {selectField} from './library-filters.js';
import {workspaceCommand} from '../services/workspace-service.js';
import {effectiveApproval,latestApproval} from '../services/workspace-policy.js';
import {isPreviewAllowed} from '../services/rights-service.js';
export function workspaceReview(ctx,view,onResult,shortlistOnly=false){
 const w=view.workspace, items=shortlistOnly?view.shortlist:view.assets;
 function review(a){
  const status=selectField('creative-status','Creative decision',[['approved','Approve selection'],['changes-requested','Request changes'],['pending','Return to pending']]);
  const note=el('textarea',{id:'creative-note',required:true,maxlength:500,rows:3});const feedback=el('p',{role:'status'});const submit=button('Record decision','primary');submit.type='submit';
  const form=el('form',{class:'modal__body stack'},el('p',{},'Creative approval does not authorize publication or override consent.'),status.node,el('div',{class:'field'},el('label',{for:'creative-note'},'Review note'),note),feedback,submit);
  const dialog=openDialog('Creative review',form);form.addEventListener('submit',e=>{e.preventDefault();const r=workspaceCommand(ctx,'approval',w.id,{assetId:a.id,status:status.control.value,note:note.value});if(!r.ok){feedback.textContent=r.message;return;}dialog.close();onResult(r);});
 }
 return el('section',{class:'workspace-section'},el('h2',{},shortlistOnly?'Shortlisted assets':'Project assets'),el('p',{class:'muted small'},`${items.length} visible references · Creative selection is not publication approval.`),items.length?el('div',{class:'workspace-assets'},items.map(a=>{
  const selected=w.shortlistAssetIds.includes(a.id),allowed=isPreviewAllowed(a,ctx.data,ctx.role),state=effectiveApproval(w,a,ctx.data,ctx.role),controls=el('div',{class:'workspace-asset__actions'}),last=latestApproval(w,a.id);
  if(view.manage&&view.editable){const toggle=button(selected?'Remove shortlist':'Shortlist');toggle.disabled=!selected&&!allowed;toggle.addEventListener('click',()=>onResult(workspaceCommand(ctx,'shortlist',w.id,{assetId:a.id,selected:!selected})));controls.append(toggle);if(selected&&allowed){const b=button('Review selection','primary');b.addEventListener('click',()=>review(a));controls.append(b);}}
  return el('article',{class:'workspace-asset'},assetCard(a,ctx),el('div',{class:'workspace-asset__review'},el('p',{class:'workspace-status'},state.replaceAll('-',' ')),allowed&&selected&&last?.note?el('p',{class:'small muted'},last.note):null,allowed&&selected&&last?el('details',{class:'workspace-review-history'},el('summary',{},'Creative review history'),...w.approvals.filter(r=>r.assetId===a.id).slice().reverse().map(r=>el('p',{class:'small muted'},`${r.status.replaceAll('-',' ')} · ${r.at} · ${ctx.data['users-roles'].users.find(u=>u.id===r.reviewerId)?.displayName??'Former reviewer'}${r.note?' — '+r.note:''}`))):null,controls));
 })):el('p',{class:'muted'},'No visible assets in this view.'));
}
export function workspaceComments(ctx,view,onResult){
 const w=view.workspace,users=ctx.data['users-roles'].users;const names=id=>users.find(u=>u.id===id)?.displayName??'Former reviewer';
 const thread=el('div',{class:'workspace-thread'},view.comments.length?view.comments.map(c=>el('article',{class:'workspace-comment'},el('strong',{},names(c.authorId)),el('span',{class:'muted small'},c.createdAt),c.assetId?el('p',{class:'small muted'},view.assets.find(a=>a.id===c.assetId)?.title??'Asset'):null,el('p',{},c.text))):el('p',{class:'muted'},'No visible comments yet.'));
 const section=panel('Discussion',thread);
 if(view.editable){const target=selectField('comment-asset','Discuss',[['','Project in general'],...view.assets.filter(a=>isPreviewAllowed(a,ctx.data,ctx.role)).map(a=>[a.id,a.title])]);const text=el('textarea',{id:'workspace-comment',rows:3,required:true,maxlength:1000});const submit=button('Post comment','primary');submit.type='submit';const form=el('form',{class:'stack workspace-comment-form'},target.node,el('div',{class:'field'},el('label',{for:'workspace-comment'},'Comment'),text),submit);form.addEventListener('submit',e=>{e.preventDefault();onResult(workspaceCommand(ctx,'comment',w.id,{assetId:target.control.value||null,text:text.value}));});section.append(form);}
 return section;
}
