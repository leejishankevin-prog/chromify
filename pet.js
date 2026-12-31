// A little pixel robot that lives on the screen. It only redraws when something changes,
// except while visualising (10 frames a second). Spotify gives no audio data, so the bars are decorative.
(()=>{
const wrap=document.body.appendChild(Object.assign(document.createElement("div"),{id:"petw"}));
wrap.innerHTML='<div id="pet"><canvas id="petface" width="32" height="32" tabindex="0" role="button" aria-label="Poke the pet"></canvas><div id="petkeys"><button type="button" id="petroam"></button><button type="button" id="petviz"></button><button type="button" id="petmatch"></button></div></div>';
const pet=$("pet"),cv=$("petface"),g=cv.getContext("2d");
let prefs={roam:false,viz:true,match:false},mood="idle",lx=0,ly=0,moodT,vizT,roamT,lastPoke=Date.now();
const away=()=>document.hidden||wrap.classList.contains("w-off");
const music=()=>prefs.viz&&$("play").classList.contains("playing");
const dot=(x,y,w=1,h=1,c="#fff")=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
// the body rarely changes, so it is painted once and copied for each frame
const body=Object.assign(document.createElement("canvas"),{width:32,height:32});
const RED={ring:"#8c1118",edge:"#3d0508",blush:"#b8202e",bright:"#ff3b4e",rod:"#ff2d3f",core:"#a5121e"};
let ink=RED,skinFor="";
function paintBody(pixels){ // pixels: a 32x32 copy of the wallpaper, or nothing for the plain black body
  const b=body.getContext("2d"),px=(x,y,w,c)=>{b.fillStyle=c;b.fillRect(x,y,w,1)};
  b.clearRect(0,0,32,32);
  // dim wallpapers are brightened so their pattern shows; all are toned down behind the white face
  const gain=pixels?Math.min(2.5,Math.max(1,200/Math.max(1,...pixels.filter((_,i)=>i%4<3)))):1;
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
    const d=Math.hypot(x-15.5,y-15.5),i=(y*32+x)*4;if(d>=16)continue;
    px(x,y,1,d>14.8?ink.edge:d>13?ink.ring:pixels?`rgb(${[0,1,2].map(k=>Math.round(Math.min(255,pixels[i+k]*gain)*.7))})`:"#08080a");
  }
  px(9,5,4,"#fff");px(7,6,3,"#fff");px(6,7,2,"#fff");px(6,8,1,"#fff");px(6,10,1,"#ffffffaa"); // shine
}
function wear(pixels){
  ink=RED;
  if(pixels){ // main colour: the most common strong hue; grey wallpapers give a grey pet
    const groups=Array.from({length:12},()=>[0,0,0,0]),mean=[0,0,0];
    for(let i=0;i<pixels.length;i+=4){
      const [r,gr,bl]=pixels.slice(i,i+3),max=Math.max(r,gr,bl),c=max-Math.min(r,gr,bl);
      mean[0]+=r/1024;mean[1]+=gr/1024;mean[2]+=bl/1024;
      if(c<40||max<50)continue;
      const hue=((max===r?(gr-bl)/c:max===gr?2+(bl-r)/c:4+(r-gr)/c)+6)%6,x=groups[Math.floor(hue*2)];
      x[0]+=r*c;x[1]+=gr*c;x[2]+=bl*c;x[3]+=c;
    }
    const best=groups.reduce((a,b)=>b[3]>a[3]?b:a);
    let main=mean;
    if(best[3]>1500){main=best.slice(0,3).map(v=>v/best[3]);const top=Math.max(...main);main=main.map(v=>v*230/top)} // keep the hue, make it vivid
    while(.21*main[0]+.72*main[1]+.07*main[2]<100)main=main.map(v=>v+(255-v)*.12);
    const shade=k=>`rgb(${main.map(v=>Math.round(k>0?v+(255-v)*k:v*(1+k)))})`;
    ink={ring:shade(0),edge:shade(-.65),blush:shade(0),bright:shade(.3),rod:shade(.55),core:shade(.2)};
  }
  cv.style.setProperty("--glow",ink.rod);paintBody(pixels);draw();
}
// "Match wallpaper": read the current wallpaper once each time it changes
function match(){
  const url=prefs.match?($("wpimg").style.backgroundImage.match(/^url\("(.*)"\)$/)||[])[1]||"":"";
  if(url===skinFor)return;skinFor=url;
  if(!url)return wear();
  const img=new Image();
  img.onload=()=>{
    if(url!==skinFor)return;
    const c=Object.assign(document.createElement("canvas"),{width:32,height:32}).getContext("2d",{willReadFrequently:true});
    const side=Math.min(img.width,img.height);
    c.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,32,32);
    wear(c.getImageData(0,0,32,32).data);
  };
  img.src=url;
}
paintBody();
const shell=()=>{g.clearRect(0,0,32,32);g.drawImage(body,0,0)};
function face(){
  shell();
  const happy=mood==="happy",y=13+ly-(happy?1:0);
  for(const x of [8,19]){
    const X=x+lx;
    if(mood==="blink"||mood==="sleep")dot(X,y+3,5,1);
    else if(mood==="wow"){dot(X+1,y,3,1);dot(X+1,y+5,3,1);dot(X,y+1,1,4);dot(X+4,y+1,1,4)}
    else{dot(X+1,y,3,1);dot(X,y+1,5,1);dot(X,y+2,2,3);dot(X+3,y+2,2,3)} // upside-down U
  }
  const blush=happy?ink.bright:ink.blush;
  dot(happy?5:6,20,happy?5:4,2,blush);dot(22,20,happy?5:4,2,blush);
  dot(14+lx,22+ly,4,1,"#d8d8d8"); // mouth
  if(mood==="sleep")for(const [X,Y] of [[20,6],[21,6],[22,6],[21,7],[20,8],[21,8],[22,8]])dot(X,Y);
}
// visualiser: rods shoot out from the middle and stay inside the ring; no face
let t=0;
// which pixels belong to which of the 12 rods: worked out once, not every frame
const cells=[],STEP=Math.PI/6;
for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const dx=x-15.5,dy=y-15.5,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx),n=Math.round(a/STEP);
  if(r<=12.5&&Math.abs(Math.sin(a-n*STEP))*r<=.9)cells.push([x,y,(n+12)%12,r]);
}
function rods(){
  if(away())return;
  shell();t++;
  const len=Array.from({length:12},(_,i)=>7+Math.abs(Math.sin(t*.5+i*1.9)+Math.sin(t*.27+i*.8))*2.75); // 7 to 12.5
  for(const [x,y,i,r] of cells)if(r<=len[i])dot(x,y,1,1,r>len[i]-1.5?"#fff":r>6?ink.rod:ink.core);
}
const draw=()=>{if(!vizT)face()};
function visual(){ // start or stop the visualiser to match Spotify and the switch
  if(music()&&!vizT){vizT=setInterval(rods,100);rods()}
  else if(!music()&&vizT){clearInterval(vizT);vizT=0;face()}
}
function feel(m,ms=1200){mood=m;draw();clearTimeout(moodT);moodT=setTimeout(()=>{mood="idle";draw()},ms)}
// roaming is one CSS transition every few seconds, not a running loop
const moving=(secs,rect)=>document.dispatchEvent(new CustomEvent("petmove",{detail:{secs,rect}}));
function halt(){clearTimeout(roamT);const now=getComputedStyle(pet).transform;pet.style.transitionDuration="0s";pet.style.transform=now;moving(.25)}
function home(){clearTimeout(roamT);pet.style.transitionDuration=".6s";pet.style.transform="";const r=wrap.getBoundingClientRect();moving(.6,new DOMRect(r.x,r.y,r.width,r.height))}
function wander(){
  clearTimeout(roamT);
  if(!prefs.roam)return home();
  if(!away()&&!wrap.dataset.hold&&!pet.matches(":hover,:focus-within")&&!document.body.classList.contains("editing")){
    const r=wrap.getBoundingClientRect(),s=r.width/96||1;
    const x=10+Math.random()*Math.max(0,innerWidth-r.width-20),y=60+Math.random()*Math.max(0,innerHeight-r.height-160);
    const now=pet.getBoundingClientRect(),secs=Math.max(1,Math.hypot(x-now.left,y-now.top)/90);
    pet.style.transitionDuration=secs+"s";pet.style.transform=`translate(${(x-r.left)/s}px,${(y-r.top)/s}px)`;moving(secs,new DOMRect(x,y,r.width,r.height));
    lx=Math.sign(Math.round((x-now.left)/100));ly=0;draw();
    roamT=setTimeout(wander,secs*1000+2000);
  }else roamT=setTimeout(wander,2000);
}
function label(){
  $("petroam").textContent=prefs.roam?"Stay put":"Roam";
  $("petviz").textContent="Visualiser: "+(prefs.viz?"on":"off");$("petviz").ariaPressed=prefs.viz;
  $("petmatch").textContent="Match wallpaper: "+(prefs.match?"on":"off");$("petmatch").ariaPressed=prefs.match;
}
const set=p=>{const was=prefs.roam;prefs={...prefs,...p};label();visual();match();if(was!==prefs.roam)wander()};
$("petroam").onclick=e=>{set({roam:!prefs.roam});store.set({pet:prefs});e.target.blur()};
$("petviz").onclick=e=>{set({viz:!prefs.viz});store.set({pet:prefs});e.target.blur()};
$("petmatch").onclick=e=>{set({match:!prefs.match});store.set({pet:prefs});e.target.blur()};
const poke=()=>{lastPoke=Date.now();document.dispatchEvent(new Event("petpoke"));feel(Math.random()<.75?"happy":"wow");pet.classList.remove("hop");void pet.offsetWidth;pet.classList.add("hop")};
cv.onclick=poke;cv.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();poke()}};
pet.onpointerenter=()=>{if(prefs.roam)halt();lastPoke=Date.now();feel("happy",800)};
pet.onpointerleave=()=>{if(prefs.roam){clearTimeout(roamT);roamT=setTimeout(wander,1200)}};
wrap.addEventListener("pointerdown",e=>{if(prefs.roam)e.stopPropagation();else if(e.target===cv)feel("wow",700)}); // drag it only when it stays put
let looked=0;
addEventListener("pointermove",e=>{ // eyes follow the pointer
  if(e.timeStamp-looked<150||away()||vizT)return;looked=e.timeStamp;
  const r=cv.getBoundingClientRect(),to=(v,c)=>Math.abs(v-c)<80?0:Math.sign(v-c);
  const x=to(e.clientX,r.left+r.width/2),y=to(e.clientY,r.top+r.height/2);
  if(x!==lx||y!==ly){lx=x;ly=y;draw()}
},{passive:true});
setInterval(()=>{ // blink, or doze off after two quiet minutes
  if(away()||vizT||mood!=="idle")return;
  if(Date.now()-lastPoke>120000){mood="sleep";draw()}else feel("blink",160);
},4000);
// hooks for the AI chat (ai.js): reuses the existing expressions
window.petAI={
  chatting(on){if(!on)this.react("idle")},
  // the pet pauses while you type or read, so the chat doesn't slide away from you
  hold(on){
    if(on===!!wrap.dataset.hold)return;
    if(on){wrap.dataset.hold="1";if(prefs.roam)halt()}else{delete wrap.dataset.hold;if(prefs.roam){clearTimeout(roamT);roamT=setTimeout(wander,1200)}}
  },
  react(state){
    clearTimeout(moodT);lastPoke=Date.now();
    pet.classList.toggle("ai-thinking",state==="thinking");pet.classList.toggle("ai-talking",state==="talking");
    if(state==="happy")return feel("happy",1400);
    mood="idle";
    if(state==="listening"){lx=1;ly=0;const c=$("aichat").getBoundingClientRect();if(c.left<cv.getBoundingClientRect().left)lx=-1} // look at the chat
    draw();
  }
};
new MutationObserver(visual).observe($("play"),{attributeFilter:["class"]});
new MutationObserver(match).observe($("wpimg"),{attributeFilter:["style"]});
face();label();visual();
store.get("pet").then(s=>s.pet&&set(s.pet));
chrome.storage.onChanged?.addListener(c=>{if(c.pet)set(c.pet.newValue||{})});
})();
