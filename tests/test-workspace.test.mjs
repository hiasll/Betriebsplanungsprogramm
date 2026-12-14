import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {build} from 'esbuild';
mkdirSync('work',{recursive:true});
await build({stdin:{contents:"export * from './lib/test-workspace';export * from './lib/app-fetch';export * from './lib/permissions';",resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'node',format:'esm',outfile:'work/test-workspace-bundle.mjs'});
const {TestWorkspace,appFetch,testWorkspace,roleNames}=await import('../work/test-workspace-bundle.mjs');
test('all seven roles can enter; logout blocks further reads and writes',()=>{
 const t=new TestWorkspace();assert.throws(()=>t.snapshot(),e=>e.status===401);
 for(const role of roleNames){t.select(role);assert.equal(t.snapshot().user.role,role);assert.equal(t.snapshot().user.testMode,true);t.logout();assert.throws(()=>t.execute({command:{action:'save'}}),e=>e.status===401)}
 assert.throws(()=>t.select('Superadmin'));
});
test('worker sees assigned orders and no finance, and cannot grant Admin',()=>{
 const t=new TestWorkspace();t.select('Admin');assert.equal(t.snapshot().data.users.length,7);
 t.select('Monteur');const {data,user}=t.snapshot();assert.equal(user.employee_id,'e2');assert(data.orders.length>0);assert(data.orders.length<6);assert(data.assignments.every(a=>a.employee==='e2'));assert.equal(data.users.length,0);assert.equal(data.calculations.length,0);assert.equal(user.permissions['users.manage'],false);
 assert.throws(()=>t.execute({command:{action:'users',item:{email:'other@test.invalid',role:'Admin'}}}),e=>e.status===403);
});
test('test changes survive role switch, are idempotent and reset with a new workspace',()=>{
 const t=new TestWorkspace();t.select('Admin');const order=t.snapshot().data.orders[0];const payload={command:{action:'save',kind:'orders',item:{...order,title:'Teständerung'}},requestId:'save-once'};t.execute(payload);assert.equal(t.execute(payload).repeated,true);assert.equal(t.revision,1);t.logout();t.select('Geschäftsführung');assert.equal(t.snapshot().data.orders[0].title,'Teständerung');const fresh=new TestWorkspace();fresh.select('Admin');assert.notEqual(fresh.snapshot().data.orders[0].title,'Teständerung');
});
test('test adapter never makes a network request, including after logout and document requests',async()=>{
 const oldWindow=globalThis.window,oldFetch=globalThis.fetch;let calls=0;
 globalThis.window={location:{search:'?test=1',origin:'https://example.test'}};globalThis.fetch=async()=>{calls++;throw Error('Live network called')};
 try{const t=await testWorkspace();assert.equal((await appFetch('/api/data')).status,401);t.select('Admin');assert.equal((await appFetch('/api/data')).status,200);assert.equal((await appFetch('/api/documents',{method:'POST'})).status,403);assert.equal((await appFetch('/api/backup')).status,403);assert.equal((await appFetch('/api/data',{method:'POST',body:JSON.stringify({command:{action:'initialize'}})})).status,403);t.logout();assert.equal((await appFetch('/api/data',{method:'POST',body:'{}'})).status,401);assert.equal(calls,0)}finally{globalThis.window=oldWindow;globalThis.fetch=oldFetch}
});
