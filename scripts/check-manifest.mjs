// Local vendor schema/semantic check; authenticated forge lint remains required before deploy.
import {validate} from '@forge/manifest';
const result=await validate();
for(const error of result.errors || []) console.log(`${error.level}: ${error.message}`);
if(!result.success) process.exitCode=1;
else console.log('Forge manifest validation passed.');
