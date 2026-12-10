import {DatabaseSync} from 'node:sqlite';
import {join,resolve} from 'node:path';
import {backend,connectPostgres,assertBinding,assertSQLite} from './postgres.js';
let shared=null,folderKey=null;
export function openDatabase(folder){if(backend()==='sqlite'){assertSQLite(folder);return new DatabaseSync(join(folder,'mediavault.sqlite'));}const key=resolve(folder);if(!shared){const db=connectPostgres(undefined,{fatalOnDisconnect:true});try{assertBinding(folder,db);}catch(e){db.close();throw e;}shared=db;folderKey=key;}
 if(key!==folderKey)throw Error('Cannot connect multiple runtimes in one process.');return {...shared,close(){}};
}
export function closeDatabase(){if(shared){const db=shared;shared=null;folderKey=null;db.close();}}
