// Library-specific card controls. Edit here to change selection, favorites and quick preview actions.
import { el, button } from '../core/dom.js';
import { assetCard } from './asset-card.js';
export function libraryCard(a,ctx,actions) {
  const check = el('input',{type:'checkbox',checked:actions.selected,'aria-label':`Select ${a.title}`});
  const fav = button(actions.favorite ? '★' : '☆','ghost');
  fav.setAttribute('aria-label',`Favorite ${a.title}`);fav.setAttribute('aria-pressed',String(actions.favorite));
  fav.classList.add('library-card__favorite');
  const preview = button('Preview','ghost'); preview.setAttribute('aria-label',`Preview ${a.title}`);
  check.addEventListener('change',()=>actions.onSelect(check.checked));
  fav.addEventListener('click',()=>{const next=actions.onFavorite();fav.setAttribute('aria-pressed',String(next));fav.textContent=next?'★':'☆';});
  preview.addEventListener('click',()=>actions.onPreview());
  return el('article',{class:'library-card'},assetCard(a,ctx),el('div',{class:'library-card__actions'},el('label',{class:'library-card__select'},check,el('span',{},'Select')),fav,preview));
}
