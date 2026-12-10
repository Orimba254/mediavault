// Gallery editor dialog. Edit here to change gallery fields and membership selection.
import {el,button} from '../core/dom.js';
import {openDialog} from './modal.js';
import {selectField,textField} from './library-filters.js';
import {newCollectionId,saveCollection} from '../services/collection-service.js';
import {isPreviewAllowed} from '../services/rights-service.js';
export function editCollection(ctx,current,onSave,parentId=null){
  const id=current?.id??newCollectionId();const org=ctx.data['users-roles'].organizations[0].id;
  const all=ctx.data.collections.collections.filter(c=>c.organizationId===org&&c.id!==id);
  const assets=ctx.data.assets.assets.filter(a=>a.organizationId===org);
  const title=textField('collection-title','Gallery name',current?.title??'');title.control.required=true;title.control.maxLength=120;
  const description=el('textarea',{id:'collection-description',rows:3,maxlength:500},current?.description??'');
  const parent=selectField('collection-parent','Parent gallery',[['','Top level'],...all.map(c=>[c.id,c.title])],current?.parentId??parentId??'');
  const featured=el('input',{type:'checkbox',checked:current?.featured??false});
  const members=assets.map(a=>{const input=el('input',{type:'checkbox',value:a.id,checked:a.collections.includes(id)});return {a,input,node:el('label',{class:'gallery-picker__item'},input,el('span',{},a.title,el('small',{class:'muted'},a.id)))};});
  const cover=selectField('collection-cover','Cover asset',[['','Automatic / no custom cover']]);
  function updateCover(initial=false){const previous=initial?current?.coverAssetId:cover.control.value;const eligible=members.filter(x=>x.input.checked&&isPreviewAllowed(x.a,ctx.data,ctx.role));cover.control.replaceChildren(el('option',{value:''},'Automatic / no custom cover'),...eligible.map(({a})=>el('option',{value:a.id},a.title)));cover.control.value=eligible.some(x=>x.a.id===previous)?previous:'';}
  members.forEach(x=>x.input.addEventListener('change',()=>updateCover()));updateCover(true);
  const feedback=el('p',{role:'status',class:'small muted'});const submit=button('Save gallery','primary');submit.type='submit';
  const form=el('form',{class:'modal__body stack'},title.node,el('div',{class:'field'},el('label',{for:'collection-description'},'Description'),description),parent.node,el('label',{class:'gallery-picker__item'},featured,'Feature on Discover'),el('fieldset',{class:'gallery-picker'},el('legend',{},'Direct asset membership'),el('p',{class:'small muted'},'Selecting an asset adds a reference, not a copy. Rights still apply.'),members.map(x=>x.node)),cover.node,feedback,submit);
  const dialog=openDialog(current?'Edit gallery':'Create gallery',form,{wide:true});
  form.addEventListener('submit',e=>{e.preventDefault();const result=saveCollection(ctx,{id,title:title.control.value,description:description.value,parentId:parent.control.value||null,featured:featured.checked,assetIds:members.filter(x=>x.input.checked).map(x=>x.a.id),coverAssetId:cover.control.value||null});if(!result.ok){feedback.textContent=result.message+' Check parent cycles, cover eligibility and required fields.';return;}dialog.close();onSave(id,result);});
}
