// Type to search: the real search bar comes to the centre, then goes back to how it was.
// Only a class and a temporary transform are used; the saved layout is never touched.
(()=>{
const bar=$("sw"),input=$("q");
let active=false,closing=null,anim=null,hidden=false,origin=null,clicked=false;
const rect=e=>e.getBoundingClientRect();
const timing=back=>({duration:matchMedia("(prefers-reduced-motion:reduce)").matches?1:380,easing:"cubic-bezier(.32,.05,.2,1)",direction:back?"reverse":"normal",fill:"both"});
// a hidden bar grows out of the dock, or out of the bottom of the screen
function source(){
  const d=$("dock").classList.contains("w-off")?$("homeset"):$("dock"),r=rect(d);
  return r.width?new DOMRect(r.x+r.width/2-23,r.y+r.height/2-23,46,46):new DOMRect(innerWidth/2-23,innerHeight-60,46,46);
}
function centre(){ // a visible bar stays in the page flow (so nothing else moves) and is only shifted
  bar.style.transform="";if(hidden)return;
  const r=rect(bar);
  bar.style.transform=`translate(${(document.documentElement.clientWidth-r.width)/2-r.x}px,${innerHeight/2-50-r.y}px)`;
}
function frames(){
  if(hidden)return genie(bar,origin);
  const end=rect(bar),base=bar.style.transform.match(/-?[\d.]+/g).map(Number);
  const dx=base[0]+(origin.x+origin.width/2)-(end.x+end.width/2),dy=base[1]+(origin.y+origin.height/2)-(end.y+end.height/2);
  return[{transform:`translate(${dx}px,${dy}px) scale(${origin.width/end.width})`},{transform:bar.style.transform}];
}
function open(){
  active=true;hidden=bar.classList.contains("w-off");
  origin=hidden?source():rect(bar);
  bar.classList.add("summon",...(hidden?["floating"]:[]));document.body.classList.add("summoned");
  centre();
  input.focus({preventScroll:true});hide(); // focus before the key is applied, so it lands in the box
  anim=bar.animate(frames(),timing(false));
  anim.onfinish=()=>{anim.cancel();anim=null};
}
function restore(){
  anim?.cancel();anim=null;active=false;closing=null;
  input.value="";input.blur();hide();closeImage();
  bar.classList.remove("summon","floating");bar.style.transform="";document.body.classList.remove("summoned");
}
function close(){
  if(!active)return Promise.resolve();
  if(closing)return closing;
  anim?.cancel();hide();
  if(!hidden){ // measure where the bar belongs now, in case the window changed
    const t=bar.style.transform;bar.classList.remove("summon");bar.style.transform="";origin=rect(bar);bar.classList.add("summon");bar.style.transform=t;
  }else origin=source();
  anim=bar.animate(frames(),timing(true));
  return closing=new Promise(done=>anim.onfinish=()=>{restore();done()});
}
window.launcher={close};

// keys meant for something else are left alone
function busy(t){
  return document.body.classList.contains("editing")||$("drawer").classList.contains("open")||!$("cpanel").inert||
    ($("fs")&&!$("fs").hidden)||t.closest?.("#aichat,#drawer,#cpanel,#wpanel")||(t!==input&&(t.isContentEditable||t.matches?.("input,textarea,select")));
}
document.addEventListener("keydown",e=>{
  if(e.defaultPrevented||e.isComposing||e.key.length!==1||e.key===" ")return;
  if((e.ctrlKey||e.metaKey||e.altKey)&&!e.getModifierState("AltGraph"))return; // browser and system shortcuts
  if(closing)restore(); // typed while it was shrinking: start again
  if(active||busy(e.target))return;
  if(e.target===input&&(clicked||input.value))return; // you clicked into the bar: type where it is
  open();
});
addEventListener("keydown",e=>{if(e.key==="Escape"&&active){e.preventDefault();e.stopPropagation();close()}},true);
document.addEventListener("pointerdown",e=>{if(active&&!e.target.closest("#sw"))close()},true);
bar.addEventListener("pointerdown",e=>{if(active)e.stopPropagation();else clicked=true}); // never drag the temporary bar
input.addEventListener("blur",()=>clicked=false);
addEventListener("resize",()=>{if(active&&!closing){anim?.finish();centre()}});
addEventListener("pagehide",()=>active&&restore());
})();
