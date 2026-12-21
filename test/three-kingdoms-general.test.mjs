import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import history from '../assets/js/test-history.js';
import {findAnswerSet} from '../assets/js/test-backdoor-core.mjs';
const product='three-kingdoms-general', dir='tests/'+product+'/';
const api=async()=>{
  assert.ok(existsSync(dir+'model.mjs'),'缺少三国人物计分模型');
  return import('../'+dir+'model.mjs');
};
test('两个首页入口、报告页面与题数一致',()=>{
  const html=readFileSync('index.html','utf8');
  assert.equal(html.split('href="'+dir+'"').length-1,2);
  assert.ok(existsSync(dir+'index.html'));
  assert.match(html,/442<\/strong><span>道情境问题/);
});
test('百人、四阵营、独立文案和有效关系',async()=>{
  const {people,questions}=await api();
  assert.equal(questions.length,24);
  for (const q of questions) assert.equal(new Set(q.options.map(o=>o.text)).size,4);
  assert.equal(people.length,100);
  for(const key of ['name','reminder','quote'])assert.equal(new Set(people.map(p=>p[key])).size,100);
  for(const [f,n] of Object.entries({蜀汉:23,曹魏:23,东吴:23,群雄:31})){
    const group=people.filter(p=>p.faction===f);
    assert.equal(group.length,n);
    assert.equal(group.filter(p=>p.sex==='f').length,5);
  }
  for(const p of people){
    assert.equal(p.tags.length,3);
    assert.ok(p.reminder && p.quote && p.risk && p.strength);
    assert.equal(p.advice.length,3);
    assert.equal(new Set([p.name,p.partner,p.rival]).size,3);
    for (const name of [p.partner,p.rival])assert.ok(people.some(o=>o.name===name),name);
    assert.ok(existsSync('.'+p.image),p.image);
  }
});
test('人物预览不依赖网址参数，100 个示例报告都对应选中的人物',async()=>{
 const {people,questions,match,report}=await api();
 const app=readFileSync(dir+'app.mjs','utf8');
 assert.doesNotMatch(app,/\.has\(['"]review['"]\)|\/api\/three-kingdoms-review/);
 for(const p of people){
   const answers=findAnswerSet({questionCount:questions.length,target:p.id,getResultKey:a=>match(a).person.id});
   assert.ok(answers,p.name);
   assert.equal(report(match(answers),'preview').result.name,p.name);
 }
});
test('范围隔离、结果稳定、画像有区分且快照可保存',async()=>{
 const {match,report}=await api();
 assert.throws(()=>match([]));
 assert.throws(()=>match(Array(24).fill(4)));
 for(const scope of ['all','m','f']){
  const names=new Set();
  for(let v=0;v<4;v++){
   const answers=Array(24).fill(v);
   const r=match(answers,scope);
   assert.deepEqual(match(answers,scope),r);
   if(scope!=='all')assert.equal(r.person.sex,scope);
   const snap=history.validateSnapshot(report(r,'id'));
   assert.equal(snap.productId,product);
   names.add(snap.result.name);
   const values=snap.dimensions.map(d=>d.value);
   assert.equal(values.length,6);
   assert.ok(Math.max(...values)>=80 && Math.max(...values)-Math.min(...values)>=25);
  }
  assert.ok(names.size>=3);
 }
});
test('每次报告都带对应人物的年代、背景、经历、人物关系和出处',async()=>{
 const {people,match,report}=await api();
 const result=match(Array(24).fill(1));
 const intros=new Set();
 for(const person of people){
   const snap=history.validateSnapshot(report({...result,person},'record'));
   const bio=snap.sections.find(s=>s.title==='人物介绍');
   assert.ok(bio,person.name);
   assert.ok(bio.body.includes(person.name));
   assert.equal(bio.items.length,4);
   assert.ok(bio.items.every(x=>x.length>=6));
   assert.ok(people.some(p=>p!==person&&bio.items[2].includes(p.name)),person.name+' 缺少人物关系');
   if(person.name==='孙坚')assert.match(bio.items[2],/孙策.*孙权/);
   if(person.name==='貂蝉')assert.match(bio.body,/演义/);
   intros.add(bio.items[1]);
 }
 assert.equal(intros.size,100);
});

test('六类场景覆盖24题，选项主辅不同且位置不会长期绑定某一倾向',async()=>{
 const {questions}=await api();
 const chapters=new Map();
 const positions=Array.from({length:6},()=>[0,0,0,0]);
 const poles=Array(8).fill(0);
 for(const q of questions){
   chapters.set(q.chapter,(chapters.get(q.chapter)||0)+1);
   assert.equal(new Set(q.options.map(o=>o.main)).size,4,q.title);
   q.options.forEach((o,i)=>{
     assert.equal(o.signal[o.main],3,o.text);
     assert.equal(o.signal.slice(0,6).filter(x=>x===1).length,1);
     assert.equal(o.signal.slice(6).filter(Boolean).length,1);
     assert.ok(o.note && o.note.length>=6,o.text);
     positions[o.main][i]++;
     poles[o.pole]++;
   });
 }
 assert.deepEqual([...chapters.values()],[4,5,4,4,4,3]);
 for(const counts of positions){
   assert.ok(counts.every(n=>n>=3&&n<=5),counts.join());
   assert.equal(counts.reduce((a,b)=>a+b),16);
 }
 assert.ok(poles.every(n=>n>=9&&n<=15),poles.join());
});

test('结果解释分别引用前、中、后段的真实选择，两个相似人物属于本次范围，快照保留分析',async()=>{
 const {match,questions,report}=await api();
 const seen=new Set();
 for(const scope of ['all','m','f']){
   for(let k=0;k<128;k++){
     const a=questions.map((q,i)=>(k*(i+3)+Math.floor(k/(i+1))+i)%4);
     const result=match(a,scope);
     assert.equal(result.evidence?.length,3);
     assert.equal(new Set([result.person,...result.similar].map(p=>p.name)).size,3);
     const snap=history.validateSnapshot(report(result,'test'));
     result.evidence.forEach(({index,text,note},i)=>{
       assert.equal(Math.floor(index/8),i);
       assert.equal(text,questions[index].options[a[index]].text);
       assert.equal(note,questions[index].options[a[index]].note);
       assert.ok(snap.overview[i+1].body.includes(text));
       seen.add(index);
     });
     assert.equal(result.similar.length,2);
     for(const p of result.similar){
       if(scope!=='all')assert.equal(p.sex,scope);
       assert.ok(snap.sections.some(s=>s.title.includes(p.name)&&s.body.includes(p.strength)));
     }
   }
 }
 assert.equal(seen.size,24);
});
