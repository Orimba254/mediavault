// Aggregate demo records without mixing synthetic and observed counts. Edit here to change metric definitions.
import { has } from '../core/session.js';
import { canList, statusFor, rightsFor } from './rights-service.js';
import { visibleWorkspaces, workspaceView } from './workspace-service.js';
export const mayReadAnalytics = ctx => has(ctx.role, 'analytics.read');
const group = (values, key) => [...values.reduce((m, item) => {const k=key(item);m.set(k,(m.get(k)||0)+1);return m;},new Map())].map(([label,value])=>({label,value}));
const nonempty = v => typeof v === 'string' && v.trim().length > 0;
// The completeness measure concerns contextual fields, not missing original file bytes.
export function metadataComplete(a) {
  return a.verifiedMetadata?.status === 'verified' && ['title','programme','country','thematicArea','intervention','capturedDate','credit','description'].every(k=>nonempty(a[k])) && (a.type==='brand-asset'||nonempty(a.county)) && nonempty(a.verifiedMetadata.altText) && Array.isArray(a.verifiedMetadata.tags) && a.verifiedMetadata.tags.length>0;
}
export function localSnapshot(ctx, filters={}, now=Date.now()) {
  if (!mayReadAnalytics(ctx)) throw Error('Analytics unavailable for this demo role.');
  const org=ctx.data['users-roles'].organizations[0].id;
  const assets=ctx.data.assets.assets.filter(a=>a.organizationId===org&&canList(a,ctx.data,ctx.role,now)&&(!filters.county||(a.county||'Unassigned')===filters.county)&&(!filters.theme||a.thematicArea===filters.theme)&&(!filters.type||a.type===filters.type));
  const records=assets.flatMap(a=>(a.usageLog||[]).map(u=>({...u,assetId:a.id,theme:a.thematicArea})));
  const isDownload=u=>['original-download-request'].includes(u.event);
  const isExport=u=>u.event==='studio-export-request';
  const downloads=records.filter(isDownload), exports=records.filter(isExport);
  const complete=assets.filter(metadataComplete).length;
  const counties=[...ctx.data.taxonomy.counties,'Unassigned'].filter(c=>!filters.county||c===filters.county).map(county=>{
    const subset=assets.filter(a=>(a.county||'Unassigned')===county);
    return {county,total:subset.length,metadataGaps:subset.filter(a=>!metadataComplete(a)).length,consentReview:subset.filter(a=>['pending','unknown','rejected'].includes(rightsFor(a,ctx.data)?.consent?.status)||!rightsFor(a,ctx.data)).length,restricted:subset.filter(a=>statusFor(a,ctx.data,now)!=='Approved').length};
  });
  const workspaces=visibleWorkspaces(ctx).filter(w=>w.organizationId===org).map(w=>workspaceView(ctx,w.id)).filter(Boolean);
  const tasks=workspaces.flatMap(w=>w.tasks);
  return {label:'Archive activity',filters:{...filters},total:assets.length,complete,completenessPercent:assets.length?Math.round(100*complete/assets.length):null,approved:assets.filter(a=>statusFor(a,ctx.data,now)==='Approved').length,downloads:downloads.length,exportAssetRequests:exports.length,exportActions:new Set(exports.map(u=>u.id)).size,followUps:records.filter(u=>u.followUpRequired).length,rights:group(assets,a=>statusFor(a,ctx.data,now)),types:group(assets,a=>ctx.data.taxonomy.assetTypes.find(t=>t.id===a.type)?.label||a.type),themes:group(assets,a=>a.thematicArea||'Unassigned'),counties,downloadThemes:group(downloads,u=>u.theme||'Unassigned'),monthly:group(downloads.filter(u=>Number.isFinite(Date.parse(u.occurredAt))),u=>new Date(u.occurredAt).toISOString().slice(0,7)).sort((a,b)=>a.label.localeCompare(b.label)),workspaces:{total:workspaces.length,active:workspaces.filter(w=>!['archived','completed'].includes(w.workspace.status)).length,tasks:tasks.length,done:tasks.filter(t=>t.status==='done').length,shortlisted:workspaces.reduce((n,w)=>n+w.shortlist.length,0),approved:workspaces.reduce((n,w)=>n+w.approvals.filter(a=>a.status==='approved').length,0)}};
}
export function fieldSummary(records){return {total:records.length,queued:records.filter(r=>r.status==='queued').length,failed:records.filter(r=>r.status==='failed').length,synced:records.filter(r=>r.status==='mock-synced').length,pending:records.filter(r=>r.reviewStatus==='pending-review').length,bytes:records.reduce((n,r)=>n+(r.fileBlob?.size||0),0)};}
// Keep exports aggregate-only and guard spreadsheet formula injection in every cell.
export function csvCell(value){let s=String(value??'');if(/^[\s\u0000-\u001f]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
export function analyticsCsv(ctx, mode, snapshot, field=null){
  if(!mayReadAnalytics(ctx))throw Error('Analytics unavailable for this demo role.');
  const rows=[['Dataset','Scope','Metric','Value'],['Archive activity',mode,'Notice','Archive activity is not a measure of program impact']];
  const add=(scope,metric,value)=>rows.push(['Archive activity',scope,metric,value??'Not available']);
  if(mode==='synthetic'){
    const d=ctx.data.analytics;
    for(const [k,v] of Object.entries(d.metrics))add('Synthetic',k,v);
    for(const r of d.monthlyDownloads)add('Synthetic monthly downloads',r.month,r.value);
    for(const r of d.downloadsByTheme)add('Synthetic theme share (%)',r.theme,r.percent);
    for(const r of d.documentationGaps){add('Synthetic metadata gaps',r.county,r.missingMetadata);add('Synthetic pending consent',r.county,r.pendingConsent);}
  }else if(mode==='local'){
    if(!snapshot)throw Error('Local snapshot required.');
    for(const k of ['county','theme','type'])add('Filter',k,snapshot.filters[k]||'All');
    for(const k of ['total','complete','completenessPercent','approved','downloads','exportAssetRequests','exportActions','followUps'])add('Filtered assets',k,snapshot[k]);
    for(const k of ['rights','types','themes','downloadThemes','monthly'])for(const r of snapshot[k])add(k,r.label,r.value);
    for(const r of snapshot.counties)for(const k of ['total','metadataGaps','consentReview','restricted'])add('County: '+r.county,k,r[k]);
    for(const [k,v] of Object.entries(snapshot.workspaces))add('All visible workspaces (unfiltered)',k,v);
    if(field)for(const [k,v] of Object.entries(field))add('Field queue (unfiltered, device only)',k,v);else add('Field queue','Status','Unavailable');
  }else throw Error('Unknown analytics mode.');
  return rows.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
