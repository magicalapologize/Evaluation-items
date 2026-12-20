import {people,match,score,nearest} from '../tests/three-kingdoms-general/model.mjs';
import assert from 'node:assert/strict';
let seed=373091;
const N=1000000;
const scopes=['all','m','f'];
const counts=scopes.map(()=>Array(100).fill(0));
const answers=new Array(24);
for(let i=0;i<N;i++){
  for(let k=0;k<24;k++){
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
    answers[k]=seed>>>30;
  }
  const z=score(answers);
  for(let j=0;j<3;j++){
    const p=nearest(z,scopes[j],answers);
    counts[j][Number(p.id)-1]++;
    if(i%10000===0)assert.equal(match(answers.slice(),scopes[j]).person.name,p.name);
  }
}
for(const [i,s] of scopes.entries()){
  const rows=people.filter(p=>s==='all'||p.sex===s).map(p=>[p.name,counts[i][Number(p.id)-1]]).sort((a,b)=>a[1]-b[1]);
  const fixed=[0,1,2,3].map(k=>match(Array(24).fill(k),s).person.name);
  console.log(s,rows.length,rows.slice(0,4),rows.slice(-4),fixed);
  assert.ok(rows[0][1]>0 && new Set(fixed).size>=3);
  if(!i)assert.ok(rows[0][1]>=N*.004&&rows.at(-1)[1]<=N*.03);
}
