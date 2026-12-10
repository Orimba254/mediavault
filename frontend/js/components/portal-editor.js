// Portal configuration and simulated sharing forms. Edit here to change audience curation controls.
import {el,button} from '../core/dom.js';
import {openDialog} from './modal.js';
import {textField,selectField} from './library-filters.js';
import {savePortal,createShare} from '../services/portal-service.js';
function choices(collections,selected){return collections.map(c=>{const input=el('input',{type:'checkbox',value:c.id,checked:selected.includes(c.id)});return {input,node:el('label',{class:'gallery-picker__item'},input,c.title)};});}
export function editPortal(ctx,portal,onSave){
  const title=textField('portal-title','Portal heading',portal.displayTitle??portal.label);title.control.required=true;title.control.maxLength=120;
  const description=el('textarea',{id:'portal-description',rows:3,maxlength:500},portal.description??'');
  const list=choices(ctx.data.collections.collections.filter(c=>c.organizationId===portal.organizationId),portal.collectionIds);
  const submit=button('Save portal','primary');submit.type='submit';const feedback=el('p',{role:'status'});
  const form=el('form',{class:'modal__body stack'},title.node,el('div',{class:'field'},el('label',{for:'portal-description'},'Portal introduction'),description),el('fieldset',{class:'gallery-picker'},el('legend',{},'Curated galleries'),el('p',{class:'small muted'},'Each asset also requires approval for this audience. Subgalleries must be selected explicitly.'),list.map(x=>x.node)),feedback,submit);
  const dialog=openDialog('Configure '+portal.label,form,{wide:true});form.addEventListener('submit',e=>{e.preventDefault();const r=savePortal(ctx,{id:portal.id,title:title.control.value,description:description.value,collectionIds:list.filter(x=>x.input.checked).map(x=>x.input.value)});if(!r.ok){feedback.textContent=r.message;return;}dialog.close();onSave(r);});
}
export function shareDialog(ctx,portal,onSave){
  const title=textField('share-title','Share title',portal.displayTitle??portal.label);title.control.required=true;title.control.maxLength=120;
  const expiry=selectField('share-expiry','Expires in',[['1','1 day'],['7','7 days'],['14','14 days'],['30','30 days']],'7');
  const list=choices(ctx.data.collections.collections.filter(c=>portal.collectionIds.includes(c.id)&&c.organizationId===portal.organizationId),portal.collectionIds);
  const submit=button('Create local demo link','primary');submit.type='submit';const feedback=el('p',{role:'status'});
  const form=el('form',{class:'modal__body stack'},el('p',{},'This is a browser-local simulation, not a public URL, authentication token or external sharing service. The link works only where the demo journal exists and the audience role is permitted.'),title.node,expiry.node,el('fieldset',{class:'gallery-picker'},el('legend',{},'Included galleries'),list.map(x=>x.node)),feedback,submit);
  const dialog=openDialog('Create demo share',form,{wide:true});form.addEventListener('submit',e=>{e.preventDefault();const r=createShare(ctx,portal.id,title.control.value,list.filter(x=>x.input.checked).map(x=>x.input.value),Number(expiry.control.value));if(!r.ok){feedback.textContent=r.message+' Select at least one gallery.';return;}dialog.close();onSave(r);});
}
