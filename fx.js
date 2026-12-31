// Cinematic upgrade for Line Art. Builds layers once; CSS does all the movement.
(()=>{
let built="",turn=0;
const div=(cls,parent)=>{const d=document.createElement("div");d.className=cls;parent.append(d);return d};
const load=async src=>{const i=new Image();i.src=src;await i.decode();return i};
function waves(box,src){
  const N=16,A=7,step=Math.PI*2/16,w=innerWidth/N;
  const s=i=>A*Math.sin(i*step),frames=[];
  for(let k=0;k<=16;k++){const a=s(k),b=s(k+2);frames.push(`${k/16*100}%{transform:translateY(${(a+b)/2}px) skewY(${Math.atan((b-a)/w)}rad)}`)}
  div("",box).outerHTML=`<style>@keyframes wave{${frames.join("")}}</style>`;
  for(let i=0;i<N;i++){
    const col=div("col",box);col.style.cssText=`left:${i*100/N}vw;width:calc(${100/N}vw + 1px);animation-delay:${-i*1.5}s`;
    for(const [cls,url] of [["art",src]]){const a=div(cls,col);a.style.left=`${-i*100/N}vw`;a.style.backgroundImage=`url("${url}")`;}
  }
}
window.cinematic=async(on,type,src)=>{
  const wp=document.getElementById("wp"),id=on?type+innerWidth+src:"";
  if(id===built)return;
  built=id;const t=++turn;
  document.getElementById("fx")?.remove();delete wp.dataset.fx;
  if(!on)return;
  const box=document.createElement("div");box.id="fx";
  await load(src);
  if(t!==turn)return;
  waves(box,src);
  wp.append(box);wp.dataset.fx=type;
};
let timer;addEventListener("resize",()=>{clearTimeout(timer);timer=setTimeout(()=>window.dispatchEvent(new Event("fxresize")),300)});
})();

// Freeze the cinematic effects after 45 seconds without input; any movement resumes them
(()=>{
  let t;
  const wake=()=>{
    const wp=document.getElementById("wp");if(!wp)return;
    wp.classList.remove("idle");clearTimeout(t);
    t=setTimeout(()=>{if(wp.dataset.fx||wp.classList.contains("lines")||wp.classList.contains("scenery"))wp.classList.add("idle")},45000);
  };
  for(const e of ["pointermove","pointerdown","keydown"])addEventListener(e,wake,{passive:true});
  addEventListener("load",wake);
})();
