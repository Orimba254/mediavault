// Persistent state repository with optional local PostgreSQL backend.
import {assertTenantState} from './tenant.js';
import {openDatabase} from './database.js';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {initCatalog,rebuildCatalog,catalogQuery} from './catalog.js';
import {rebuildPostgres,rankPostgres,rankTextPostgres} from './postgres-projection.js';
export function openStore(folder, seed, tenant=null){
 mkdirSync(folder,{recursive:true});const db=openDatabase(folder);db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, payload TEXT NOT NULL); CREATE TABLE IF NOT EXISTS audit (revision INTEGER PRIMARY KEY, timestamp TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, payload TEXT NOT NULL);');
 if(!db.prepare('SELECT id FROM state WHERE id=1').get()){
  if(db.kind==='postgres')throw Error('Migrated state missing; refusing to seed PostgreSQL.');
  const data=Object.fromEntries(readdirSync(seed).filter(n=>n.endsWith('.json')&&n!=='import-manifest.json').map(n=>[n.slice(0,-5),JSON.parse(readFileSync(join(seed,n),'utf8'))]));
  db.prepare('INSERT INTO state VALUES(1,0,?)').run(JSON.stringify(data));
 }
 db.exec('CREATE TABLE IF NOT EXISTS replicas (asset_id TEXT NOT NULL, provider TEXT NOT NULL, destination TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(asset_id,provider,destination));');
 const replicas=()=>db.prepare('SELECT payload FROM replicas').all().map(r=>JSON.parse(r.payload));
 const saveReplica=r=>db.prepare('INSERT INTO replicas VALUES(?,?,?,?) ON CONFLICT(asset_id,provider,destination) DO UPDATE SET payload=excluded.payload').run(r.assetId,r.provider,r.destination,JSON.stringify(r));
 const get=()=>{const row=db.prepare('SELECT revision,payload FROM state WHERE id=1').get();return {...JSON.parse(row.payload),reviewRevision:row.revision};};
 assertTenantState(get(),tenant);const rebuild=d=>db.kind==='postgres'?rebuildPostgres(db,d):rebuildCatalog(db,d);initCatalog(db);db.exec('BEGIN IMMEDIATE');try{rebuild(get());db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
 function save(data,revision,actor,action,payload){assertTenantState(data,tenant);db.exec('BEGIN IMMEDIATE');try{delete data.reviewRevision;const r=db.prepare('UPDATE state SET revision=revision+1,payload=? WHERE id=1 AND revision=?').run(JSON.stringify(data),revision);if(!r.changes)throw new Error('Records changed. Reload and retry.');db.prepare('INSERT INTO audit VALUES(?,?,?,?,?)').run(revision+1,new Date().toISOString(),actor,action,JSON.stringify(payload));rebuild(data);db.exec('COMMIT');return {...data,reviewRevision:revision+1};}catch(e){db.exec('ROLLBACK');throw e;}}
 db.exec('CREATE TABLE IF NOT EXISTS notification_reads (user_id TEXT NOT NULL, event_id TEXT NOT NULL, PRIMARY KEY(user_id,event_id));');
 const readNotifications=user=>db.prepare('SELECT event_id FROM notification_reads WHERE user_id=?').all(user).map(r=>r.event_id);
 const markNotifications=(user,ids)=>{db.exec('BEGIN IMMEDIATE');try{const insert=db.prepare('INSERT OR IGNORE INTO notification_reads VALUES(?,?)');for(const id of ids)insert.run(user,id);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}};
 return {get,save,database:db.kind||'sqlite',rankText:db.kind==='postgres'?(org,q,ids)=>rankTextPostgres(db,org,q,ids):null,rankVectors:db.kind==='postgres'?(org,key,v,eligible)=>rankPostgres(db,org,key,v,eligible):null,catalog:(d,role,p)=>catalogQuery(db,d,role,p),replicas,saveReplica,readNotifications,markNotifications,close:()=>db.close()};
}
