// Authenticated, role-aware help. No private evidence or progress is stored.
import {bootstrap} from '../core/bootstrap.js';
import {el,heading,panel,linkButton,notice} from '../core/dom.js';
import {canNavigate} from '../core/session.js';
import {config} from '../core/config.js';
export const lessons=[
 ['library','Find media','Search by caption, filename or tags. Filter the catalog, open an asset and check its permitted usage before requesting an original.'],
 ['collections','Organize media','Group existing assets in a collection. Collection membership does not grant permission to publish or download.'],
 ['field','Submit field media','Use approved local files and accurate captions, dates and location. New intake requires review; keep consent evidence in an approved restricted system.'],
 ['editorial','Manage content requests','Create an internal brief with intended use and a due date. Managers assign and independently review submitted work. Record actual delivery only after current rights and metadata checks.'],
 ['archive-integrity','Verify archive integrity','Use the All assets queue; authorize a checksum check for each page. Only administrators may reconcile availability. Investigate missing or mismatched files; never substitute previews for originals.'],
 ['rights','Review rights and consent','Confirm source evidence, permitted uses, expiry and restrictions. An independent authorized reviewer must approve external use. Legal holds prevent disposal.'],
 ['workflows','Prepare delivery packages','Create a version from the actual original, request independent editorial review, and export only for permitted intended usage. Recheck rights before sharing.'],
 ['organization','Administer the workspace','Review usage and add approved taxonomy terms. Use operator-managed plans and quotas; do not store passwords in taxonomy or notes.'],
 ['users','Protect accounts','Create named accounts with minimum necessary permissions. Revoke sessions on suspected loss and disable or rotate credentials as appropriate.'],
 ['account','Manage your sign-in','Use a unique password, sign out on shared devices, and revoke sessions when a device is lost. Contact the administrator for access changes.']
];
bootstrap('help',(main,ctx)=>{
 main.append(heading('Help & training','Practical guidance for the modules available to your account.','LEARNING CENTER'),notice('MediaVault '+config.batchLabel.split(' · ').at(-1)+' is a pilot release candidate. Access is enforced by the server; a help link never grants new permissions.'));
 for(const [id,title,body] of lessons){if(!canNavigate(id,ctx.role,ctx.data.subscription))continue;const nav=[...config.primaryNav,...config.secondaryNav].find(n=>n.id===id);if(nav)main.append(panel(title,el('p',{},body),linkButton('Open '+nav.label,nav.href,'secondary')));}
 main.append(panel('Report an issue safely',el('p',{},'Contact your organization’s authorized administrator. Include the version, action attempted and non-sensitive error text. Never send passwords, consent evidence, private media or database backups in a support ticket.')));
});
