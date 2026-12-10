// Native accessible dialog. Edit here to change dialog composition and focus restoration.
import { el, button } from '../core/dom.js';
let dialogCount=0;
export function openDialog(title, content, { wide = false } = {}) {
  const previous = document.activeElement;
  const titleId=`modal-title-${++dialogCount}`;
  const close = button('Close', 'secondary');
  const dialog = el('dialog', { class: wide ? 'modal--wide' : '', 'aria-labelledby': titleId }, el('div', { class:'modal__head' }, el('h2',{id:titleId},title),close), content);
  document.body.append(dialog);
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{dialog.remove();if(previous?.isConnected) previous.focus();},{once:true});
  dialog.showModal(); close.focus(); return dialog;
}
export function showModal(title,text) { return openDialog(title,el('p',{class:'modal__body'},text)); }
