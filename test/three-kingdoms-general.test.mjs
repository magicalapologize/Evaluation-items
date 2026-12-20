import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import history from '../assets/js/test-history.js';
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
   const bio=snap.sections.find(s=>s.title==='人物小传');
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
