// Wallpaper animation. Each image is analysed once; results are cached by fingerprint.
(()=>{
const store=chrome.storage.local,$=id=>document.getElementById(id);
const wp=document.createElement("div");wp.id="wp";wp.innerHTML='<div id="wpimg"></div><div id="wplight"></div>';document.body.prepend(wp);
const NAMES={flowers:"Flowers",scenery:"Scenery",lines:"Line Art"},LEVELS=["off","subtle","cinematic"];
let current="",master=true,cache={},key="",latest=0;

async function analyse(src){
  const img=new Image();img.src=src;await img.decode();
  const n=128,c=document.createElement("canvas");c.width=c.height=n;
  const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(img,0,0,n,n);
  const d=x.getImageData(0,0,n,n).data,bins={},sum=[0,0,0];let edges=0;
  const diff=(i,j)=>Math.abs(d[i]-d[j])+Math.abs(d[i+1]-d[j+1])+Math.abs(d[i+2]-d[j+2]);
  for(let i=0;i<d.length;i+=4){
    const b=(d[i]>>6)*16+(d[i+1]>>6)*4+(d[i+2]>>6);bins[b]=(bins[b]||0)+1;
    for(let k=0;k<3;k++)sum[k]+=d[i+k];
    if((i/4)%n&&diff(i,i-4)>60)edges++;
  }
  const px=n*n,top=Object.values(bins).sort((a,b)=>b-a),two=(top[0]+(top[1]||0))/px,e=edges/px;
  // smooth = scenery; mostly one or two flat colours with crisp marks = line art; other detail = flowers/photo
  const type=e<.01?"scenery":two>.75&&e<.3?"lines":"flowers";
  return {type,color:`rgb(${sum.map(v=>Math.round(v/px))})`};
}
function apply(){
  const info=cache[key];if(!info)return;
  const level=info.level||"subtle",live=master&&level!=="off";
  const rainy=info.type==="scenery"; // the picture stays still; only the rain moves
  wp.className=`${info.type} ${level}${live&&!rainy?" live":""}${document.hidden?" paused":""}`;
  window.rain(live&&rainy&&!matchMedia("(prefers-reduced-motion:reduce)").matches?level:"off");
  document.body.style.backgroundColor=info.color;
  try{localStorage.setItem("wallColor",info.color)}catch{} // for boot.js on the next new tab
  $("amaster").textContent="Wallpaper animation: "+(master?"On":"Off");$("amaster").ariaChecked=master;
  $("alevel").textContent="Motion: "+level[0].toUpperCase()+level.slice(1);$("alevel").disabled=!master;
  const effects=cinematic(live&&level==="cinematic"&&info.type==="lines"&&!matchMedia("(prefers-reduced-motion:reduce)").matches,info.type,current);
  $("atype").textContent="Style: "+NAMES[info.type];
  return effects;
}
const save=()=>{store.set({wallInfo:cache,animOn:master});return apply()};
const ready=store.get(["wallInfo","animOn"]).then(s=>{cache=s.wallInfo||{};master=s.animOn!==false;
  for(const i of Object.values(cache))if(i.type==="gradients")i.type="scenery"});

window.animateWall=async src=>{
  const turn=++latest;await ready.catch(()=>{});
  try{const img=new Image();img.src=src;await img.decode()}
  catch{ // damaged picture: show the default, but leave the saved one alone
    const fallback=chrome.runtime.getURL("wallpaper.jpg");
    if(turn===latest&&src!==fallback)return animateWall(fallback);
  }
  if(turn!==latest)return;
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(src));
  const id=[...new Uint8Array(bytes)].slice(0,8).map(b=>b.toString(16).padStart(2,"0")).join("");
  let info=cache[id];
  if(!info){try{info=await analyse(src)}catch{info={type:"scenery",color:"#000"}}}
  if(turn!==latest)return;
  if(!cache[id]&&src.endsWith("wallpaper.jpg"))Object.assign(info,{type:"lines",level:"off"}); // the built-in picture starts still
  cache[id]=info;key=id;current=src;
  $("wpimg").style.backgroundImage=`url("${src}")`;document.body.style.backgroundImage="none";
  try{await save()}catch{} // includes building the cinematic layers
  if(turn===latest)Promise.allSettled(window.bootWait).then(()=>requestAnimationFrame(()=>document.documentElement.classList.remove("booting")));
};
$("amaster").onclick=()=>{master=!master;save()};
$("alevel").onclick=()=>{const i=cache[key];i.level=LEVELS[(LEVELS.indexOf(i.level||"subtle")+1)%3];save()};
$("atype").onclick=()=>{const i=cache[key],t=Object.keys(NAMES);i.type=t[(t.indexOf(i.type)+1)%3];save()};
addEventListener("fxresize",apply);
document.addEventListener("visibilitychange",()=>wp.classList.toggle("paused",document.hidden));
})();
