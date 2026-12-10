// Intelligence review center. Edit here to change suggestion filters and review dashboard.
import { intelligenceTools } from '../components/intelligence-tools.js';
import { bootstrap } from '../core/bootstrap.js';
import { el,heading,notice,linkButton } from '../core/dom.js';
import { has } from '../core/session.js';
import { visibleAssets } from '../services/asset-service.js';
import { suggestionCard } from '../components/metadata-panel.js';
import { field,select } from '../components/inspector-fields.js';
import { pageUrl } from '../core/router.js';
import { emptyState } from '../components/empty-state.js';
bootstrap('intelligence',async(main,ctx)=>{
  main.append(heading('Intelligence','Review metadata suggestions and verify contextual information.'));
  if(!has(ctx.role,'asset.edit')){main.append(emptyState('Unavailable for this account','Your account lacks permission.'));return;}
  main.append(notice('Local processing only. Human verification remains required.')); 
  const filter=select([['all','All suggestions'],['suggested','Suggested'],['accepted','Accepted, not verified'],['rejected','Rejected'],['verified','Verified metadata']],'suggested');const search=el('input',{type:'search',placeholder:'Search asset or suggestion'}),count=el('p',{role:'status'}),feedback=el('p',{role:'status',class:'review-feedback'}),grid=el('div',{class:'review-grid'});
  function render(message=''){feedback.textContent=message;const entries=visibleAssets(ctx.data,ctx.role).flatMap(a=>a.aiSuggestedMetadata.map(s=>({a,s,status:s.verifiedAt?'verified':s.status})));const q=search.value?.toLowerCase()??'';const results=entries.filter(x=>(filter.value==='all'||x.status===filter.value)&&`${x.a.title} ${x.s.value}`.toLowerCase().includes(q));count.textContent=`${results.length} of ${entries.length} suggestions`;grid.replaceChildren(...(results.length?results.map(({a,s})=>el('section',{class:'panel'},el('h3',{},linkButton(a.title,pageUrl('asset.html',{id:a.id}),'ghost')),suggestionCard(a,s,ctx,render))):[emptyState('No matching suggestions','Change the filters to see other records.')]));}
  main.append(await intelligenceTools(ctx,()=>render()));
  main.append(el('div',{class:'filter-row'},field('Review status',filter),field('Search',search)),count,feedback,grid);filter.addEventListener('change',()=>render());search.addEventListener('input',()=>render());render();
});
