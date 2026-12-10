// Branded portal controller and local share management. Edit here to extend audience preview navigation.
import {bootstrap} from '../core/bootstrap.js';
import {el,heading,notice,button,linkButton,sectionTitle} from '../core/dom.js';
import {query,pageUrl} from '../core/router.js';
import {availablePortals,portalProjection,revokeShare} from '../services/portal-service.js';
import {canManagePortals} from '../services/collection-policy.js';
import {editPortal,shareDialog} from '../components/portal-editor.js';
import {portalGallery} from '../components/portal-gallery.js';
import {emptyState} from '../components/empty-state.js';
import {openDialog} from '../components/modal.js';
bootstrap('portal',(main,ctx)=>{
  const manage=canManagePortals(ctx.role),shareId=query('share')||null;const available=availablePortals(ctx);
  let selected=query('portal')||available[0]?.id;let message='';
  function refresh(r){message=r.message;draw();}
  function draw(){
    main.replaceChildren(heading(shareId?'Shared gallery preview':'Media portals','Curated, audience-specific discovery and distribution.'),notice(manage?'Preview audience-specific permissions. Public sharing links are not enabled.':'Your account can browse media approved for your audience.'));
    if(message)main.append(el('p',{class:'gallery-feedback',role:'status'},message));
    if(!shareId){const nav=el('nav',{class:'portal-filter','aria-label':'Audience portals'});for(const p of available){const b=button(p.label,p.id===selected?'primary':'secondary');b.setAttribute('aria-pressed',String(p.id===selected));b.addEventListener('click',()=>{selected=p.id;globalThis.history?.replaceState(null,'',pageUrl('portal.html',{portal:selected}));draw();});nav.append(b);}main.append(nav);}
    const view=portalProjection(ctx,selected,shareId);if(!view){main.append(emptyState('Portal or share unavailable','The selected audience is not available, or the local link is missing, revoked or expired.','portal.html','Return to portals'));return;}
    if(manage&&!shareId){const edit=button('Configure portal','secondary'),share=button('Create demo share','primary');edit.addEventListener('click',()=>editPortal(ctx,view.portal,refresh));share.addEventListener('click',()=>shareDialog(ctx,view.portal,refresh));main.append(el('div',{class:'button-group portal-actions'},edit),el('p',{class:'small muted'},'Administrator preview uses the audience’s permissions, not administrator privileges. Public sharing links are not enabled.'));}
    if(shareId){main.append(el('p',{class:'small muted'},'Local share preview · expires '+view.share.expiresAt+' · preview only.'));const remaining=Date.parse(view.share.expiresAt)-Date.now();globalThis.setTimeout(()=>location.reload(),Math.min(Math.max(remaining,1),2147483647));}
    main.append(portalGallery(view,ctx));
    if(false){const shares=(ctx.data.portalShares??[]).filter(s=>s.portalId===selected);main.append(el('section',{class:'gallery-section'},sectionTitle('Local share links','Revocable links saved locally only.'),shares.length?el('div',{class:'stack'},shares.map(s=>{
      const active=!s.revokedAt&&Date.parse(s.expiresAt)>Date.now(),href=pageUrl('portal.html',{portal:selected,share:s.id});const input=el('input',{type:'text',readonly:true,'aria-label':'Local demo share URL',value:typeof location.origin==='string'?new URL(href,location.href).href:href});
      const copy=button('Copy link'),revoke=button('Revoke','danger');copy.disabled=!active;revoke.disabled=!!s.revokedAt;
      copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(input.value);message='Local demo link copied.';draw();}catch{input.focus();input.select();}});
      revoke.addEventListener('click',()=>{const confirm=button('Revoke local share','danger'),status=el('p',{role:'status'});const dlg=openDialog('Revoke share?',el('div',{class:'modal__body stack'},el('p',{},'The local preview link will stop working. Previously distributed copies cannot be recovered.'),status,confirm));confirm.addEventListener('click',()=>{const r=revokeShare(ctx,s.id);if(!r.ok){status.textContent=r.message;return;}dlg.close();refresh(r);});});
      return el('article',{class:'panel stack'},el('h3',{},s.title),el('p',{class:'small muted'},`${s.revokedAt?'Revoked':active?'Active (demo)':'Expired'} · Expires ${s.expiresAt}`),el('div',{class:'field'},input),el('div',{class:'button-group'},active?linkButton('Open preview',href,'secondary'):null,copy,revoke));
    })):el('p',{class:'muted'},'No demo shares created for this portal.')));}
  }draw();
});
