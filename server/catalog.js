// Derived relational catalog. The application state and live rights checks remain authoritative.
import {canList,statusFor,indexRights} from '../frontend/js/services/rights-service.js';
import {libraryPage} from '../frontend/js/services/library-navigation.js';
export function searchable(a,draft=false){return [a.title,a.type,a.county,a.programme,a.thematicArea,a.intervention,a.description,a.credit,a.technicalMetadata?.originalFilename,a.technicalMetadata?.filename,...(draft?(a.draftMetadata?.tags??[]):[]),...(a.verifiedMetadata?.tags??[])].filter(Boolean).join(' ').toLowerCase();}
export function initCatalog(db){db.exec(`CREATE TABLE IF NOT EXISTS catalog_index(id TEXT PRIMARY KEY, organization_id TEXT NOT NULL, title TEXT NOT NULL, created_at TEXT NOT NULL, county TEXT NOT NULL, type TEXT NOT NULL, theme TEXT NOT NULL, search_public TEXT NOT NULL, search_private TEXT NOT NULL); CREATE INDEX IF NOT EXISTS catalog_county_type ON catalog_index(organization_id,county,type); CREATE INDEX IF NOT EXISTS catalog_theme ON catalog_index(organization_id,theme); CREATE INDEX IF NOT EXISTS catalog_recent ON catalog_index(organization_id,created_at,id); CREATE INDEX IF NOT EXISTS catalog_title ON catalog_index(organization_id,title COLLATE NOCASE,id);`);}
export function rebuildCatalog(db,d){db.prepare('DELETE FROM catalog_index WHERE id NOT IN (SELECT value FROM json_each(?))').run(JSON.stringify(d.assets.assets.map(a=>a.id)));const insert=db.prepare(`INSERT INTO catalog_index VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET organization_id=excluded.organization_id,title=excluded.title,created_at=excluded.created_at,county=excluded.county,type=excluded.type,theme=excluded.theme,search_public=excluded.search_public,search_private=excluded.search_private WHERE catalog_index.organization_id IS NOT excluded.organization_id OR catalog_index.title IS NOT excluded.title OR catalog_index.created_at IS NOT excluded.created_at OR catalog_index.county IS NOT excluded.county OR catalog_index.type IS NOT excluded.type OR catalog_index.theme IS NOT excluded.theme OR catalog_index.search_public IS NOT excluded.search_public OR catalog_index.search_private IS NOT excluded.search_private`);for(const a of d.assets.assets)insert.run(a.id,a.organizationId,a.title,a.createdAt??'',a.county??'',a.type??'',a.thematicArea??'',searchable(a),searchable(a,true));}
const invalid=()=>Object.assign(Error('Invalid catalog filters.'),{status:400});
export function catalogQuery(db,d,role,p={}){
 if(!p||typeof p!=='object'||Array.isArray(p))throw invalid();
 const f={};for(const k of ['query','type','county','theme','collection','status','sort','searchMode']){const v=p[k]??'';if(typeof v!=='string'||v.length>(k==='query'?240:120))throw invalid();f[k]=v;}
 if(!['','words'].includes(f.searchMode)||!['','recent','oldest','title'].includes(f.sort))throw invalid();
 if(p.favorites!==undefined&&typeof p.favorites!=='boolean')throw invalid();
 const fav=p.favoriteIds??[];if(!Array.isArray(fav)||fav.length>5000||!fav.every(v=>typeof v==='string'&&v.length<=120))throw invalid();
 const favorites=new Set(fav);const now=Date.now(),rightsIndex=indexRights(d);const visible=d.assets.assets.filter(a=>canList(a,d,role,now,rightsIndex));
 const eligible=visible.filter(a=>(!f.collection||a.collections.includes(f.collection))&&(!f.status||statusFor(a,d,now,rightsIndex)===f.status)&&(!p.favorites||favorites.has(a.id)));
 // Intersect with the live, projected authorized set before counting or searching. Never trust client IDs.
 const where=['organization_id = ?','id IN (SELECT value FROM json_each(?))'];const args=[d['users-roles'].organizations[0].id,JSON.stringify(eligible.map(a=>a.id))];
 for(const [k,column] of [['county','county'],['type','type'],['theme','theme']])if(f[k]){where.push(column+' = ?');args.push(f[k]);}
 const column=['admin','communications-manager'].includes(role.id)?'search_private':'search_public';
 if(db.kind==='postgres'&&f.searchMode==='words'&&f.query.trim()){where.push(`to_tsvector('simple'::regconfig,${column}) @@ plainto_tsquery('simple'::regconfig,?)`);args.push(f.query.trim());}else for(const word of f.query.toLowerCase().trim().split(/\s+/).filter(Boolean)){where.push(`instr(${column},?) > 0`);args.push(word);}
 const clause=where.join(' AND '),total=db.prepare('SELECT count(*) AS n FROM catalog_index WHERE '+clause).get(...args).n;
 const window=libraryPage(total,p.page,p.size);const order=f.sort==='title'?'title COLLATE NOCASE ASC,id ASC':f.sort==='oldest'?'created_at ASC,id ASC':'created_at DESC,id ASC';
 const ids=db.prepare(`SELECT id FROM catalog_index WHERE ${clause} ORDER BY ${order} LIMIT ? OFFSET ?`).all(...args,window.size,window.start).map(r=>r.id);
 const byId=new Map(visible.map(a=>[a.id,a]));const assets=ids.map(id=>byId.get(id));const selected=new Set(ids);
 return {assets,rights:d.rights.records.filter(r=>selected.has(r.assetId)),visibleTotal:visible.length,total,...window,revision:d.reviewRevision};
}
