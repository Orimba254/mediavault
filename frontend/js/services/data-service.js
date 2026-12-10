// Authenticated data API. Edit here to extend the API client.
export async function loadData(page){const r=await fetch(page==='library'?'/api/library/context':'/api/data',{cache:'no-store'});if(r.status===401){location.replace('/login.html');throw Error('Sign in required.');}if(!r.ok)throw Error('Unable to load archive.');return r.json();}
