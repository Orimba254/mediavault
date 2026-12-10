// Field queue presentation. Edit here to customize submission cards, retry and deletion controls.
import { el, button } from '../core/dom.js';
const labels={queued:'Queued on device',failed:'Mock sync failed','mock-synced':'Mock synchronized'};
export function fieldQueue(records,{sync,remove,online,busy=false}) {
  if (!records.length) return el('div',{class:'field-queue__empty'},el('h3',{},'No submissions yet'),el('p',{class:'muted'},'Save a fictional test image or load records to explore the queue.'));
  return el('div',{class:'field-queue'},records.map(record=>{
    const syncButton=button(record.status==='failed'?'Retry mock sync':'Mock sync','secondary');
    syncButton.disabled=busy||!online||record.status==='mock-synced';
    syncButton.addEventListener('click',()=>sync(record.id));
    const del=button('Delete local record','ghost');del.disabled=busy;
    del.addEventListener('click',()=>{if(globalThis.confirm('Delete this local demo submission and its stored image bytes?'))remove(record.id);});
    return el('article',{class:'field-queue__card'},el('div',{class:'field-queue__header'},el('h3',{},record.title),el('span',{class:'field-queue__status', 'data-status':record.status},labels[record.status]||record.status)),
      el('p',{class:'muted small'},`${record.programme} · ${record.county} · ${record.intervention}`),el('p',{class:'small'},`${record.filename||'Demo placeholder'} · ${!record.fileSize?'No image bytes':record.fileSize<1024?`${record.fileSize} bytes stored`:`${Math.round(record.fileSize/1024)} KiB stored`}`),
      el('p',{class:'small'},`Reported consent: ${record.reportedConsentStatus||'unknown'} · Review: pending`),el('p',{class:'small muted'},`Mock attempts: ${record.retryCount||0}`),record.lastError?el('p',{class:'field-queue__error'},record.lastError):null,record.receipt?el('p',{class:'small muted'},`Local receipt: ${record.receipt.receiptId} — no remote transfer`):null,
      el('div',{class:'button-group'},syncButton,del));
  }));
}
