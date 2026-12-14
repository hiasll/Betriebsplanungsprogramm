import type {TestWorkspace} from './test-workspace';
let workspace:TestWorkspace|undefined;
export const isTestMode=()=>typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('test')==='1';
export async function testWorkspace(){return workspace??=new (await import('./test-workspace')).TestWorkspace();}
// All application fetches use this adapter. Test mode never falls through to a live API.
export async function appFetch(input:string,init?:RequestInit):Promise<Response>{
  if(!isTestMode())return fetch(input,init);
  try{
    const path=new URL(input,window.location.origin).pathname;
    if(path!=='/api/data')return Response.json({error:'Dateien und Vollsicherungen sind im Rollentest nicht verfügbar.'},{status:403});
    const test=await testWorkspace();
    const method=(init?.method||'GET').toUpperCase();
    if(method==='GET')return Response.json(test.snapshot());
    if(method==='POST')return Response.json(test.execute(JSON.parse(String(init?.body))));
    return Response.json({error:'Methode nicht verfügbar.'},{status:405});
  }catch(e:any){return Response.json({error:e.message},{status:e.status||400});}
}
