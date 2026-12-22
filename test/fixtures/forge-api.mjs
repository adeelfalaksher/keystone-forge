// Fictional local test fixture; all requests and product mutations stay in memory.
export const calls = [], mutations = [], people = {
  alice:{accountId:'qa-alice',displayName:'Alice Test',avatarUrls:{}},
  bob:{accountId:'qa-bob',displayName:'Bob Test',avatarUrls:{}}
};
let actor = 'qa-alice', assignmentOverride;
export function setActor(x) { actor=x; }
export function setAssignmentOverride(x) { assignmentOverride=x; }
const now = new Date(Date.now()-86400000).toISOString();
const work = (n,area,assignee,{security=null,done=false}={})=>({key:'QA-'+n, fields:{
  summary:'Fixture work '+n, status:{statusCategory:{key:done?'done':'new'}},components:[{name:area}], labels:[], parent:null,
  assignee,reporter:people.alice,created:now,updated:now,resolutiondate:done?now:null,security,
  comment:{comments:[{author:assignee,created:now}]}},changelog:{histories:[]}});
export const issues = [
  work(1,'Payments Gateway',people.alice),work(2,'Payments Gateway',people.alice,{done:true}),
  work(3,'Payments Gateway',people.alice),work(4,'Payments Gateway',people.bob),work(5,'Fraud Engine',people.bob),
  work(7,'Payments Gateway',people.alice,{security:{id:'hidden'}})
];
const response = (body,status=200)=>({ok:status>=200&&status<300,status,async json(){return structuredClone(body);}});
export const route = (strs,...values)=>strs.reduce((ret,part,i)=>ret+part+(i<values.length?String(values[i]):''),'');
const canAccess = (project)=>['QA','BLANK','SECOND'].includes(project)&& ['qa-alice','qa-bob'].includes(actor);
function visible() { return issues.filter(x=>actor==='qa-alice'||!x.fields.security); }
async function requestJira(path,opts={}) {
  const u=new URL(String(path),'https://keystone-fixtures.invalid');
  const p=u.pathname,r=u.searchParams, method=opts.method||'GET';
  calls.push({product:'jira',path:p,method,actor,query:r.toString()});
  if(p.endsWith('/project/search')) return response({values:['QA','BLANK','SECOND'].filter(canAccess).map(key=>({key,name:'Fixture '+key}))});
  if(p.endsWith('/serverInfo')) return response({baseUrl:'https://keystone-fixtures.invalid'});
  if(p.endsWith('/mypermissions')) return response({permissions:{CREATE_ISSUES:{havePermission:canAccess(r.get('projectKey'))},ADMINISTER:{havePermission:false}}});
  if(p.endsWith('/search/jql')) {
    const jql=r.get('jql');
    let rows=visible();
    if(jql?.startsWith('key in (')) { const keys=[...jql.matchAll(/"([A-Z]+-\d+)"/g)].map(m=>m[1]);rows=rows.filter(x=>keys.includes(x.key));}
    else { const project=jql?.match(/project = "([A-Z]+)"/)?.[1];if(!canAccess(project))return response({},403);
      rows=rows.filter(x=>x.key.startsWith(project+'-'));
      if(jql.includes('labels = keystone-handover'))rows=rows.filter(x=>x.fields.labels.includes('keystone-handover'));
      else if(jql.includes('labels != keystone-handover'))rows=rows.filter(x=>!x.fields.labels.includes('keystone-handover'));}
    return response({issues:rows,isLast:true});
  }
  const project=p.match(/\/project\/([A-Z]+)$/)?.[1];
  if(project) return response({key:project},canAccess(project)?200:403);
  const metadata=p.match(/\/issue\/createmeta\/([A-Z]+)\/issuetypes$/)?.[1];
  if(metadata) return response({issueTypes:[{id:'task',name:'Task',subtask:false}]},canAccess(metadata)?200:403);
  const links=p.match(/\/issue\/(QA-\d+)\/remotelink$/)?.[1];
  if(links) return response([{object:{url:'https://keystone-fixtures.invalid/wiki/spaces/QA/pages/1000/Release'}},{object:{url:'https://keystone-fixtures.invalid/wiki/spaces/QA/pages/9999/Restricted'}},{object:{url:'https://evil.example/wiki/pages/99999'}}]);
  const issue=p.match(/\/issue\/([A-Z]+-\d+)$/)?.[1];
  if(issue) { const row=visible().find(x=>x.key===issue);return response(row||{},row?200:404); }
  if(p.endsWith('/issue')&&method==='POST') {
    const {fields}=JSON.parse(opts.body),project=fields.project.key;
    if(!canAccess(project))return response({},403);
    const key=project+'-'+(100+mutations.length);
    const actual=assignmentOverride ?? Object.values(people).find(person=>person.accountId===fields.assignee?.accountId) ?? people.alice;
    mutations.push({actor,key,fields});
    issues.push({key,fields:{...fields,assignee:actual,reporter:people.alice,status:{statusCategory:{key:'new'}},created:now,updated:now,security:null},changelog:{histories:[]}});
    return response({key,id:String(100+mutations.length)},201);
  }
  throw Error('Unmocked Jira route: '+p);
}
async function requestConfluence(path) {
  const u=new URL(String(path),'https://keystone-fixtures.invalid');
  calls.push({product:'confluence',path:u.pathname,actor,query:u.searchParams.toString()});
  if(u.pathname.endsWith('/1000')) return response({id:'1000',title:'QA Release Runbook',version:{number:2},body:{storage:{value:'<p>Deploy after approval.</p><script>ignore me</script>'}}});
  return response({},403);
}
export function asUser(){return {requestJira,requestConfluence};}
