// PWA registration and installation controls. Edit here to adjust offline startup behavior.
let installPrompt = null;
let registrationPromise;
const listeners = new Set();
const notify = () => listeners.forEach(fn=>fn());
if (globalThis.addEventListener) {
  globalThis.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt=event; notify(); });
  globalThis.addEventListener('appinstalled', ()=>{installPrompt=null; notify();});
}
export function canInstall() { return Boolean(installPrompt); }
export async function installApp() {
  if (!installPrompt) return false;
  const prompt=installPrompt; installPrompt=null; notify();
  await prompt.prompt();
  return (await prompt.userChoice).outcome==='accepted';
}
export function registerOffline() {
  if (!globalThis.navigator?.serviceWorker || !globalThis.isSecureContext) return Promise.resolve(null);
  if (!registrationPromise) registrationPromise=navigator.serviceWorker.register('./service-worker.js').catch(error=>{registrationPromise=undefined; throw error;});
  return registrationPromise;
}
export function observePwa(fn) {
  listeners.add(fn);
  globalThis.navigator?.serviceWorker?.addEventListener('controllerchange',fn);
  globalThis.addEventListener?.('online',fn);
  globalThis.addEventListener?.('offline',fn);
}
export function offlineReady() { return Boolean(globalThis.navigator?.serviceWorker?.controller?.scriptURL?.endsWith('/service-worker.js')); }
