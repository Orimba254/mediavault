// Rights center. Edit here to extend consent filters and asset review links.
import {governanceTools,securityAudit} from '../components/governance-tools.js';
import { bootstrap } from '../core/bootstrap.js';
import { el,heading,notice,linkButton,panel } from '../core/dom.js';
import { has } from '../core/session.js';
import { statusFor,rightsFor } from '../services/rights-service.js';
import { visibleAssets } from '../services/asset-service.js';
import { pageUrl } from '../core/router.js';
import { field,select,statusBadge } from '../components/inspector-fields.js';
import { emptyState } from '../components/empty-state.js';
bootstrap('rights',(main,ctx)=>{
  main.append(heading('Rights & consent','Manage publication permissions, consent, safeguarding and recorded usage follow-up.'));
  if(!has(ctx.role,'rights.manage')){main.append(emptyState('Unavailable for this account','Your account lacks permission.'));return;}
  main.append(notice(ctx.data.rights.withdrawalNotice+' Review actual consent before granting publication rights.'));
  const assets=visibleAssets(ctx.data,ctx.role),filter=select([['all','All statuses'],...['Approved','Pending','Unknown','Rejected','Withdrawn','Safeguarding hold','Embargoed','Expired'].map(x=>[x,x]),['followup','Follow-up required'],['release','Awaiting second reviewer']],'all');
  const search=el('input',{type:'search',placeholder:'Search asset titles or counties'}),count=el('p',{role:'status'}),result=el('div',{class:'table-wrap'});
  const metrics=el('div',{class:'review-metrics'},...['Approved','Pending','Withdrawn','Safeguarding hold'].map(s=>panel(s,el('p',{class:'panel__value'},assets.filter(a=>statusFor(a,ctx.data)===s).length))));
  function draw(){const q=search.value?.toLowerCase()??'';const list=assets.filter(a=>(filter.value==='all'||filter.value===statusFor(a,ctx.data)||(filter.value==='followup'&&rightsFor(a,ctx.data)?.followUpRequired)||(filter.value==='release'&&rightsFor(a,ctx.data)?.releaseProposal))&&`${a.title} ${a.county}`.toLowerCase().includes(q));count.textContent=`${list.length} of ${assets.length} records`;result.replaceChildren(list.length?el('table',{},el('caption',{class:'sr-only'},'Rights records'),el('thead',{},el('tr',{},['Asset','Effective status','Follow-up','Review'].map(t=>el('th',{scope:'col'},t)))),el('tbody',{},list.map(a=>el('tr',{},el('td',{},a.title,el('p',{class:'small muted'},a.county??'Archive')),el('td',{},statusBadge(statusFor(a,ctx.data))),el('td',{},rightsFor(a,ctx.data)?.followUpRequired?'Required':'—'),el('td',{},linkButton('Inspect',pageUrl('asset.html',{id:a.id}),'secondary')))))):emptyState('No matching records','Try another status or keyword.'));}
  main.append(metrics,el('div',{class:'filter-row'},field('Status',filter),field('Search',search)),count,result);filter.addEventListener('change',draw);search.addEventListener('input',draw);draw();main.append(governanceTools(ctx,assets));if(ctx.role.id==='admin')main.append(securityAudit());
});
