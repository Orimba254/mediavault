// Batch metadata editor. Edit here to add allowed fields; rights never change from this dialog.
import { el,button } from '../core/dom.js';
import { selectField,textField } from './library-filters.js';
import { openDialog } from './modal.js';
export function batchEditDialog(ctx,count,onApply){
  const county=selectField('edit-county','County',[['','Leave unchanged'],...ctx.data.taxonomy.counties.map(v=>[v,v])]);
  const theme=selectField('edit-theme','Thematic area',[['','Leave unchanged'],...ctx.data.taxonomy.thematicAreas.map(v=>[v,v])]);
  const tags=textField('edit-tags','Add draft tags (comma separated)','','e.g. water access, infrastructure');
  const save=button(`Apply to ${count} selected`,'primary');
  const dialog=openDialog('Batch edit metadata',el('div',{class:'stack'},el('p',{class:'small muted'},'Edits are saved and affected metadata returns to pending review. New tags remain drafts; rights and originals are never changed.'),county.node,theme.node,tags.node,save));
  save.addEventListener('click',()=>{onApply({county:county.control.value,theme:theme.control.value,tags:tags.control.value.split(',').map(v=>v.trim().slice(0,80)).filter(Boolean).slice(0,30)});dialog.close();});
}
