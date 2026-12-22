import {performance} from 'node:perf_hooks';
import {analyze, simulateAbsence, handoverPlan} from '../src/engine/analyze.js';
import {sampleIssues} from '../src/engine/sample.js';
const now = Date.parse('2026-12-21T00:00:00Z');
const issues = sampleIssues(now);
for(let i=0;i<10;i++) analyze(issues,{now});
const times=[];
for(let i=0;i<100;i++) {
  const start=performance.now();
  const result=analyze(issues,{now});
  simulateAbsence(result,['s-omar','s-maya']);
  handoverPlan(result,'s-maya');
  times.push(performance.now()-start);
}
times.sort((a,b)=>a-b);
console.log(JSON.stringify({issues:issues.length,iterations:times.length,medianMs:+times[49].toFixed(2),p95Ms:+times[94].toFixed(2),scope:'Pure engine only; excludes REST, Forge, Rovo and manual work.'},null,2));
