// Studio creative tool controller. Edit here to change the workbench and export flow.
import {bootstrap} from '../core/bootstrap.js';
import {el,heading,notice,button,panel,linkButton} from '../core/dom.js';
import {query} from '../core/router.js';
import {studioTools} from '../services/studio-policy.js';
import {checkStudio,recordStudioExport,studioHistory,eligibleAssets} from '../services/studio-service.js';
import {renderStudio} from '../services/studio-renderer.js';
import {studioSettings,studioSources} from '../components/studio-controls.js';
import {emptyState} from '../components/empty-state.js';
bootstrap('studio',(main,ctx)=>{
  if(!ctx.role.permissions.includes('studio.use')){main.append(heading('Studio','Creative derivatives and approved exports.'),emptyState('Studio unavailable','Switch to an authorized account.'));return;}
  const tools=ctx.data['studio-tools'].tools;
  let state={tool:studioTools.includes(query('tool'))?query('tool'):'smart-resize',usage:'internal',ids:[],preset:'square',width:1080,height:1080,format:'png',fit:'contain',watermark:'MediaVault',position:'bottom-right',template:'editorial',title:'MediaVault story'};
  const first=eligibleAssets(ctx,state.tool,state.usage)[0];if(first)state.ids=[first.id];
  let revision=0,prepared=null,url=null,busy=false,message='';
  const cleanup=()=>{if(url)URL.revokeObjectURL(url);url=null;prepared=null;};
  globalThis.addEventListener?.('pagehide',cleanup);
  function invalidate(){revision++;cleanup();message='';}
  function change(patch,redraw=false){Object.assign(state,patch);invalidate();if(redraw)draw();else updatePreview();}
  let preview,feedback,prepareButton,exportButton,historyBox;
  function updateHistory(){const rows=studioHistory(ctx);historyBox.replaceChildren(el('h3',{},'Export request history'),el('p',{class:'small muted'},'Records for the current account. Logs show requests, not successful receipt.'),rows.length?el('div',{class:'studio-history'},rows.map(r=>el('div',{class:'studio-history__row'},el('strong',{},r.filename),el('p',{class:'small muted'},`${r.occurredAt} · ${r.count} asset(s) · ${r.usage}`),r.followUpRequired?el('p',{class:'review-warning'},'Consent withdrawal follow-up required; distributed copies cannot be recovered.'):null))):el('p',{class:'muted'},'No Studio exports recorded.'));}
  function updatePreview(){if(!preview)return;feedback.textContent=message;prepareButton.disabled=busy;exportButton.disabled=busy||!prepared;
    preview.replaceChildren(...[el('h3',{},'Output preview'),prepared?(prepared.blob.type.startsWith('image/')?el('img',{class:'studio-output',src:url,alt:'Generated derivative preview'}):el('pre',{class:'studio-text-output'},prepared.summary)):el('div',{class:'studio-canvas-empty'},el('p',{},busy?'Generating local artifact…':'Select media and prepare a preview.')),prepared?el('p',{class:'small muted'},`${prepared.summary.split('\n')[0]} · ${Math.ceil(prepared.blob.size/1024)} KB`):null].filter(Boolean));}
  async function prepare(){
    if(busy)return;invalidate();const ticket=revision,recipe={...state,ids:[...state.ids]};const check=checkStudio(ctx,recipe);if(!check.ok){message=check.reason;updatePreview();return;}
    busy=true;updatePreview();try{const result=await renderStudio(recipe,check.assets);if(ticket!==revision)return;const current=checkStudio(ctx,recipe);if(!current.ok)throw new Error(current.reason);prepared={...result,recipe};if(result.blob.type.startsWith('image/'))url=URL.createObjectURL(result.blob);message='Demo artifact prepared. Review before downloading.';}catch(e){if(ticket===revision)message=e.message||'Unable to prepare artifact.';}finally{busy=false;updatePreview();}
  }
  function download(){if(!prepared||busy)return;const p=prepared,filename=`mediavault-${p.recipe.tool}-${Date.now()}.${p.ext}`;const result=recordStudioExport(ctx,p.recipe,filename);if(!result.ok){cleanup();message=result.reason;updatePreview();return;}const link=document.createElement('a'),downloadUrl=URL.createObjectURL(p.blob);link.href=downloadUrl;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(downloadUrl),30000);message=`Download requested. ${result.message}`;updatePreview();updateHistory();}
  function draw(){
    const tool=tools.find(t=>t.id===state.tool);main.replaceChildren(heading('Studio','Create independent creative derivatives, prepare media kits and build visual stories.','CREATIVE PRODUCTION'),linkButton('Open original-based media workflows','workflows.html','secondary'),notice('Create derivatives from preview images. Originals are never modified. Current rights are checked again when recording exports.'));
    const navigation=el('nav',{class:'studio-tools','aria-label':'Studio tools'},tools.map(t=>{const b=button(t.title,state.tool===t.id?'primary':'secondary');b.setAttribute('aria-pressed',String(state.tool===t.id));b.addEventListener('click',()=>{const next=eligibleAssets(ctx,t.id,state.usage);change({tool:t.id,ids:next.length?[next[0].id]:[]},true);});return b;}));
    main.append(navigation,el('div',{class:'studio-heading'},el('h2',{},tool.title),el('p',{class:'muted'},tool.description)));
    feedback=el('p',{class:'gallery-feedback',role:'status','aria-live':'polite'});preview=el('section',{class:'panel studio-preview-panel'});historyBox=el('section',{class:'panel studio-history-panel'});prepareButton=button('Prepare preview','primary');exportButton=button('Download output','secondary');prepareButton.addEventListener('click',prepare);exportButton.addEventListener('click',download);
    main.append(el('div',{class:'studio-workbench'},el('div',{class:'stack'},panel('1. Configure output',studioSettings(ctx,state,change)),panel('2. Select source media',studioSources(ctx,state,change))),el('div',{class:'stack'},preview,el('div',{class:'studio-actions'},prepareButton,exportButton),feedback,el('p',{class:'small muted'},'Prepared artifacts remain in page memory. Downloaded copies are independent; originals and seed records remain unchanged. Original downloads are available through the asset inspector when permitted.'),historyBox)));updatePreview();updateHistory();
  }draw();
});
