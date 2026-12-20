// 用独立于验收样本的均匀答卷修正原型疏密差。只在题库或原型发生变化时运行。
import {writeFileSync} from 'node:fs';
import {score,nearest,people} from '../tests/three-kingdoms-general/model.mjs';
import {offsets} from '../tests/three-kingdoms-general/calibration.mjs';
let seed=971013;
const samples=Array.from({length:120000},()=>{
 const answers=Array.from({length:24},()=>{
   seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
   return seed>>>30;
 });
 return [score(answers),answers];
});
for(const [scope,delta] of Object.entries(offsets)){
 delta.fill(0);
 const group=people.filter(p=>scope==='all'||p.sex===scope);
 for(let step=0;step<8;step++){
  const counts=new Array(100).fill(0);
  for(const [v,a] of samples)counts[Number(nearest(v,scope,a).id)-1]++;
  for(const p of group){
    const i=Number(p.id)-1;
    const update=.031*Math.log(samples.length/group.length/Math.max(1,counts[i]));
    delta[i]=+Math.min(.145,Math.max(-.145,delta[i]+update)).toFixed(5);
  }
 }
}
writeFileSync(new URL('../tests/three-kingdoms-general/calibration.mjs',import.meta.url),
  '// 由 scripts/calibrate-three-kingdoms-general.mjs 按人物编号生成。\nexport const offsets='+JSON.stringify(offsets)+';\n');
