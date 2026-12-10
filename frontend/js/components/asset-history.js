// Version and usage timeline. Edit here to extend audit and derivative histories.
import { el,panel } from '../core/dom.js';
import { rightsFor } from '../services/rights-service.js';
export function assetHistory(a,ctx){
  const r=rightsFor(a,ctx.data);
  const list=(items,render,empty)=>items.length?el('ul',{class:'history-list'},items.map(x=>el('li',{},render(x)))):el('p',{class:'small muted'},empty);
  return el('div',{class:'stack'},panel('Version history',list(a.versionHistory,v=>[el('strong',{},v.kind+' · '+v.id),el('p',{class:'small'},v.createdAt+' — '+v.note)],'No versions.'),el('p',{class:'small muted'},'Originals are never overwritten by creative edits.')),panel('Usage history',list([...a.usageLog].reverse(),u=>[el('strong',{},u.event),el('p',{class:'small'},`${u.occurredAt} · ${u.actorId} · ${u.audience}${u.usage?' · '+u.usage:''}`),u.followUpRequired?el('p',{class:'review-warning'},'Follow-up required'):null],'No usage events.')),panel('Publication approval history',list([...(r?.publicationApprovalHistory??[])].reverse(),u=>[el('strong',{},u.decision),el('p',{class:'small'},`${u.at} · ${u.actorId}`),u.note?el('p',{},u.note):null],'No review history.')));
}
