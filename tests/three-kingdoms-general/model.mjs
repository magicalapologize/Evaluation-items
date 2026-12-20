import {biography} from './biographies.mjs';
import {offsets} from './calibration.mjs';
import {questions,traits,poles} from './questions.mjs';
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
// 两段都是单位向量，最大加权内积等价于最小加权平方距离。
export function nearest(z,scope,answers){
  if(!Object.hasOwn(pools,scope))throw new Error('请选择匹配范围');
  const v=vector(z,0);
  let best=-Infinity,chosen,ties;
  for(const c of pools[scope]){
    const p=c.profile;
    let body=0,extra=0;
    for(let j=0;j<6;j++)body+=v[j]*p[j];
    for(let j=6;j<10;j++)extra+=v[j]*p[j];
    const value=.7*body+.3*extra+offsets[scope][c.index];
    if(value>best){best=value;chosen=c.person;ties=null}
    else if(value===best){ties??=[chosen];ties.push(c.person)}
  }
  if(!ties)return chosen;
  const fingerprint=answers.reduce((n,k)=>(Math.imul(n,31)+k+1)>>>0,17);
  return ties.sort((a,b)=>Number(a.id)-Number(b.id))[fingerprint%ties.length];
}
function display(z){
  const vals=z.slice(0,6),lo=Math.min(...vals),span=Math.max(...vals)-lo;
  return vals.map((v,i)=>({name:traits[i],value:span?Math.round(35+60*(v-lo)/span):65}));
}
export function match(answers,scope='all'){
  const z=score(answers),person=nearest(z,scope,answers);
  const dimensions=display(z);
  const strongest=dimensions.findIndex(d=>d.value===Math.max(...dimensions.map(v=>v.value)));
  const examples=answers.map((k,i)=>questions[i].options[k]).filter(o=>o.main===strongest);
  const example=examples[0]||answers.map((k,i)=>questions[i].options[k]).find(o=>o.signal[strongest]>0);
  return {person,dimensions,scope,reason:(example?'你选过「'+example.text+'」，这个选择体现了你'+poles[example.pole]+'的一面。':'')+'综合 24 道题，你的「'+traits[strongest]+'」倾向最突出，整体画像最接近'+person.name+'。'};
}
export function report({person:p,dimensions,scope,reason},attemptId){
  const partner=byName.get(p.partner),rival=byName.get(p.rival);
  const diff=p.profile.slice(0,6).map((x,i)=>x-rival.profile[i]);
  const gap=diff.map(Math.abs).indexOf(Math.max(...diff.map(Math.abs)));
  const styles=['先去试一回','先把来龙去脉弄明白','把人和分工安排好','沿着原路再坚持一阵','守住先前的约定','及时换个办法'];
  const top=person=>person.profile.slice(0,6).indexOf(Math.max(...person.profile.slice(0,6)));
  const otherTop=person=>person.profile.slice(0,6).map((v,i)=>({v,i})).filter(x=>x.i!==top(p)).sort((a,b)=>b.v-a.v)[0].i;
  const section=(title,body,items=[])=>({title,body,items});
  return {schemaVersion:1,attemptId,productId,productTitle:title,createdAt:new Date().toISOString(),
    result:{name:p.name,subtitle:p.title+' · '+p.type,quote:p.quote,image:p.image},
    tags:p.tags,dimensions,overview:[{label:'匹配范围',title:({all:'全部人物',m:'男性人物',f:'女性人物'})[scope],body:reason}],
    sections:[biography(p.name),section('你的优势',p.strength),section('容易踩的坑',p.risk),
      section('最佳搭档 · '+partner.name,'你擅长'+styles[top(p)]+'，'+partner.name+'则能帮你'+styles[otherTop(partner)]+'。遇到难题时，可以试着这样分工。'),
      section('宿命对手 · '+rival.name,'你们在「'+traits[gap]+'」上的取舍不同。'+(diff[gap]>0?'你':'对方')+'更想'+styles[gap]+'，'+(diff[gap]>0?'对方':'你')+'更想'+styles[diff[gap]>0?otherTop(rival):(gap===top(p)?otherTop(p):top(p))]+'。先谈妥优先顺序再行动。'),
      section('可以试试这三件事','',p.advice),section('给你的提醒',p.reminder)],
    disclaimer:'取材于三国历史与文学演绎，人物关系为性格类比。仅供娱乐与自我探索。'};
}
