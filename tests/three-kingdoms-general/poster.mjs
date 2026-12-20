export function drawRadar(canvas,dimensions,camp){
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,600,540);
  ctx.save();
  ctx.translate(300,270);
  const point=(i,r)=>[Math.sin(i*Math.PI/3)*r,-Math.cos(i*Math.PI/3)*r];
  const polygon=radius=>{
    ctx.beginPath();
    dimensions.forEach((d,i)=>ctx.lineTo(...point(i,radius(d))));
    ctx.closePath();
    ctx.stroke();
  };
  ctx.lineWidth=2;ctx.strokeStyle='#c5ae8c';
  for(let r=40;r<=200;r+=40)polygon(()=>r);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 30px serif';
  ctx.fillStyle=camp;
  dimensions.forEach((d,i)=>{
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(...point(i,200));ctx.stroke();
    ctx.fillText(d.name,...point(i,238));
  });
  ctx.strokeStyle=camp;ctx.lineWidth=4;ctx.fillStyle=camp+'36';
  polygon(d=>2*d.value);ctx.fill();ctx.fillStyle=camp;
  dimensions.forEach((d,i)=>{ctx.beginPath();ctx.arc(...point(i,d.value*2),7,0,Math.PI*2);ctx.fill()});
  ctx.restore();
}
function load(src){
  return new Promise((resolve,reject)=>{
    const img=new Image();
    img.onload=()=>resolve(img);img.onerror=reject;img.src=src;
  });
}
export async function makePoster(snapshot,person){
  const [portrait,qr]=await Promise.all([load(person.image),load('../../assets/product-qrs/three-kingdoms-general.png')]);
  const canvas=document.createElement('canvas');
  canvas.width=1800;canvas.height=2952;
  const ctx=canvas.getContext('2d');
  ctx.scale(2,2);
  const dark='#251d18',gold='#e8c485',red='#933528';
  function box(x,y,w,h,color,r=0){
    ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
  }
  function text(str,x,y,size,color=dark,width=800,weight=500){
    ctx.fillStyle=color;ctx.font=weight+' '+size+'px "Songti SC",serif';
    let line='';
    for(const c of str){
      if(ctx.measureText(line+c).width>width){
        ctx.fillText(line,x,y);line='';y+=size*1.45;
      }
      line+=c;
    }
    ctx.fillText(line,x,y);
  }
  box(0,0,900,1476,'#eee1c7');
  box(0,0,900,480,dark);
  ctx.drawImage(portrait,420,0,480,480);
  const gradient=ctx.createLinearGradient(420,0,590,0);
  gradient.addColorStop(0,dark);gradient.addColorStop(1,'transparent');
  box(420,0,170,480,gradient);
  text('云渡测评实验室    /    三国百将录',48,64,22,gold);
  text(person.faction+'   ·   No. '+person.id,48,136,27,gold);
  text(person.name,42,244,88,'#fff4da',410,800);
  text(snapshot.result.subtitle,48,306,28,gold,404);
  text(snapshot.tags.join('   /   '),48,390,25,'#fff4da',404);
  box(30,500,840,350,'#fff9ee',14);
  text(snapshot.result.quote,62,555,27,red,770,700);
  snapshot.dimensions.forEach((d,i)=>{
    const x=64+i%2*393,y=662+Math.floor(i/2)*70;
    text(d.name,x,y,25);box(x+75,y-15,205,10,'#dfd0b6',5);
    box(x+75,y-15,205*d.value/100,10,red,5);text(String(d.value),x+304,y,25,red);
  });
  box(30,870,840,318,'#fff9ee',14);
  text('给你的三条建议',62,922,30,red,750,700);
  snapshot.sections.find(s=>s.title==='可以试试这三件事').items.forEach((item,i)=>{
    text('0'+(i+1),62,976+i*76,23,red);
    text(item,118,976+i*76,23,dark,706);
  });
  box(30,1208,840,208,dark,14);
  ctx.drawImage(qr,56,1230,164,164);
  text('测你是哪位三国人物',255,1282,35,gold,560,700);
  text('长按识别进入测试 · 需测试码或会员',255,1331,23,'#fff4da');
  text('我的最佳搭档是'+person.partner+'，你呢？',255,1373,23,gold);
  text('三国文化趣味测试，仅供娱乐与自我探索。',43,1457,19,'#674f39');
  return canvas.toDataURL('image/png');
}
