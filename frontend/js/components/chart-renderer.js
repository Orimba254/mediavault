// Dependency-free accessible SVG bar charts with numerical text alternatives. Edit here to adjust chart geometry.
import { el } from '../core/dom.js';
const ns='http://www.w3.org/2000/svg';
function svgEl(tag,attrs={}){const node=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));return node;}
export function dataTable(title,headers,rows){return el('div',{class:'table-wrap analytics-table'},el('table',{},el('caption',{},title),el('thead',{},el('tr',{},headers.map(h=>el('th',{scope:'col'},h)))),el('tbody',{},rows.map(r=>el('tr',{},r.map((v,i)=>el(i===0?'th':'td',i===0?{scope:'row'}:{},v)))))));}
export function barChart(title,rows,unit=''){
  const entries=rows.filter(r=>Number.isFinite(r.value)&&r.value>=0);
  if(!entries.length)return el('p',{class:'muted'},'No matching records.');
  const max=Math.max(1,...entries.map(r=>r.value));
  const bars=entries.map(r=>{
    const svg=svgEl('svg',{viewBox:'0 0 300 14',preserveAspectRatio:'none',class:'chart analytics-chart','aria-hidden':'true',focusable:'false'});
    svg.append(svgEl('rect',{x:0,y:0,width:300,height:14,rx:3,class:'analytics-chart__track'}),svgEl('rect',{x:0,y:0,width:300*r.value/max,height:14,rx:3,class:'chart__bar'}));
    return el('div',{class:'analytics-chart__row'},el('span',{class:'analytics-chart__name'},r.label),svg,el('span',{class:'analytics-chart__number'},r.value.toLocaleString()+unit));
  });
  return el('figure',{class:'analytics-figure'},el('figcaption',{class:'sr-only'},title),el('div',{class:'analytics-chart__visual','aria-hidden':'true'},bars),el('details',{class:'analytics-chart__details'},el('summary',{},'View chart data'),dataTable(title,['Category','Value'+(unit?' ('+unit+')':'')],entries.map(r=>[r.label,r.value.toLocaleString()+unit]))));
}
