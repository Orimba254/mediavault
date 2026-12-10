// Interactive library controller. Edit here to change views and connect library components.
import { bootstrap } from '../core/bootstrap.js';
import { el, heading, notice, button } from '../core/dom.js';
import { query } from '../core/router.js';
import { emptyState } from '../components/empty-state.js';
import { libraryCard } from '../components/library-card.js';
import { selectField,textField } from '../components/library-filters.js';
import { uploadDialog } from '../components/upload-zone.js';
import { batchEditDialog } from '../components/batch-edit.js';
import { saveSearchDialog } from '../components/saved-search-dialog.js';
import { previewAsset } from '../components/asset-preview.js';
import { toast } from '../components/toast.js';
import { favorites } from '../services/favorites-service.js';
import { savedSearches } from '../services/saved-search-service.js';
import { editMetadata } from '../services/library-service.js';
import { read,write } from '../core/storage.js';
import { libraryParams,addPageSelection,selectionLimit,pageSizes } from '../services/library-navigation.js';
import { config } from '../core/config.js';
bootstrap('library',async(main,ctx)=>{
  const {data,role}=ctx, favs=favorites(ctx), saved=savedSearches(ctx), selected=new Set(), queue=[];

  const canEdit=role.permissions.includes('asset.edit');
  const canUpload=config.features.libraryUploads && role.permissions.includes('asset.upload');
  const upload=button('Upload files','primary','upload'); upload.hidden=!canUpload;
  const title=heading('Media library','Discover, organize and curate your media archive.'); title.append(upload);
  if(canEdit)title.append(el('a',{href:'intelligence.html',class:'button button--secondary'},'Visual & semantic search'));
  main.append(title,notice(canEdit?'New uploads remain private pending consent review. Changes are saved to the archive.':'Media access follows your account permissions and current consent records.'));
  const search=textField('library-search','Search',query('q'),'Search title, county, theme or tags');search.control.type='search';search.node.classList.add('field--search');
  const wordMode=data.databaseEngine==='postgres'?selectField('library-search-mode','Search matching',[['','Substring'],['words','Whole words (full-text)']],query('searchMode')):null;
  const type=selectField('library-type','Media type',[['','All types'],...data.taxonomy.assetTypes.map(t=>[t.id,t.label])],query('type'));
  const county=selectField('library-county','County',[['','All counties'],...data.taxonomy.counties.map(v=>[v,v])],query('county'));
  const theme=selectField('library-theme','Theme',[['','All themes'],...data.taxonomy.thematicAreas.map(v=>[v,v])],query('theme'));
  const status=selectField('library-status','Rights status',[['','All statuses'],...['Approved','Pending','Unknown','Withdrawn','Safeguarding hold','Embargoed','Expired','Rejected'].map(v=>[v,v])],query('status'));
  const collections=data.collections.collections;
  const collection=selectField('library-collection','Collection',[['','All collections'],...collections.map(c=>[c.id,c.title])],query('collection'));
  const sort=selectField('library-sort','Sort by',[['recent','Newest first'],['oldest','Oldest first'],['title','Title A–Z']],query('sort','recent'));
  const views=[['grid','Grid'],['justified','Justified-style'],['compact','Compact'],['list','List']];
  const view=selectField('library-view','Layout',views,query('view',read('library-view','grid')));
  const favOnly=el('input',{type:'checkbox',id:'favorites-only'});favOnly.checked=query('favorites')==='1';
  const clear=button('Clear filters','secondary'), save=button('Save search','secondary');
  const form=el('form',{class:'library-toolbar','aria-label':'Library filters'},el('div',{class:'filter-row'},search.node,type.node,county.node,...(wordMode?[wordMode.node]:[])),el('div',{class:'filter-row'},theme.node,collection.node,status.node),el('div',{class:'library-toolbar__actions'},el('label',{class:'library-toggle',for:'favorites-only'},favOnly,'Favorites only'),save,clear));
  const savedBox=el('div',{class:'library-saved'}),count=el('p',{class:'library-results',role:'status','aria-live':'polite'}),selectionCount=el('p',{class:'small muted',role:'status'}),queueCount=el('p',{class:'small muted',role:'status'});
  const selectAll=button('Select this page','secondary'),clearSelection=button('Clear selection','ghost'),batch=button('Edit selected','primary');
  const grid=el('div',{});
  const size=selectField('library-size','Per page',pageSizes.map(n=>[String(n),String(n)]),query('size','24'));
  const prev=button('Previous','secondary'),next=button('Next','secondary'),pageLabel=el('p',{role:'status','aria-live':'polite',class:'small muted'});
  const pager=el('nav',{class:'library-pagination','aria-label':'Library result pages'},prev,pageLabel,next,size.node);
  let page=Number(query('page','1')),pageAssets=[];
  main.append(form,savedBox,el('div',{class:'library-controls'},count,el('div',{class:'library-controls__views'},sort.node,view.node)),el('div',{class:'library-selection'},selectionCount,selectAll,clearSelection,batch),queueCount,grid,pager);
  if(!canEdit)batch.hidden=true;
  let request=0,loading=false;
  const fields={query:search.control,type:type.control,county:county.control,theme:theme.control,collection:collection.control,status:status.control,sort:sort.control,...(wordMode?{searchMode:wordMode.control}:{})};
  const filters=()=>({...Object.fromEntries(Object.entries(fields).map(([k,c])=>[k,c.value])),favorites:favOnly.checked});
  function selectionState(){selectionCount.textContent=`${selected.size} selected (max ${selectionLimit})`; batch.disabled=loading||!canEdit||!selected.size;clearSelection.disabled=!selected.size;selectAll.disabled=loading||!pageAssets.length||selected.size>=selectionLimit||pageAssets.every(a=>selected.has(a.id));}
  async function draw(reset=false){
    if(reset){page=1;selected.clear();}
    const seq=++request,f=filters();loading=true;pageAssets=[];selectionState();prev.disabled=next.disabled=true;grid.replaceChildren();count.textContent='Loading archive…';
    let window;
    try{
      const response=await fetch('/api/library/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...f,page,size:size.control.value,favoriteIds:f.favorites?favs.list():[]})});
      if(response.status===401){location.replace('/login.html');return;}
      if(!response.ok)throw Error('Search request failed.');window=await response.json();if(seq!==request)return;
      if(!Array.isArray(window.assets)||!Array.isArray(window.rights))throw Error('Invalid search response.');
    }catch(e){if(seq===request){loading=false;selected.clear();selectionState();count.textContent='Unable to load results. Retry by submitting the search.';grid.replaceChildren(emptyState('Search unavailable','Change a filter or reload to retry.'));}return;}
    if(data.reviewRevision!==window.revision&&selected.size){selected.clear();toast('Archive changed. Select the photographs again.');}
    data.reviewRevision=window.revision;data.assets.assets=window.assets;data.rights.records=window.rights;
    page=window.page;pageAssets=window.assets;loading=false;
    count.textContent=window.total?`Showing ${window.start+1}–${window.end} of ${window.total} matching assets · ${window.visibleTotal} visible in archive`:`0 matching assets · ${window.visibleTotal} visible in archive`;
    pageLabel.textContent=`Page ${window.page} of ${window.pages}`;prev.disabled=window.page<=1;next.disabled=window.page>=window.pages;
    const params=libraryParams(f,view.control.value,page,window.size);if(globalThis.history?.replaceState)history.replaceState(null,'',`library.html${params.size?'?'+params:''}`);
    const layout=views.some(([v])=>v===view.control.value)?view.control.value:'grid';
    grid.replaceChildren(window.total?el('div',{class:`library-gallery library-gallery--${layout}`},pageAssets.map(a=>libraryCard(a,ctx,{selected:selected.has(a.id),favorite:favs.has(a.id),onSelect:checked=>{if(checked&&selected.size>=selectionLimit){toast(`Select no more than ${selectionLimit} assets at once.`);draw();return;}if(checked)selected.add(a.id);else selected.delete(a.id);selectionState();},onFavorite:()=>{const persisted=favs.toggle(a.id);if(!persisted)toast('Favorites saved in memory only.');if(favOnly.checked)draw(true);return favs.has(a.id);},onPreview:()=>previewAsset(a,ctx)}))):emptyState('No matching assets','Try changing your filters.'));
    selectionState();
  }
  function restore(preset){for(const [k,c] of Object.entries(fields)){const value=typeof preset[k]==='string'?preset[k]:'';c.value=value;if(k==='sort'&&!c.value)c.value='recent';}favOnly.checked=preset.favorites===true;selected.clear();draw(true);}
  function drawSaved(){const items=saved.list();savedBox.replaceChildren(el('h2',{class:'library-saved__heading'},'Saved searches'),items.length?el('div',{class:'library-saved__items'},items.map(item=>{const use=button(item.name,'secondary'),remove=button('×','ghost');remove.setAttribute('aria-label',`Delete saved search ${item.name}`);use.addEventListener('click',()=>restore(item.filters));remove.addEventListener('click',()=>{const ok=saved.remove(item.name);drawSaved();toast(ok?'Search removed.':'Search removed in memory only.');});return el('div',{class:'library-saved__item'},use,remove);})) :el('p',{class:'small muted'},'Save your filters to return to them later.'));}
  form.addEventListener('submit',e=>{e.preventDefault();draw(true);});search.control.addEventListener('input',()=>draw(true));
  for(const c of Object.values(fields).slice(1))c.addEventListener('change',()=>draw(true));
  favOnly.addEventListener('change',()=>draw(true));
  size.control.addEventListener('change',()=>draw(true));prev.addEventListener('click',()=>{page--;draw();});next.addEventListener('click',()=>{page++;draw();});view.control.addEventListener('change',()=>{write('library-view',view.control.value);draw();});
  clear.addEventListener('click',()=>restore({sort:'recent'}));save.addEventListener('click',()=>saveSearchDialog(name=>{const ok=saved.save(name,filters());drawSaved();toast(ok?'Search saved.':'Search saved in memory only.');}));
  selectAll.addEventListener('click',()=>{addPageSelection(selected,pageAssets);draw();});clearSelection.addEventListener('click',()=>{selected.clear();draw();});
  batch.addEventListener('click',()=>{if(!canEdit||!selected.size)return;batchEditDialog(ctx,selected.size,patch=>{const r=editMetadata(pageAssets,selected,patch,ctx);if(r.ok){toast(r.message);location.reload();}else toast(r.message);});});
  function drawQueue(){queueCount.textContent=queue.length?`${queue.length} file(s) selected` : '';}
  upload.addEventListener('click',()=>{if(canUpload)uploadDialog(ctx,queue,drawQueue);});
  drawSaved();await draw();
});
