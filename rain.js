// Scenery: rain on a window. Resting water sits on one canvas and is painted as it lands; only the
// sliding drops and their trails are redrawn each frame. Nothing exists while it is off.
(()=>{
// counts are for a 1366×768 screen: fine mist, medium drops, large resting drops, sliding drops
const LOOK={
  subtle:{mist:420,mid:60,large:7,moving:9,speed:[10,45],trail:26,surge:.06,arrive:5,shine:.8,fps:24},
  cinematic:{mist:1100,mid:165,large:24,moving:30,speed:[28,130],trail:55,surge:.22,arrive:16,shine:1,fps:30}};
let level="off",look,stillC,moveC,sg,mg,w,h,dpr,area,beads=[],grid=new Map(),drops=[],timer=0,last=0,owed=0,watch,url="",view=null;
const rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0];
const canvas=(cw,ch=cw)=>Object.assign(document.createElement("canvas"),{width:cw,height:ch});

// Ten irregular outlines, each with its shading painted once: shadow, dark top, bright lower lip, glints
const shapes=Array.from({length:10},()=>{
  const a=rnd(.03,.1),b=rnd(.02,.07),p=rnd(0,7),q=rnd(0,7),sag=rnd(.04,.13),pts=[];
  for(let i=0;i<14;i++){const t=i/14*Math.PI*2,r=1+a*Math.cos(2*t+p)+b*Math.cos(3*t+q);pts.push([Math.cos(t)*r*.93,Math.sin(t)*r*.93+sag*Math.max(0,Math.sin(t))])}
  const path=new Path2D(),mid=(i,j)=>[(pts[i][0]+pts[j][0])/2,(pts[i][1]+pts[j][1])/2];
  path.moveTo(...mid(13,0));for(let i=0;i<14;i++)path.quadraticCurveTo(...pts[i],...mid(i,(i+1)%14));
  const skin=canvas(128),g=skin.getContext("2d");g.translate(64,64);g.scale(48,48);
  g.save();g.shadowColor="#000a";g.shadowBlur=9;g.shadowOffsetY=7;g.fill(path);g.restore();
  g.globalCompositeOperation="destination-out";g.fill(path);g.globalCompositeOperation="source-over"; // keep only the shadow
  g.save();g.clip(path);
  let f=g.createLinearGradient(0,-1,0,1.1);f.addColorStop(0,"#0009");f.addColorStop(.45,"#0000");f.addColorStop(.75,"#fff1");f.addColorStop(1,"#fff9");g.fillStyle=f;g.fillRect(-2,-2,4,4);
  f=g.createRadialGradient(0,.2,.45,0,.05,1.12);f.addColorStop(0,"#0000");f.addColorStop(.7,"#0002");f.addColorStop(1,"#000b");g.fillStyle=f;g.fillRect(-2,-2,4,4);
  g.shadowColor="#fff";g.shadowBlur=5;g.strokeStyle="#ffffffb0";g.lineWidth=.08;g.beginPath();g.ellipse(0,.08,.7,.74,0,.55,2.55);g.stroke();
  g.restore();
  g.strokeStyle="#0006";g.lineWidth=.05;g.stroke(path);
  g.fillStyle="#fff";g.shadowColor="#fff";g.shadowBlur=4;
  g.beginPath();g.ellipse(-.38+rnd(-.08,.08),-.42,rnd(.14,.23),rnd(.08,.13),-.7,0,7);g.fill();
  g.beginPath();g.arc(-.05+rnd(-.1,.1),-.62,.05,0,7);g.fill();
  return{path,skin};
});

// one drop: the wallpaper seen through it (shrunk and upside down, like a lens), then its surface
function paint(g,d,tall=1){
  const rx=d.r*d.sx,ry=d.r*tall/d.sx,s=shapes[d.s];
  if(view&&d.r>=3.2){
    const z=2.1;g.save();g.translate(d.x,d.y);g.scale(rx,ry);g.clip(s.path);g.rotate(Math.PI);
    g.drawImage(view,d.x-rx*z,d.y-ry*z,rx*2*z,ry*2*z,-1.2,-1.2,2.4,2.4);
    g.fillStyle="#cfe4ff1c";g.fillRect(-1.2,-1.2,2.4,2.4);g.restore();
  }
  const k=64/48;g.globalAlpha=look.shine;g.drawImage(s.skin,d.x-rx*k,d.y-ry*k,rx*2*k,ry*2*k);g.globalAlpha=1;
}

// resting drops are kept in 40px squares so a sliding drop only checks its neighbours
const cell=(x,y)=>(x/40|0)+","+(y/40|0);
function land(x,y,r){
  const b={x,y,r,s:Math.random()*10|0,sx:rnd(.88,1.14)},k=cell(x,y);
  grid.get(k)?.push(b)||grid.set(k,[b]);beads.push(b);paint(sg,b,rnd(.95,1.2));
}
const size=()=>{const n=Math.random()*(look.mist+look.mid+look.large);return n<look.mist?rnd(1,2.8):n<look.mist+look.mid?rnd(3.2,7.5):rnd(8.5,15)};
// a sliding drop wipes the glass it crosses and collects the water it touches
function sweep(d){
  const r=d.r*.85;
  sg.save();sg.globalCompositeOperation="destination-out";sg.beginPath();sg.ellipse(d.x,d.y,r*d.sx,r*1.2,0,0,7);sg.fill();sg.restore();
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){
    const list=grid.get(cell(d.x+i*40,d.y+j*40));if(!list)continue;
    for(let n=list.length-1;n>=0;n--){
      const b=list[n];if(Math.hypot(b.x-d.x,b.y-d.y)>d.r+b.r*.6)continue;
      d.r=Math.min(18,Math.cbrt(d.r**3+b.r**3*.6));list.splice(n,1);b.gone=true;
      sg.save();sg.globalCompositeOperation="destination-out";sg.beginPath();sg.arc(b.x,b.y,b.r*1.35,0,7);sg.fill();sg.restore();
    }
  }
}
function mover(anywhere){
  const r=Math.random()<.1?rnd(10,13):rnd(4.5,8.5);
  return{x:rnd(0,w),y:anywhere?rnd(0,h*.85):rnd(-40,h*.45),r,s:Math.random()*10|0,sx:rnd(.9,1.08),
    v:0,goal:rnd(...look.speed),lean:rnd(-.16,.16),wait:rnd(0,anywhere?1.5:3),tail:[],surge:0};
}
function move(d,dt){
  if(d.wait>0){d.wait-=dt;d.v=0;if(d.tail.length>1&&Math.random()<dt*7)d.tail.shift();return} // clinging
  if(d.surge>0)d.surge-=dt;else if(d.r>8&&Math.random()<dt*look.surge*d.r/8)d.surge=rnd(.4,1.1); // heavy drops run
  const goal=d.goal*(.5+d.r/11)*(d.surge>0?3.2:1);
  d.v+=(goal-d.v)*Math.min(1,dt*3);
  d.y+=d.v*dt;d.x+=(d.lean*d.v+rnd(-14,14))*dt;
  if(Math.random()<dt*.9)d.lean=Math.max(-.3,Math.min(.3,d.lean+rnd(-.2,.2)));
  if(Math.random()<dt*(d.surge>0?.1:.55)){d.wait=rnd(.15,1.8);d.goal=rnd(...look.speed)}
  const end=d.tail.at(-1);
  if(!end||d.y-end[1]>4){
    d.tail.push([d.x+rnd(-.8,.8),d.y-d.r*.6]);if(d.tail.length>look.trail)d.tail.shift();
    if(Math.random()<.09&&d.r>5){land(d.x+rnd(-2,2),d.y-d.r*1.7,rnd(1,d.r*.28));d.r=Math.max(4,d.r-.12)} // leaves water behind
  }
  sweep(d);
}
// a wet streak: faint dark edges with a thin lighter centre, fading out towards its start
function trail(d){
  const t=d.tail,n=t.length;if(n<3)return;
  for(const [width,colour] of [[d.r*.8,"0,10,25"],[d.r*.42,"215,232,255"]])for(let part=0;part<4;part++){
    const a=Math.floor(part*n/4),b=Math.min(n-1,Math.floor((part+1)*n/4));
    mg.strokeStyle=`rgba(${colour},${(part+1)*.055*look.shine})`;mg.lineWidth=Math.max(1,width*(.55+part*.15));
    mg.beginPath();mg.moveTo(...t[a]);for(let i=a+1;i<=b;i++)mg.lineTo(...t[i]);if(part===3)mg.lineTo(d.x,d.y);mg.stroke();
  }
}
function frame(dt){
  mg.clearRect(0,0,w,h);
  for(let i=0;i<drops.length;i++){
    let d=drops[i];if(dt)move(d,dt);
    if(d.y-d.r>h)d=drops[i]=mover();
    trail(d);paint(mg,d,1.08+Math.min(.45,d.v/280));
  }
  // sliding drops that meet become one bigger drop
  for(let i=0;i<drops.length;i++)for(let j=i+1;j<drops.length;j++){
    const a=drops[i],b=drops[j];
    if(Math.hypot(a.x-b.x,a.y-b.y)<(a.r+b.r)*.8){a.r=Math.min(18,Math.cbrt(a.r**3+b.r**3));a.surge=.6;a.wait=0;drops[j]=mover()}
  }
  // new rain keeps landing, up to the mode's density
  owed+=dt*look.arrive;
  if(owed>=1){
    if(beads.length>400&&beads.some(b=>b.gone)){beads=beads.filter(b=>!b.gone)}
    const max=(look.mist+look.mid+look.large)*area;
    for(;owed>=1;owed--)if(beads.length<max)land(rnd(0,w),rnd(0,h),size());
  }
}
function build(){
  dpr=Math.min(1.5,devicePixelRatio||1);w=innerWidth;h=innerHeight;area=Math.min(1.6,w*h/1049088);
  for(const c of [stillC,moveC]){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}
  sg=stillC.getContext("2d");mg=moveC.getContext("2d");
  for(const g of [sg,mg]){g.setTransform(dpr,0,0,dpr,0,0);g.lineCap=g.lineJoin="round"}
  beads=[];grid=new Map();owed=0;
  for(const [count,lo,hi] of [[look.mist,1,2.8],[look.mid,3.2,7.5],[look.large,8.5,15]])
    for(let i=Math.round(count*area);i--;)land(rnd(0,w),rnd(0,h),rnd(lo,hi));
  drops=Array.from({length:Math.max(4,Math.round(look.moving*area))},()=>mover(true));
  frame(0);
}
// the wallpaper, sized exactly as it appears on screen, for the drops to bend
function lens(){
  const src=(document.getElementById("wpimg").style.backgroundImage.match(/^url\("(.*)"\)$/)||[])[1]||"";
  if(src===url&&view?.width===innerWidth&&view?.height===innerHeight)return;
  const changed=src!==url;url=src;if(changed)view=null;
  if(!src)return;
  const img=new Image();
  img.onload=()=>{
    if(src!==url||level==="off")return;
    view=canvas(innerWidth,innerHeight);
    const k=Math.max(view.width/img.width,view.height/img.height),iw=img.width*k,ih=img.height*k;
    view.getContext("2d").drawImage(img,(view.width-iw)/2,(view.height-ih)/2,iw,ih);
    build();
  };
  img.src=src;
}
// a timer at the drawing rate, so nothing wakes up 60 times a second to draw 30
function tick(){const now=performance.now();frame(Math.min(.1,(now-last)/1000));last=now}
// hidden tab ("paused") or 45s without input ("idle") stop the loop completely
function run(){
  const wp=document.getElementById("wp"),go=level!=="off"&&!wp.classList.contains("paused")&&!wp.classList.contains("idle")&&!document.hidden;
  if(go&&!timer){last=performance.now();timer=setInterval(tick,1000/look.fps)}
  if(!go&&timer){clearInterval(timer);timer=0}
}
let wait;const resized=()=>{clearTimeout(wait);wait=setTimeout(()=>{if(level!=="off"){build();lens()}},250)};
window.rain=next=>{
  if(next===level){if(level!=="off")lens();return level==="off"?undefined:run()}
  level=next;clearInterval(timer);timer=0;
  if(level==="off"){stillC?.remove();moveC?.remove();stillC=moveC=sg=mg=view=null;url="";beads=[];drops=[];grid=new Map();watch?.disconnect();removeEventListener("resize",resized);return}
  const wp=document.getElementById("wp");look=LOOK[level];
  if(!stillC){
    stillC=canvas(1);moveC=canvas(1);stillC.id="rainstill";moveC.id="rain";wp.append(stillC,moveC);
    watch=new MutationObserver(run);watch.observe(wp,{attributeFilter:["class"]});
    addEventListener("resize",resized,{passive:true});
  }
  build();lens();run();
};
document.addEventListener("visibilitychange",()=>level!=="off"&&run());
})();
