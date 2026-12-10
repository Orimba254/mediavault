// Save named filter presets. Edit here to change the preset naming workflow.
import { el,button } from '../core/dom.js';
import { textField } from './library-filters.js';
import { openDialog } from './modal.js';
export function saveSearchDialog(onSave){
  const name=textField('save-search-name','Search name','','e.g. Annual report photos');name.control.maxLength=60;name.control.required=true;
  const save=button('Save search','primary');save.type='submit';
  const form=el('form',{class:'stack'},name.node,save);
  const dialog=openDialog('Save current search',form);
  form.addEventListener('submit',e=>{e.preventDefault();if(!name.control.value.trim())return;onSave(name.control.value);dialog.close();});
}
