// Library view state: URL-safe filters and bounded client-side pagination.
export const pageSizes=[24,48,96];
export const selectionLimit=500;
export function libraryPage(total,requested=1,size=24){
  size=pageSizes.includes(Number(size))?Number(size):24;
  total=Math.max(0,Math.floor(Number(total)||0));
  const pages=Math.max(1,Math.ceil(total/size));
  const n=Number(requested),page=Math.min(pages,Math.max(1,Number.isFinite(n)?Math.floor(n):1));
  const start=(page-1)*size,end=Math.min(total,start+size);
  return {page,pages,size,start,end};
}
export function libraryParams(filters,layout,page,size){
  const p=new URLSearchParams();
  for(const [key,value] of Object.entries({q:filters.query,searchMode:filters.searchMode,type:filters.type,county:filters.county,theme:filters.theme,collection:filters.collection,status:filters.status,sort:filters.sort==='recent'?'':filters.sort,favorites:filters.favorites?'1':'',view:layout,page:page>1?String(page):'',size:size!==24?String(size):''}))if(value)p.set(key,value);
  return p;
}
export function addPageSelection(selected,assets,limit=selectionLimit){
  for(const a of assets){if(selected.size>=limit)break;selected.add(a.id);}
  return selected;
}
