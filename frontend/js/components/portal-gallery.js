// Branded audience gallery. Edit here to change portal photography presentation.
import {el,button,linkButton,sectionTitle} from '../core/dom.js';
import {config} from '../core/config.js';
import {pageUrl} from '../core/router.js';
import {getStorageProvider} from '../services/storage-provider.js';
import {emptyState} from './empty-state.js';
export function portalGallery(view,ctx){
  const {portal,assets,collections,share}=view;
  const featured=assets[0];const path=featured?getStorageProvider().previewPath(featured):null;
  const hero=el('section',{class:'portal-hero'},el('div',{class:'portal-hero__copy'},el('img',{class:'portal-logo portal-logo--light',src:config.brand.light,alt:'MediaVault'}),el('img',{class:'portal-logo portal-logo--dark',src:config.brand.dark,alt:'MediaVault'}),el('p',{class:'eyebrow'},(ctx.data?.['users-roles']?.organizations?.[0]?.name||config.organizationLabel)+' / '+portal.audience+' audience'),el('h2',{},share?.title??portal.displayTitle??portal.label),el('p',{},portal.description||'Explore curated, approved media. Every asset. Every story.'),el('p',{class:'small muted'},`${assets.length} eligible assets · ${collections.length} selected galleries`)),el('div',{class:'portal-hero__visual'},path?el('img',{src:path,alt:'Approved media'}):el('p',{class:'muted'},'No approved cover available')));
  const content=el('div',{class:'stack'});let selected='';
  function draw(){const visible=assets.filter(a=>!selected||a.collections.includes(selected));content.replaceChildren(sectionTitle('Approved media',`${visible.length} assets`),visible.length?el('div',{class:'asset-grid'},visible.map(a=>{const src=getStorageProvider().previewPath(a);return el('article',{class:'asset-card'},el('div',{class:'asset-card__image'},src?el('img',{src,alt:a.verifiedMetadata.altText,loading:'lazy'}):el('p',{},'Preview unavailable')),el('div',{class:'asset-card__body'},el('h3',{class:'asset-card__title'},a.title),el('p',{class:'asset-card__meta'},[a.county,a.programme].filter(Boolean).join(' · ')),!share&&ctx.role.id===view.role.id?linkButton('View asset',pageUrl('asset.html',{id:a.id}),'secondary'):null));})):emptyState('No eligible media','Current consent, audience, embargo and safeguarding rules determine which assets appear.'));}
  const filters=el('div',{class:'portal-filter','aria-label':'Filter portal by gallery'});const options=[['','All galleries'],...collections.map(c=>[c.id,c.title])];for(const [id,title] of options){const b=button(title,'secondary');b.setAttribute('aria-pressed',String(id===selected));b.addEventListener('click',()=>{selected=id;for(const child of filters.children)child.setAttribute('aria-pressed',String(child===b));draw();});filters.append(b);}draw();return el('div',{class:'portal-gallery stack'},hero,filters,content);
}
