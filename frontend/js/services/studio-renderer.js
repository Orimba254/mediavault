// Local canvas derivatives and artifact construction. Edit here to add layouts; originals stay untouched.
import { getStorageProvider } from './storage-provider.js';
import { fittedRect,validateDimensions,verifiedCaption } from './studio-service.js';
import { zipBytes,essayHtml } from './studio-archive.js';
const encoder=new TextEncoder();
const demo='MediaVault · derivative from preview';
function canvas(w,h){if(!validateDimensions(w,h))throw new Error('Dimensions exceed the safe prototype limit.');const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');if(!g)throw new Error('Canvas is unavailable.');g.fillStyle='#ffffff';g.fillRect(0,0,w,h);return {c,g};}
function loadImage(a){return new Promise((resolve,reject)=>{const path=getStorageProvider().previewPath(a);if(!path){reject(new Error('No preview available.'));return;}const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('Unable to read preview.'));i.src=path;});}
function draw(g,img,x,y,w,h,fit='contain'){const r=fittedRect(img.naturalWidth,img.naturalHeight,w,h,fit);g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.drawImage(img,x+r.x,y+r.y,r.width,r.height);g.restore();}
function line(g,text,x,y,size,maxWidth,color='#1B2835',weight='500'){g.fillStyle=color;g.font=`${weight} ${size}px Arial, sans-serif`;g.fillText(String(text),x,y,maxWidth);}
const labelSize=(w,h)=>Math.min(Math.floor(h/4),Math.max(10,Math.round(w*.018)));
function label(g,w,h){const size=labelSize(w,h);g.fillStyle='#ffffff';g.fillRect(0,h-size*2,w,size*2);line(g,demo,Math.max(4,w*.025),h-size*.55,size,w*.95,'#1B2835','700');}
function blob(c,mime){return new Promise((resolve,reject)=>c.toBlob(b=>b&&b.type===mime?resolve(b):reject(new Error('Requested image encoder unavailable. Select PNG instead.')),mime,.92));}
const imageFormats={png:'image/png',jpg:'image/jpeg',webp:'image/webp'};
async function makeImage(a,recipe){
  const w=recipe.width,h=recipe.height,{c,g}=canvas(w,h),i=await loadImage(a);
  if(recipe.tool==='brand-templates'){
    const split=recipe.template==='editorial';const accent='#0149CA';g.fillStyle=accent;g.fillRect(0,0,w,h*.035);
    if(split){draw(g,i,w*.045,h*.08,w*.54,h*.82,'contain');line(g,'MEDIAVAULT',w*.62,h*.22,w*.024,w*.34,accent,'700');line(g,a.title,w*.62,h*.42,w*.047,w*.34,'#1B2835','700');line(g,a.thematicArea,w*.62,h*.54,w*.027,w*.34);}
    else{draw(g,i,w*.045,h*.075,w*.91,h*.62,'contain');line(g,a.title,w*.05,h*.79,w*.045,w*.9,'#1B2835','700');line(g,[a.programme,a.county].filter(Boolean).join(' · '),w*.05,h*.88,w*.026,w*.9,accent);}
  }else{
    draw(g,i,0,0,w,h,recipe.fit);
    if(recipe.tool==='watermark-manager'){
      const s=Math.min(Math.floor(h/6),Math.max(12,Math.round(w*.035))),t=recipe.watermark||'MediaVault';g.font=`700 ${s}px Arial`;const tw=Math.min(w*.9,g.measureText(t).width+24);const x=recipe.position==='top-left'?w*.03:w-tw-w*.03,y=recipe.position==='top-left'?h*.04:Math.max(h*.04,h-s*1.9);g.fillStyle='rgba(0,0,0,.7)';g.fillRect(x,y,tw,s*1.6);line(g,t,x+10,y+s*1.15,s,tw-20,'#FFFFFF','700');
    }
  }
  return c;
}
function artifact(data,type,ext,summary){return {blob:data instanceof Blob?data:new Blob([data],{type}),ext,summary};}
async function contactSheet(assets){
  const columns=3,rows=Math.ceil(assets.length/columns),w=1500,h=120+rows*330,{c,g}=canvas(w,h);line(g,'MediaVault / Contact sheet',30,55,32,1400,'#1B2835','700');line(g,demo,30,86,20,1400,'#0149CA');
  for(let j=0;j<assets.length;j++){const a=assets[j],x=30+(j%columns)*490,y=105+Math.floor(j/columns)*330;g.fillStyle='#EDEFF3';g.fillRect(x,y,460,250);draw(g,await loadImage(a),x,y,460,250);line(g,`${j+1}. ${a.title}`,x,y+280,22,455,'#1B2835','700');line(g,`${a.id} · ${a.county||'Unassigned'}`,x,y+308,17,455);}
  return artifact(await blob(c,'image/png'),'image/png','png',`${assets.length} images on one PNG contact sheet.`);
}
async function pngFigure(a){const {c,g}=canvas(960,640);draw(g,await loadImage(a),0,0,960,640);return c;}
export async function renderStudio(recipe,assets){
  const a=assets[0];
  if(recipe.tool==='caption-assistant')return artifact(verifiedCaption(a),'text/plain;charset=utf-8','txt',verifiedCaption(a));
  if(recipe.tool==='contact-sheets')return contactSheet(assets);
  if(recipe.tool==='media-kits'){
    const entries=[];const manifest={demo:false,title:recipe.title,usage:recipe.usage,notice:'Derivatives from preview images. Publication rights must be respected.',assets:[]};
    for(const a of assets){const filename=`${a.id}.png`,c=await pngFigure(a);entries.push({name:filename,data:new Uint8Array(await (await blob(c,'image/png')).arrayBuffer())},{name:`${a.id}-caption.txt`,data:verifiedCaption(a)});manifest.assets.push({id:a.id,filename,caption:`${a.id}-caption.txt`});}
    entries.push({name:'manifest.json',data:JSON.stringify(manifest,null,2)},{name:'readme.txt',data:`${demo}\n${recipe.title}\nRequested usage: ${recipe.usage}\nPreviously distributed copies cannot be recovered automatically.`});
    return artifact(zipBytes(entries),'application/zip','zip',`${assets.length} PNG derivatives, captions and a manifest in a ZIP archive.`);
  }
  if(recipe.tool==='photo-essay'){
    const figures=[];for(const a of assets){const c=await pngFigure(a);figures.push({url:c.toDataURL('image/png'),alt:a.verifiedMetadata.altText,caption:verifiedCaption(a)});}
    return artifact(essayHtml(recipe.title,figures),'text/html;charset=utf-8','html',`${recipe.title}\n${assets.map((a,i)=>`${i+1}. ${verifiedCaption(a)}`).join('\n\n')}`);
  }
  const mime=imageFormats[recipe.format];if(!mime)throw new Error('Select a valid image format.');
  return artifact(await blob(await makeImage(a,recipe),mime),mime,recipe.format,`${recipe.width} × ${recipe.height} px · ${recipe.format.toUpperCase()} · independent preview derivative.`);
}
