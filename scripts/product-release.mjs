// Export exactly the committed generic product paths. No working-tree files, no live data.
import {spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,writeFileSync,renameSync,rmSync,realpathSync} from 'node:fs';
import {resolve,join,dirname,relative,isAbsolute,sep} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {verifyRelease} from './release-verify.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
const safe=p=>typeof p==='string'&&p.length<=240&&!p.includes('\\')&&!p.includes(':')&&!isAbsolute(p)&&p.split('/').every(x=>/^[a-zA-Z0-9._-]+$/.test(x)&&x!=='.'&&x!=='..'&&!/^(private|runtime|runtimes|originals|backups|credentials|secrets|node_modules|models|storage|uploads|logs|\.git|\.ai-venv)$/i.test(x))&&!/(^|\/)\.env($|\.)|\.(sqlite[^/]*|db|key|pem|pfx|p12|zip|log|bak)$/i.test(p);
const inside=(parent,child)=>{const rel=relative(parent,child);return rel===''||(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep));};
export function buildProductRelease(repository,destination){
 const root=realpathSync.native(repository),dest=resolve(destination);if(existsSync(dest)||inside(root,dest)||inside(dest,root))throw Error('Choose a new output directory outside the Git repository.');
 const git=(...args)=>{const r=spawnSync('git',['-C',root,...args],{maxBuffer:32*1024*1024,windowsHide:true,env:{...process.env,GIT_OPTIONAL_LOCKS:'0'}});if(r.error||r.status!==0)throw Error('Git operation failed: '+args[0]);return r.stdout;};
 // Git reports Windows paths using its own spelling; compare canonical paths using the native path API.
 if(git('rev-parse','--is-inside-work-tree').toString().trim()!=='true'||git('rev-parse','--show-prefix').toString().trim()!==''||relative(root,realpathSync.native(git('rev-parse','--show-toplevel').toString().trim()))!=='')throw Error('Run from the repository root.');
 if(git('status','--porcelain','--untracked-files=normal').length)throw Error('Commit reviewed changes first; working tree must be clean.');
 const commit=git('rev-parse','HEAD').toString().trim();if(!/^[a-f0-9]{40,64}$/.test(commit))throw Error('Invalid commit.');
 const entries=new Map();for(const line of git('ls-tree','-r','-z',commit).toString().split('\0').filter(Boolean)){const m=/^(100644|100755) blob ([a-f0-9]{40,64})\t(.+)$/.exec(line);if(!m||!safe(m[3])||entries.has(m[3]))throw Error('Unsafe tracked file.');entries.set(m[3],m[2]);}
 const blob=p=>{if(!entries.has(p))throw Error('Required tracked file absent: '+p);return git('cat-file','blob',entries.get(p));};
 const pkg=JSON.parse(blob('package.json')),edition=JSON.parse(blob('product-edition.json')),old=JSON.parse(blob('product-manifest.json')),lock=JSON.parse(blob('package-lock.json'));
 if(pkg.name!=='mediavault-product'||edition.edition!=='generic-managed'||edition.version!==pkg.version||old.version!==pkg.version||old.format!==1||!Array.isArray(old.files)||lock.name!==pkg.name||lock.version!==pkg.version||lock.packages?.['']?.version!==pkg.version||JSON.stringify(lock.packages?.['']?.dependencies)!==JSON.stringify(pkg.dependencies))throw Error('Generic edition, inventory and dependency lock must agree.');
 const approved=new Set(old.files.map(x=>x.path));if(approved.size!==old.files.length||[...approved].some(p=>!safe(p)||p==='product-manifest.json'))throw Error('Invalid reviewed inventory path list.');approved.add('package-lock.json');
 if(entries.size!==approved.size+1||[...entries.keys()].some(p=>p!=='product-manifest.json'&&!approved.has(p)))throw Error('Tracked paths differ from reviewed inventory. Review additions before release.');
 const parent=dirname(dest);mkdirSync(parent,{recursive:true});if(inside(root,realpathSync(parent)))throw Error('Release output resolves inside repository.');const tmp=dest+'.partial-'+randomUUID();mkdirSync(tmp,{mode:0o700});
 try{const files=[];for(const p of [...approved].sort()){const b=blob(p),target=join(tmp,p);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,b,{flag:'wx'});files.push({path:p,bytes:b.length,sha256:digest(b)});}writeFileSync(join(tmp,'product-manifest.json'),JSON.stringify({format:1,version:pkg.version,sourceCommit:commit,files},null,2)+'\n',{flag:'wx'});const result=verifyRelease(tmp,{strict:true});if(existsSync(dest))throw Error('Output exists.');renameSync(tmp,dest);return {...result,sourceCommit:commit,note:'Committed source export; unsigned inventory. Human source, secret and license review remains required.'};}catch(e){rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:200});throw e;}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{if(process.argv.length!==3)throw Error('Usage: npm run release:build -- <new-external-output-directory>');console.log(JSON.stringify(buildProductRelease(process.cwd(),process.argv[2]),null,2));}catch(e){console.error(e.message);process.exitCode=1;}}
