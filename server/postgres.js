import {Worker,MessageChannel,receiveMessageOnPort} from 'node:worker_threads';
import {translate} from './postgres-sql.js';
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {schemaVersion} from './postgres-schema.js';
export const markerName='postgres-binding.json';
export function backend(env=process.env){const mode=env.MV_DATABASE||'sqlite';if(!['sqlite','postgres'].includes(mode))throw Error('MV_DATABASE must be sqlite or postgres.');return mode;}
export function pgConfig(env=process.env){const host=env.MV_PG_HOST||'127.0.0.1',port=Number(env.MV_PG_PORT||55432),database=env.MV_PG_DATABASE||'mediavault_stage',user=env.MV_PG_USER||'mv_stage_owner',password=env.MV_PG_PASSWORD||env.MV_STAGE_DB_PASSWORD;if(!['127.0.0.1','localhost','::1'].includes(host)||!Number.isInteger(port)||port<1||port>65535||!database||!user||!password)throw Error('Provide local PostgreSQL settings and a private password. Remote PostgreSQL is not enabled in this release.');return {host,port,database,user,password,ssl:false};}
export function connectPostgres(config=pgConfig(),{fatalOnDisconnect=false}={}){
 const {port1,port2}=new MessageChannel(),worker=new Worker(new URL('./postgres-worker.js',import.meta.url),{workerData:{port:port2,config},transferList:[port2]});worker.unref();port1.unref();let closed=false;worker.on('error',()=>{});
 const abort=message=>{closed=true;port1.close();void worker.terminate();if(fatalOnDisconnect){console.error(message);process.exit(1);}throw Error(message);};
 function request(op,sql,args){if(closed)throw Error('Database connection closed; restart MediaVault.');const signal=new Int32Array(new SharedArrayBuffer(4));port1.postMessage({op,sql,args,signal});if(Atomics.wait(signal,0,0,35000)==='timed-out'){abort('Database operation timed out; restart and verify the last transaction before retrying.');}const m=receiveMessageOnPort(port1)?.message;if(!m||m.fatal)abort(m?.error||'Database worker did not respond; verify the last transaction.');if(!m.ok)throw Object.assign(Error(m.error),{status:503,diagnostic:m.diagnostic});return m.result;}
 try{request('connect');}catch(e){port1.close();void worker.terminate();throw e;}
 const raw=(sql,args=[])=>request('query',sql,args);const exec=sql=>{for(const part of sql.split(';')){const q=translate(part);if(q)raw(q);}};
 const prepare=sql=>{const q=translate(sql);if(!q)throw Error('Unsupported prepared SQL.');const run=(...args)=>raw(q,args);return {run,get:(...args)=>run(...args).rows[0],all:(...args)=>run(...args).rows};};
 return {kind:'postgres',raw,exec,prepare,close(){if(closed)return;try{request('close');}finally{closed=true;port1.close();void worker.terminate();}}};
}
export function assertBinding(folder,db){const file=join(folder,markerName);if(!existsSync(file))throw Error('PostgreSQL runtime binding missing. Run db:migrate using a verified backup.');const b=JSON.parse(readFileSync(file,'utf8'));const r=db.raw('SELECT binding_id,version FROM mv_live.binding WHERE singleton=1').rows[0];if(!r||r.binding_id!==b.bindingId||r.version!==schemaVersion||b.version!==schemaVersion)throw Error('PostgreSQL runtime binding or schema version mismatch.');return b;}
export function assertSQLite(folder){if(existsSync(join(folder,markerName)))throw Error('This runtime is bound to PostgreSQL. Use MV_DATABASE=postgres or restore a separate SQLite backup; refusing stale SQLite access.');}
