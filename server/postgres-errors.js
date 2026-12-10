// Redacted PostgreSQL diagnostics. Never include SQL, parameters, raw driver messages or credentials.
const transport=new Set(['ECONNREFUSED','ECONNRESET','ECONNABORTED','ETIMEDOUT','EPIPE','ENOTFOUND','EHOSTUNREACH','ENETUNREACH','EAI_AGAIN']);
const sqlstate=/^[0-9A-Z]{5}$/;
export function postgresFailure(error,operation,connectionFailed=false){
 const code=typeof error?.code==='string'?error.code:'';
 const connecting=operation==='connect';
 if(connecting&&code==='ERR_MODULE_NOT_FOUND')return {kind:'driver-missing',fatal:false,message:'PostgreSQL driver missing. Run npm install --package-lock=true.'};
 if(connecting&&error?.message==='Database is locked by another MediaVault process.')return {kind:'database-locked',fatal:false,message:'Database is locked by another MediaVault process.'};
 if(transport.has(code))return {kind:'transport',code,fatal:!connecting,message:`PostgreSQL ${connecting?'connection':'transport'} failed (${code}). Check local PostgreSQL availability; restart and verify the last transaction before retrying.`};
 if(sqlstate.test(code)){
  const fatal=!connecting&&(connectionFailed||/^08|^57P0/.test(code));
  const kind=code==='28P01'||code==='28000'?'authentication':code==='3D000'?'database-missing':code==='57014'?'statement-cancelled':code==='40001'||code==='40P01'?'transaction-conflict':fatal?'connection-lost':'sqlstate';
  return {kind,code,fatal,message:`PostgreSQL ${connecting?'connection':'operation'} failed (${code}, ${kind}).${fatal?' Restart and verify the last transaction before retrying.':''}`};
 }
 const timedOut=/timeout|timed out/i.test(typeof error?.message==='string'?error.message:'');
 const kind=timedOut?'driver-timeout':connectionFailed?'connection-lost':'driver-error';
 return {kind,fatal:!connecting,message:`PostgreSQL ${connecting?'connection':'operation'} failed (${kind}).${connecting?' Verify database, credentials and server availability.':' Restart and verify the last transaction before retrying.'}`};
}
