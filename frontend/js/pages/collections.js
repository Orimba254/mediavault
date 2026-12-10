// Nested gallery browser and management controller. Edit here to extend collection navigation.
import {bootstrap} from '../core/bootstrap.js';
import {el,heading,notice,button,linkButton,sectionTitle} from '../core/dom.js';
import {query,pageUrl} from '../core/router.js';
import {visibleCollections,childCollections,collectionTrail,collectionAssets,deleteCollection} from '../services/collection-service.js';
import {canManageCollections} from '../services/collection-policy.js';
import {collectionCard} from '../components/collection-card.js';
import {assetCard} from '../components/asset-card.js';
import {editCollection} from '../components/collection-editor.js';
import {openDialog} from '../components/modal.js';
import {emptyState} from '../components/empty-state.js';
bootstrap('collections',(main,ctx)=>{
  const manage=canManageCollections(ctx.role);let active=query('id')||null;let message='';
  function show(id,result){active=id;message=result?.message??'';globalThis.history?.replaceState(null,'',pageUrl('collections.html',{id}));draw();}
  function draw(){
    const collections=visibleCollections(ctx.data,ctx.role),current=collections.find(c=>c.id===active);
    const unavailable=active&&!current;const children=childCollections(current?.id??null,ctx.data,ctx.role);const assets=current?collectionAssets(current.id,ctx.data,ctx.role):[];
    const head=heading(current?.title??'Collections',current?.description??'Curate the visual archive into nested galleries.');const actions=el('div',{class:'button-group'});
    if(manage){const add=button(current?'New subgallery':'New collection','primary');add.addEventListener('click',()=>editCollection(ctx,null,show,current?.id??null));actions.append(add);}
    if(current){actions.append(linkButton('Open in Library',pageUrl('library.html',{collection:current.id}),'secondary'));if(manage){const edit=button('Edit gallery');edit.addEventListener('click',()=>editCollection(ctx,current,show));actions.append(edit);const del=button('Delete empty gallery');del.disabled=Boolean(children.length||assets.length);del.addEventListener('click',()=>{const confirm=button('Delete gallery','danger');const status=el('p',{role:'status'});const dlg=openDialog('Delete empty gallery?',el('div',{class:'modal__body stack'},el('p',{},'Only empty leaf galleries can be deleted. Original media is never deleted.'),status,confirm));confirm.addEventListener('click',()=>{const r=deleteCollection(ctx,current.id);if(!r.ok){status.textContent=r.message;return;}dlg.close();show(current.parentId,r);});});actions.append(del);}}
    head.append(actions);
    const trail=el('nav',{class:'gallery-trail','aria-label':'Gallery breadcrumb'},el('a',{href:'collections.html'},'All collections'),...collectionTrail(current?.id,ctx.data,ctx.role).map(c=>el('span',{},' / ',el('a',{href:pageUrl('collections.html',{id:c.id}),'aria-current':c.id===current?.id?'page':null},c.title))));
    main.replaceChildren(head,notice('Collection membership never grants publication rights.'),trail);
    if(message)main.append(el('p',{class:'gallery-feedback',role:'status'},message));
    if(unavailable){main.append(emptyState('Gallery unavailable','This gallery does not exist or is not visible to the selected account.','collections.html','View collections'));return;}
    main.append(el('section',{class:'gallery-section'},sectionTitle(current?'Subgalleries':'Browse galleries',`${children.length} visible galleries`),children.length?el('div',{class:'card-grid'},children.map(c=>collectionCard(c,ctx))):el('p',{class:'muted'},'No subgalleries yet.')));
    if(current)main.append(el('section',{class:'gallery-section'},sectionTitle('Gallery assets',`${assets.length} direct asset references`),assets.length?el('div',{class:'asset-grid'},assets.map(a=>assetCard(a,ctx))):emptyState('No assets in this gallery','Add references through Edit gallery if your account allows it.')));
  }draw();
});
