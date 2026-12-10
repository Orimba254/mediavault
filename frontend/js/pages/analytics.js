// Management analytics page. Edit here to change layout, filters or report workflow.
import { bootstrap } from '../core/bootstrap.js';
import { el, button, heading, notice, panel, sectionTitle } from '../core/dom.js';
import { emptyState } from '../components/empty-state.js';
import { barChart, dataTable } from '../components/chart-renderer.js';
import { mayReadAnalytics, localSnapshot, fieldSummary, analyticsCsv } from '../services/analytics-service.js';
import { fieldService } from '../services/field-service.js';
import { diagnostics } from '../services/diagnostics-service.js';
const metric=(label,value,description)=>panel(label,el('p',{class:'panel__value'},value==null?'—':typeof value==='number'?value.toLocaleString():value),el('p',{class:'small'},description));
const grid=(...children)=>el('div',{class:'analytics-panels'},children);
const cards=(...children)=>el('div',{class:'analytics-metrics'},children);
function selectField(label,options){const select=el('select',{'aria-label':label},el('option',{value:''},'All'),options.map(o=>el('option',{value:o.value},o.label)));return {node:el('label',{class:'field'},el('span',{},label),select),select};}
function saveCsv(text,name){const url=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/csv;charset=utf-8'}));const a=el('a',{href:url,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);}
bootstrap('analytics',async(main,ctx)=>{
  main.append(heading('Analytics','Understand media coverage, review quality and creative activity.','MANAGEMENT INSIGHTS'));
  if(!mayReadAnalytics(ctx)){main.append(emptyState('Unavailable for this account','Switch to Administrator or Communications manager. Account permissions apply.'));return;}
  
  const mode=el('select',{'aria-label':'Analytics dataset'},el('option',{value:'local'},'Archive activity'));
  if(new URLSearchParams(globalThis.location?.search||'').get('dataset')==='local')mode.value='local';
  const county=selectField('County',[...ctx.data.taxonomy.counties,'Unassigned'].map(v=>({value:v,label:v})));
  const theme=selectField('Theme',ctx.data.taxonomy.thematicAreas.map(v=>({value:v,label:v})));
  const type=selectField('Media type',ctx.data.taxonomy.assetTypes.map(v=>({value:v.id,label:v.label})));
  const filters=el('div',{class:'filter-row'},county.node,theme.node,type.node);
  const download=button('Export summary CSV','primary','download'), refresh=button('Refresh diagnostics','secondary');
  const content=el('div',{class:'analytics-content'}), device=el('div',{class:'analytics-content'}), feedback=el('p',{role:'status',class:'small muted'});
  const controls=el('section',{class:'panel analytics-controls'},el('div',{class:'filter-row'},el('label',{class:'field'},el('span',{},'Dataset'),mode),download),filters,feedback);
  let summary=null, snapshot=null, currentMode='synthetic';
  function draw(){
    currentMode=mode.value==='local'?'local':'synthetic';filters.hidden=currentMode==='synthetic';
    if(currentMode==='synthetic'){
      const d=ctx.data.analytics,m=d.metrics;
      content.replaceChildren(sectionTitle('Illustrative overview','Demo data · independent hypothetical library'),cards(metric('Total assets',m.totalAssets,'Synthetic inventory'),metric('Monthly downloads',m.monthlyDownloads,'Synthetic monthly volume'),metric('Active users',m.activeUsers,'Synthetic user count'),metric('Metadata completeness',`${m.metadataCompletenessPercent}%`,'Synthetic quality metric')),grid(panel('Monthly downloads',barChart('Synthetic monthly downloads',d.monthlyDownloads.map(r=>({label:r.month,value:r.value})))),panel('Downloads by theme',barChart('Synthetic thematic share',d.downloadsByTheme.map(r=>({label:r.theme,value:r.percent})),'%'))),panel('Documentation gaps',dataTable('Synthetic county-level gaps',['County','Missing metadata','Pending consent'],d.documentationGaps.map(r=>[r.county,r.missingMetadata,r.pendingConsent]))));
    }else{
      snapshot=localSnapshot(ctx,{county:county.select.value||'',theme:theme.select.value||'',type:type.select.value||''});const s=snapshot,w=s.workspaces;
      content.replaceChildren(sectionTitle('Local library overview','Current archive records and recorded activity.'),cards(metric('Matching assets',s.total,'Filtered inventory'),metric('Metadata complete',s.completenessPercent===null?null:`${s.completenessPercent}%`,`${s.complete} of ${s.total} records meet the contextual rule`),metric('Approved rights',s.approved,'Effective rights status; not unrestricted publication'),metric('Usage follow-ups',s.followUps,'Asset usage records flagged for follow-up')),cards(metric('Download records',s.downloads,'Recorded original download requests'),metric('Studio asset requests',s.exportAssetRequests,`${s.exportActions} distinct Studio export actions`)),grid(panel('Asset types',barChart('Asset types',s.types)),panel('Rights status',barChart('Effective rights status',s.rights)),panel('Thematic coverage',barChart('Thematic asset coverage',s.themes)),panel('Downloads by theme',barChart('Recorded downloads by theme',s.downloadThemes)),panel('Recorded downloads by month',barChart('Recorded downloads by month (UTC)',s.monthly))),panel('County documentation coverage',dataTable('Filtered library coverage; zero records is a gap in this archive only',['County','Assets','Metadata gaps','Consent review','Restricted'],s.counties.map(r=>[r.county,r.total,r.metadataGaps,r.consentReview,r.restricted])),el('p',{class:'small'},'Consent review counts pending, unknown, rejected or missing records. Restricted counts all non-approved effective statuses, including embargoes and holds.')),panel('Workspace activity — unfiltered',dataTable('All visible projects',['Metric','Count'],[['Workspaces',w.total],['Active workspaces',w.active],['Tasks',w.tasks],['Completed tasks',w.done],['Shortlisted assets',w.shortlisted],['Effective creative approvals',w.approved]])),el('p',{class:'small muted'},'Completeness requires verified contextual fields, tags and alternative text; original-file technical metadata is excluded. Counts are not measures of program impact or actual media delivery.'));
    }
  }
  async function refreshDevice(){refresh.disabled=true;device.replaceChildren(el('p',{role:'status'},'Checking this device…'));let rows;try{summary=null;}catch{summary=null;}try{rows=await diagnostics();}catch{rows=[['Diagnostics','Unavailable']];}device.replaceChildren(panel('Field queue — unfiltered, this device',summary?dataTable('Device queue',['Status','Count'],[['Total',summary.total],['Queued',summary.queued],['Failed',summary.failed],['Mock synchronized',summary.synced],['Pending review',summary.pending],['Retained image bytes',summary.bytes]]):el('p',{},'Secure Field synchronization is not connected.')),panel('System diagnostics',dataTable('Read-only status snapshot',['Check','Result'],rows),el('p',{class:'small'},'Storage estimates cover the whole browser origin; no credentials or file contents are exported.')));refresh.disabled=false;}
  for(const c of [mode,county.select,theme.select,type.select])c.addEventListener('change',()=>{feedback.textContent='';draw();});
  download.addEventListener('click',()=>{try{saveCsv(analyticsCsv(ctx,currentMode,snapshot,summary),`mediavault-${currentMode}.csv`);feedback.textContent='CSV download requested.';}catch(e){feedback.textContent=e.message;}});
  refresh.addEventListener('click',refreshDevice);
  main.append(controls,content,sectionTitle('Device and server health','Read-only server and device checks, independent of the selected dataset.'),refresh,device);draw();await refreshDevice();
});
