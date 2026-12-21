// Local vendor schema/semantic check; authenticated forge lint remains required before deploy.
import {validate} from '@forge/manifest';
import {readFileSync} from 'node:fs';
import {parse} from 'yaml';
const result=await validate();
const errors=result.errors || [];
// The Dec 2026 CLI requires app.rovo but the published 13.11.0 vendor schema
// has not caught up. Validate the documented metadata separately; never hide
// other validation errors. Remove this compatibility case after the schema ships.
const knownLag=errors.length===1 && errors[0].level==='error' && errors[0].message==="app should NOT have additional property 'rovo'";
const rovo=parse(readFileSync('manifest.yml','utf8')).app?.rovo;
const validRovo=rovo && Object.keys(rovo).sort().join(',')==='description,keywords,tag' &&
  typeof rovo.tag==='string' && rovo.tag.length>0 && rovo.tag.length<=8 &&
  typeof rovo.description==='string' && rovo.description.length>0 && rovo.description.length<=100 &&
  Array.isArray(rovo.keywords) && rovo.keywords.length>0 && rovo.keywords.every(v=>typeof v==='string' && v.length>0) &&
  rovo.keywords.reduce((n,v)=>n+v.length,0)<=50;
if(knownLag && validRovo) console.log('Forge manifest passed with separately validated app.rovo metadata (vendor schema lag).');
else {
  for(const error of errors) console.log(`${error.level}: ${error.message}`);
  if(!result.success) process.exitCode=1;
  else console.log('Forge manifest validation passed.');
}
