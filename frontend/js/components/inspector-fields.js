// Inspector field and status primitives. Edit here to change labels and status rendering.
import { el } from '../core/dom.js';
export function details(rows){return el('dl',{class:'inspector-details'},rows.flatMap(([k,v])=>[el('dt',{},k),el('dd',{},v===null||v===undefined||v===''?'Not supplied':String(v))]));}
export function field(label,control){return el('label',{class:'field inspector-field'},el('span',{},label),control);}
export function select(values,current){return el('select',{},values.map(v=>el('option',{value:v[0],selected:v[0]===current},v[1])));}
export function check(label,checked){const control=el('input',{type:'checkbox',checked});return {control,node:el('label',{class:'inspector-check'},control,el('span',{},label))};}
export function statusBadge(status){return el('span',{class:`badge badge--${['Approved','accepted','verified'].includes(status)?'success':['Withdrawn','Safeguarding hold','Rejected','rejected'].includes(status)?'danger':'warning'}`},status);}
