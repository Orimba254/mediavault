// Studio settings and ordered source selection. Edit here to add tool-specific controls.
import {el,button} from '../core/dom.js';
import {singleTools,photoTools,maxStudioAssets} from '../services/studio-policy.js';
import {usageLabels,availableUsages} from '../services/download-service.js';
import {eligibleAssets} from '../services/studio-service.js';
const field=(id,label,node)=>el('div',{class:'field'},el('label',{for:id},label),node);
function select(id,options,value,change){const n=el('select',{id},options.map(([v,t])=>el('option',{value:v},t)));n.value=value;n.addEventListener('change',()=>change(n.value));return n;}
function input(id,value,change,attrs={}){const n=el('input',{id,value,...attrs});n.addEventListener('input',()=>change(n.value));return n;}
export function studioSettings(ctx,state,change){
  const tool=state.tool,fields=[field('studio-usage','Intended usage',select('studio-usage',availableUsages(ctx.role).map(k=>[k,usageLabels[k]]),state.usage,v=>change({usage:v,ids:[]},true)))];
  if(photoTools.includes(tool)){
    const presets=ctx.data['studio-tools'].exportPresets.filter(p=>!p.requiresOriginal).map(p=>[p.id,`${p.label} · ${p.width}${p.height?' × '+p.height:''} px`]);
    fields.push(field('studio-preset','Size preset',select('studio-preset',[['custom','Custom size'],...presets,['square','Square · 1080 × 1080 px']],state.preset,v=>{const p=ctx.data['studio-tools'].exportPresets.find(p=>p.id===v);change(v==='custom'?{preset:v}:v==='square'?{preset:v,width:1080,height:1080}:{preset:v,width:p.width,height:p.height??900,format:p.format==='jpeg'?'jpg':p.format},true);})),el('div',{class:'studio-dimensions'},field('studio-width','Width (px)',input('studio-width',state.width,v=>change({width:Number(v),preset:'custom'}),{type:'number',min:64,max:4096,step:1})),field('studio-height','Height (px)',input('studio-height',state.height,v=>change({height:Number(v),preset:'custom'}),{type:'number',min:64,max:4096,step:1}))),field('studio-format','Output format',select('studio-format',[['png','PNG'],['jpg','JPEG'],['webp','WebP']],state.format,v=>change({format:v}))),tool==='brand-templates'?null:field('studio-fit','Image placement',select('studio-fit',[['contain','Fit whole image'],['cover','Fill frame (crop derivative)']],state.fit,v=>change({fit:v}))));
  }
  if(tool==='watermark-manager')fields.push(field('studio-watermark','Watermark text',input('studio-watermark',state.watermark,v=>change({watermark:v}),{maxlength:60})),field('studio-position','Position',select('studio-position',[['bottom-right','Bottom right'],['top-left','Top left']],state.position,v=>change({position:v}))));
  if(tool==='brand-templates')fields.push(field('studio-template','Layout',select('studio-template',[['editorial','Editorial split'],['poster','Photo-led card']],state.template,v=>change({template:v}))),el('p',{class:'small muted'},'MediaVault templates, not approved MWA brand artwork. Templates fit the entire image.'));
  if(['media-kits','photo-essay'].includes(tool))fields.push(field('studio-title','Draft title',input('studio-title',state.title,v=>change({title:v}),{maxlength:120})));
  return el('div',{class:'studio-settings'},...fields);
}
export function studioSources(ctx,state,change){
  const assets=eligibleAssets(ctx,state.tool,state.usage),single=singleTools.includes(state.tool);
  const list=el('div',{class:'studio-source-list'},assets.map(a=>{const n=el('input',{type:single?'radio':'checkbox',name:'studio-source',value:a.id,checked:state.ids.includes(a.id)});n.addEventListener('change',()=>{let ids=single?[a.id]:n.checked?[...state.ids,a.id]:state.ids.filter(id=>id!==a.id);if(ids.length>maxStudioAssets){n.checked=false;return;}change({ids},true);});return el('label',{class:'studio-source'},n,el('span',{},el('strong',{},a.title),el('small',{},`${a.id} · ${a.type} · Demo`)));}));
  const ordered=el('ol',{class:'studio-order'},state.ids.map((id,i)=>{const a=assets.find(a=>a.id===id);if(!a)return null;const up=button('↑','secondary'),down=button('↓','secondary');up.disabled=i===0;down.disabled=i===state.ids.length-1;up.setAttribute('aria-label',`Move ${a.title} earlier`);down.setAttribute('aria-label',`Move ${a.title} later`);function move(j){const ids=[...state.ids];[ids[i],ids[j]]=[ids[j],ids[i]];change({ids},true);}up.addEventListener('click',()=>move(i-1));down.addEventListener('click',()=>move(i+1));return el('li',{},el('span',{},a.title),up,down);}));
  return el('div',{class:'stack'},el('p',{class:'small muted'},`${assets.length} eligible assets · ${state.ids.length} selected. ${single?'Choose one source.':'Choose up to 12; order determines export sequence.'}`),assets.length?list:el('p',{},'No eligible media for this usage. Try another usage or review rights.'),!single&&state.ids.length?ordered:null);
}
