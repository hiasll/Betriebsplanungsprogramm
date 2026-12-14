import {seed} from './seed';
import {prepareModel,publicModel,reduceOperation,RuleError,Model} from './operations';
import {roleNames,permissionsFor} from './permissions';

// Runs the application rules against examples only. Never receives a database or credentials.
export class TestWorkspace {
  model:Model;
  role:string|null=null;
  revision=0;
  private receipts=new Map<string,{fingerprint:string,result:any}>();
  constructor(){
    const model=prepareModel(Object.fromEntries(Object.entries(seed).map(([k,rows])=>[k,(rows as any[]).map((row:any)=>({...row,version:1}))])));
    model.audit=[];
    model.users=roleNames.map((role,i)=>({id:'test-role-'+i,email:'rolle'+i+'@test.invalid',role,employee_id:role==='Monteur'?'e2':role==='Service'?'e4':'e1',overrides:'{}',version:1}));
    this.model=reduceOperation(model,model.users[0],{action:'initialize'}).model;
  }
  select(role:string){if(!roleNames.includes(role))throw new RuleError('Unbekannte Testrolle.');this.role=role;}
  logout(){this.role=null;}
  user(){const u=this.model.users.find(u=>u.role===this.role&&u.id.startsWith('test-role-'));if(!u)throw new RuleError('Bitte eine Testrolle auswählen.',401);return u;}
  snapshot(){const u=this.user();return {data:publicModel(this.model,u),user:{...u,permissions:permissionsFor(u),testMode:true},revision:this.revision,syncedAt:new Date().toISOString()};}
  execute(payload:any){
    const u=this.user();let command=payload.command;
    if(!command){const {kind,item}=payload;if(kind==='times')command={action:'time',item};else if(kind==='users')command={action:'users',item};else if(kind==='assignments')command=item.id&&item.version?{action:'move',item:{...item,scope:'single'}}:{action:'team',item:{order:item.order,date:item.date,start:item.start,end:item.end,members:[{employee:item.employee}]}};else command={action:'save',kind,item};}
    if(['initialize','document'].includes(command.action))throw new RuleError('Diese Aktion ist im Rollentest nicht verfügbar.',403);
    const key=payload.requestId,fingerprint=JSON.stringify([u.id,command]),prior=key&&this.receipts.get(key);
    if(prior){if(prior.fingerprint!==fingerprint)throw new RuleError('Buchungskennung bereits verwendet.',409);return {...prior.result,repeated:true};}
    const result=reduceOperation(this.model,u,command);
    this.model=result.model;this.revision++;
    for(const c of result.changes)this.model.audit.unshift({id:crypto.randomUUID(),actor:u.email,action:c.kind,before:JSON.stringify(c.before),after:JSON.stringify(c.item),created_at:new Date().toISOString()});
    const response={ok:true,notices:result.notices};if(key)this.receipts.set(key,{fingerprint,result:response});return response;
  }
}
