import {productId,questions,match,report,people} from './model.mjs';
import {makePoster,drawRadar} from './poster.mjs';
import {isBackdoorCode,findAnswerSet} from '../../assets/js/test-backdoor-core.mjs';

const $=id=>document.getElementById(id);
const element=(tag,text)=>{
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
};
let scope='all',answers=[],index=0,current,person;
const member=YunduMember.getMember().catch(()=>null);
member.then(m=>{
  if(!location.search.includes('history='))document.querySelector('[data-history-link]').href=YunduHistory.historyHref(m);
  if(!m?.active)return;
  $('access-code').hidden=true;
  $('gate-label').textContent='云渡超级会员已解锁';
  $('start-btn').textContent='会员直接出征 →';
  $('hint').textContent=m.planLabel+' · '+YunduMember.formatExpiry(m);
  const toggle=element('button','输入测试码');
  toggle.id='member-code';
  toggle.type='button';
  toggle.onclick=()=>{
    $('access-code').hidden=false;
    $('access-code').focus();
    toggle.remove();
  };
  $('hint').append(' ',toggle);
});
function show(id){
  document.querySelectorAll('.screen').forEach(s=>s.hidden=s.id!==id);
  window.scrollTo(0,0);
}
$('gate').onsubmit=async e=>{
  e.preventDefault();
  $('error').textContent='';
  $('start-btn').disabled=true;
  try{
    const code=$('access-code').value.trim();
    if(isBackdoorCode(code.normalize('NFKC').replace(/[‐‑–—−]/g,'-'))){
      $('access-code').value='';
      $('access-code').blur();
      openPicker();
      return;
    }
    if(!(await member)?.active){
      if(!code){$('error').textContent='请输入商品发货信息里的测试码';return}
      const response=await fetch('/api/verify-code',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({productId,code})});
      const data=await response.json();
      if(!response.ok||!data.success){$('error').textContent=data.message||'测试码无效或已停用';return}
      $('access-code').value='';
    }
    reset();
  }catch{$('error').textContent='暂时无法验证，请检查网络后重试'}
  finally{$('start-btn').disabled=false}
};
function reset(){
  answers=[];index=0;current=null;person=null;
  $('preview').removeAttribute('src');
  $('download').removeAttribute('href');
  show('scope');
}
for(const button of $('ranges').children)button.onclick=()=>{
  scope=button.dataset.scope;
  answers=[];index=0;show('quiz');ask();
};
function ask(){
  const q=questions[index];
  $('chapter').textContent=q.chapter+' · '+q.scene;
  $('counter').textContent=String(index+1).padStart(2,'0')+' / 24';
  document.querySelector('progress').value=index+1;
  $('question').textContent=q.title;
  $('prev').textContent=index?'← 上一题':'← 重选匹配范围';
  $('options').replaceChildren(...q.options.map((o,k)=>{
    const button=element('button','');
    button.append(element('b','ABCD'[k]),element('span',o.text));
    if(answers[index]===k)button.className='selected';
    button.onclick=()=>{
      answers[index]=k;
      if(++index===questions.length)finish();
      else ask();
    };
    return button;
  }));
  window.scrollTo(0,0);
}
$('prev').onclick=()=>{if(index){index--;ask()}else reset()};
function finish(){
  const snap=report(match(answers,scope),crypto.randomUUID());
  render(snap);
  show('result');
  YunduHistory.saveResult(snap).catch(()=>{$('notice').textContent='历史记录保存失败，请先保存长图。'});
}
function render(snap){
  person=people.find(p=>p.name===snap.result.name);
  if(!person||snap.dimensions.length!==6||!snap.overview[0])throw Error('记录不完整');
  current=snap;
  const camp={蜀汉:'#214b3b',曹魏:'#253e61',东吴:'#812d24',群雄:'#513865'}[person.faction];
  $('result').style.setProperty('--camp',camp);
  $('number').textContent=person.faction+'　／　'+person.id;
  $('portrait').onerror=()=>{$('portrait').hidden=true};
  $('portrait').hidden=false;
  $('portrait').src=person.image;
  $('portrait').alt=person.name+'人物画';
  $('name').textContent=person.name;
  $('subtitle').replaceChildren(...snap.result.subtitle.split(' · ').map(t=>element('span',t)));
  $('tags').replaceChildren(...snap.tags.map(tag=>element('span',tag)));
  $('quote').textContent=snap.result.quote;
  $('reason').textContent=snap.overview[0].body;
  const evidence=$('evidence');
  evidence.replaceChildren(...snap.overview.slice(1).map(item=>{
    const card=element('div','');
    card.append(element('b',item.label),element('p','“'+item.body.replace(/^「|」$/g,'')+'”'),element('small',item.title));
    return card;
  }));
  evidence.hidden=!snap.overview.slice(1).length;
  $('meta').textContent=snap.overview[0].title+'　·　'+new Date(snap.createdAt).toLocaleDateString('zh-CN');
  drawRadar($('radar'),snap.dimensions,camp);
  $('scores').replaceChildren(...snap.dimensions.map(d=>{
    const row=element('div',''),bar=element('progress','');
    bar.max=100;bar.value=d.value;
    row.append(d.name,bar,element('b',d.value));
    return row;
  }));
  const bio=snap.sections.find(s=>s.title==='人物介绍');
  if(!bio||bio.items.length!==4)throw Error('小传缺失');
  $('life-years').textContent=bio.body;
  $('bio-text').replaceChildren(...bio.items.map((line,i)=>{
    const entry=element('div','');
    entry.append(element('dt',['人物背景','主要经历','人物关系','参考出处'][i]),element('dd',line));
    return entry;
  }));
  const rest=snap.sections.filter(s=>s!==bio);
  const groupKey=s=>{
    if(s.title==='你的优势'||s.title==='容易踩的坑')return 'personality';
    if(s.title.startsWith('相似人物 · '))return 'similar';
    if(s.title.startsWith('最佳搭档 · ')||s.title.startsWith('取舍对照 · '))return 'relations';
    if(s.title==='可以试试这三件事'||s.title==='给你的提醒')return 'actions';
    return null;
  };
  const groupTitle={personality:'性格解读',similar:'相似人物',relations:'关系参考',actions:'行动建议'};
  const groups=[];
  for(const item of rest){
    const key=groupKey(item),last=groups.at(-1);
    if(key&&last?.key===key)last.items.push(item);
    else groups.push({key,items:[item]});
  }
  const renderBody=(card,s)=>{
    if(s.body)card.append(element('p',s.body));
    if(s.items.length){
      const list=element('ol','');
      list.append(...s.items.map(item=>element('li',item)));
      card.append(list);
    }
  };
  $('sections').replaceChildren(...groups.map(group=>{
    const section=element('article','');
    section.className='paper';
    if(group.key){
      section.append(element('h2',groupTitle[group.key]));
      group.items.forEach(s=>{
        const subTitle=group.key==='similar'?s.title.replace('相似人物 · ',''):s.title;
        section.append(element('h3',subTitle));
        renderBody(section,s);
      });
    }else{
      const s=group.items[0];
      section.append(element('h2',s.title));
      renderBody(section,s);
    }
    return section;
  }));
  $('notice').textContent='';
  $('disclaimer').textContent=snap.disclaimer;
}
$('restart-btn').onclick=reset;
$('copy').onclick=async()=>{
  const summary='我测出的是'+person.faction+' · '+person.name+'（'+person.type+'）\n'+current.tags.join(' / ')+'\n'+person.quote+'\n我的最佳搭档是'+person.partner+'。你呢？\nhttps://magicassess.top/tests/three-kingdoms-general/';
  try{await navigator.clipboard.writeText(summary);$('notice').textContent='摘要已复制'}
  catch{window.prompt('长按复制摘要',summary)}
};
$('save').onclick=async()=>{
  const snapshot=current;
  $('save').disabled=true;$('notice').textContent='正在绘制长图…';
  try{
    const src=await makePoster(snapshot,person);
    if(current!==snapshot)return;
    $('preview').src=src;$('download').href=src;
    $('download').download='三国百将录-'+person.name+'.png';
    $('notice').textContent='';
    $('poster').showModal();
  }catch{$('notice').textContent='图片加载失败，请检查网络后重新保存。'}
  finally{$('save').disabled=false}
};
$('cashback-btn').onclick=()=>$('reward').showModal();
document.querySelectorAll('dialog').forEach(d=>d.onclick=e=>{if(e.target===d)d.close()});
YunduHistoryReplay.init(productId,render,()=>show('result'));

// 仅展示示例报告，不进入正式答题或保存历史记录。
function openPicker(){
  $('choices').replaceChildren(...people.map(p=>{
    const button=element('button',p.name+' · '+p.type);
    button.onclick=()=>{
      const sample=findAnswerSet({questionCount:questions.length,target:p.id,getResultKey:a=>match(a).person.id});
      $('picker').close();
      if(!sample){$('error').textContent='暂时无法生成这个人物的报告';return}
      render(report(match(sample),crypto.randomUUID()));
      $('restart-btn').textContent='换个人物';
      $('restart-btn').onclick=()=>{
        $('restart-btn').onclick=reset;
        $('restart-btn').textContent='重新测试';
        show('home');
        openPicker();
      };
      show('result');
    };
    return button;
  }));
  $('picker').showModal();
  $('picker').scrollTop=0;
}
