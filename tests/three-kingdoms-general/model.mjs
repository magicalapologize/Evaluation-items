import {biography} from './biographies.mjs';
import {offsets} from './calibration.mjs';
import {questions,traits} from './questions.mjs';
import {people} from './people.mjs';
export {people,questions};
export const productId='three-kingdoms-general';
export const title='测你是哪位三国人物';
const byName=new Map(people.map(p=>[p.name,p]));
const mean=a=>a.reduce((sum,x)=>sum+x,0)/a.length;
const expected=Array(10).fill(0),variance=Array(10).fill(0);
for(const q of questions){
  for(let i=0;i<10;i++){
    const values=q.options.map(o=>o.signal[i]);
    const avg=mean(values);
    expected[i]+=avg;
    variance[i]+=mean(values.map(x=>(x-avg)**2));
  }
}
const sd=variance.map(Math.sqrt);
function unit(values,center){
  const v=values.map(n=>n-center);
  const len=Math.hypot(...v)||1;
  return v.map(x=>x/len);
}
function vector(a,center){
  const main=a.slice(0,6);
  return [...unit(main,mean(main)),...unit(a.slice(6),center)];
}
const pools={all:[],m:[],f:[]};
for(const person of people){
  const profile=vector(person.profile,5);
  const candidate={person,profile,index:pools.all.length};
  pools.all.push(candidate);
  pools[person.sex].push(candidate);
}
export function score(answers){
  if(!Array.isArray(answers)||answers.length!==questions.length) throw new Error('请完成全部题目');
  const totals=Array(10).fill(0);
  for(let i=0;i<questions.length;i++){
    const k=answers[i];
    if(!Number.isInteger(k)||k<0||k>3)throw new Error('选项无效');
    const {signal}=questions[i].options[k];
    for(let j=0;j<10;j++)totals[j]+=signal[j];
  }
  return totals.map((x,i)=>(x-expected[i])/sd[i]);
}
// 六维去均值后有五个自由度，行为轴有四个。共同缩放，避免放大接近中性的信号。
function ranked(z,scope,answers,limit){
  if(!Object.hasOwn(pools,scope))throw new Error('请选择匹配范围');
  const main=z.slice(0,6),avg=mean(main);
  const raw=z.map((n,i)=>i<6?(n-avg)/Math.sqrt(5):n/2);
  const norm=Math.hypot(...raw)/Math.SQRT2;
  const v=raw.map(x=>x/(norm||1));
  const leaders=[];
  const fingerprint=answers.reduce((n,k)=>(Math.imul(n,31)+k+1)>>>0,17);
  const tieKey=c=>(c.index+fingerprint)%people.length;
  for(const c of pools[scope]){
    const p=c.profile;
    let body=0,extra=0;
    for(let j=0;j<6;j++)body+=v[j]*p[j];
    for(let j=6;j<10;j++)extra+=v[j]*p[j];
    const value=.7*body+.3*extra+offsets[scope][c.index];
    let pos=leaders.length;
    while(pos>0){
      const prev=leaders[pos-1];
      if(value<prev.value || (value===prev.value && tieKey(c)>tieKey(prev.c)))break;
      pos--;
    }
    if(pos<limit){
      leaders.splice(pos,0,{c,value});
      if(leaders.length>limit)leaders.pop();
    }
  }
  return leaders.map(entry=>entry.c);
}
export function nearest(z,scope,answers){
  return ranked(z,scope,answers,1)[0].person;
}
function display(z){
  const vals=z.slice(0,6),lo=Math.min(...vals),span=Math.max(...vals)-lo;
  return vals.map((v,i)=>({name:traits[i],value:span?Math.round(35+60*(v-lo)/span):65}));
}
function examples(answers,z,profile){
  // 结合整份答卷和匹配人物的倾向，每八题选一项，尽量展示不同的侧面。
  const user=vector(z,0);
  const weights=profile.map((x,i)=>x+user[i]);
  const used=new Set();
  return [0,8,16].map(start=>{
    let best=-Infinity,choice;
    for(let i=start;i<start+8;i++){
      const o=questions[i].options[answers[i]];
      const alignment=o.signal.reduce((sum,x,j)=>sum+x*weights[j],0);
      const value=alignment-(used.has(o.main)?1:0);
      if(value>best){
        best=value;
        choice={index:i,text:o.text,note:o.note,main:o.main};
      }
    }
    used.add(choice.main);
    return choice;
  });
}
export function match(answers,scope='all'){
  const z=score(answers),dimensions=display(z);
  const [first,...others]=ranked(z,scope,answers,3);
  const person=first.person,similar=others.map(c=>c.person);
  const strongest=traits[z.slice(0,6).indexOf(Math.max(...z.slice(0,6)))];
  const reason='从你在 24 道题里的选择来看，「'+strongest+'」是最突出的倾向，整体气质最接近'+person.name+'。';
  return {person,dimensions,scope,reason,similar,evidence:examples(answers,z,first.profile)};
}
export function report({person:p,dimensions,scope,reason,evidence,similar},attemptId){
  const partner=byName.get(p.partner),rival=byName.get(p.rival);
  const diff=p.profile.slice(0,6).map((x,i)=>x-rival.profile[i]);
  const gap=diff.map(Math.abs).indexOf(Math.max(...diff.map(Math.abs)));
  const styles=['先去试一回','先把来龙去脉弄明白','把人和分工安排好','沿着原路再坚持一阵','守住先前的约定','及时换个办法'];
  const top=person=>person.profile.slice(0,6).indexOf(Math.max(...person.profile.slice(0,6)));
  const otherTop=person=>person.profile.slice(0,6).map((v,i)=>({v,i})).filter(x=>x.i!==top(person)).sort((a,b)=>b.v-a.v)[0].i;
  const section=(title,body,items=[])=>({title,body,items});
  const parallels=similar.map(other=>{
    const profile=vector(other.profile,5);
    const shared=dimensions.map((d,i)=>Math.min((d.value-65)/30,profile[i]));
    const trait=traits[shared.indexOf(Math.max(...shared))];
    return section('相似人物 · '+other.name,'你和'+other.name+'都偏向「'+trait+'」。'+other.strength);
  });
  return {schemaVersion:1,attemptId,productId,productTitle:title,createdAt:new Date().toISOString(),
    result:{name:p.name,subtitle:p.title+' · '+p.type,quote:p.quote,image:p.image},
    tags:p.tags,dimensions,overview:[{label:'匹配范围',title:({all:'全部人物',m:'男性人物',f:'女性人物'})[scope],body:reason},
      ...evidence.map(({index,text,note})=>({label:'第 '+(index+1)+' 题 · '+questions[index].scene,title:note+'。',body:'「'+text+'」'}))],
    sections:[biography(p.name),section('你的优势',p.strength),section('容易踩的坑',p.risk),...parallels,
      section('最佳搭档 · '+partner.name,'你擅长'+styles[top(p)]+'，'+partner.name+'则能帮你'+styles[otherTop(partner)]+'。遇到难题时，可以试着这样分工。'),
      section('取舍对照 · '+rival.name,'你和'+rival.name+'在「'+traits[gap]+'」上的取舍不同。'+(diff[gap]>0?'你':'对方')+'更想'+styles[gap]+'，'+(diff[gap]>0?'对方':'你')+'更想'+styles[diff[gap]>0?otherTop(rival):(gap===top(p)?otherTop(p):top(p))]+'。只是性格侧重不同，不代表真实历史关系。'),
      section('可以试试这三件事','',p.advice),section('给你的提醒',p.reminder)],
    disclaimer:'取材于三国历史与文学演绎，人物关系为性格类比。仅供娱乐与自我探索。'};
}
