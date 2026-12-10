// Filter field helpers. Edit here to change library filter labels and available choices.
import { el } from '../core/dom.js';
export function selectField(id,label,items,value='') {
  const control=el('select',{id},items.map(([v,l])=>el('option',{value:v},l)));
  control.value=items.some(([v])=>v===value)?value:items[0][0];
  return {control,node:el('div',{class:'field'},el('label',{for:id},label),control)};
}
export function textField(id,label,value='',placeholder='') {
  const control=el('input',{id,type:'text',value,placeholder});
  return {control,node:el('div',{class:'field'},el('label',{for:id},label),control)};
}
