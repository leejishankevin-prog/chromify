// The Settings window grows out of its dock icon and is drawn back into it.
(()=>{
const box=$("drawer"),dock=$("dock");
let shown=false,anim=null,done=Promise.resolve();
$("homeset").innerHTML=document.querySelector("#apps .set svg").outerHTML;
// where the icon is right now. A closed dock hides it, so it is opened for a moment to measure.
function iconRect(){
  if(dock.classList.contains("w-off"))return $("homeset").getBoundingClientRect();
  const icon=document.querySelector("#apps .set");let r=icon.getBoundingClientRect();
  if(!r.width&&!dock.classList.contains("bar")){
    dock.style.setProperty("transition","none","important");dock.classList.add("hold");r=icon.getBoundingClientRect();
    dock.classList.remove("hold");void dock.offsetWidth;dock.style.removeProperty("transition");
  }
  return r.width?r:dock.getBoundingClientRect();
}
// from the icon to full size; closing plays exactly the same frames backwards
function frames(icon,el=box){
  const p=el.getBoundingClientRect(),ix=icon.left+icon.width/2,iy=icon.top+icon.height/2;
  const dx=ix-(p.left+p.width/2),dy=iy-(p.top+p.height/2),sx=Math.max(.02,icon.width/p.width),sy=Math.max(.02,icon.height/p.height);
  // the edge facing the icon narrows towards it, which gives the "genie" funnel
  const at=Math.max(12,Math.min(88,(ix-p.left)/p.width*100)),below=dy>=0;
  const shape=(half,side)=>{const near=[`${at+half}% ${below?120:-20}%`,`${at-half}% ${below?120:-20}%`],far=[`${-side}% ${below?-20:120}%`,`${100+side}% ${below?-20:120}%`];
    return `polygon(${far[0]},${far[1]},${near[0]},${near[1]})`};
  const full=`polygon(-20% ${below?-20:120}%,120% ${below?-20:120}%,120% ${below?120:-20}%,-20% ${below?120:-20}%)`;
  return[
    {transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`,clipPath:shape(12,0),opacity:0},
    {offset:.14,opacity:1},
    {offset:.5,transform:`translate(${dx*.34}px,${dy*.42}px) scale(.52,.66)`,clipPath:shape(34,0)},
    {transform:"none",clipPath:full,opacity:1}
  ];
}
window.genie=(el,from)=>frames(from,el); // also used by type-to-search
window.settingsApp=open=>{
  if(anim||open===shown)return done; // a second click during the animation does nothing
  shown=open;
  if(open){box.classList.add("open");box.inert=false}else box.inert=true;
  const icon=iconRect();
  if(!open&&!dock.classList.contains("bar"))dock.classList.add("hold"); // the dock opens to receive it
  document.body.classList.add("settings-moving");
  anim=box.animate(frames(icon),{duration:matchMedia("(prefers-reduced-motion:reduce)").matches?1:420,easing:"cubic-bezier(.32,.05,.2,1)",direction:open?"normal":"reverse",fill:"both"});
  return done=new Promise(resolve=>anim.onfinish=()=>{
    if(!open)box.classList.remove("open");
    anim.cancel();anim=null;
    dock.classList.remove("hold");document.body.classList.remove("settings-moving");
    if(open){box.tabIndex=-1;box.focus({preventScroll:true})}
    resolve();
  });
};
document.addEventListener("click",e=>{if(e.target.closest(".set"))settingsApp(!shown)});
$("sclose").onclick=()=>settingsApp(false);
$("seditlayout").onclick=()=>{if(!anim)settingsApp(false).then(()=>window.layout.edit())};
addEventListener("resize",()=>anim?.finish(),{passive:true});
})();
