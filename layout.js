// Movable widgets. Each keeps its normal CSS position; only an offset is added, stored as a share of the screen.
(()=>{
const W={island:["Spotify","🎵",["island"]],clock:["Clock","🕒",["clock"]],greet:["Date and greeting","📆",["greet"]],search:["Search bar","🔍",["sw"]],dock:["App dock","▦",["dock"]],cal:["Calendar","📅",["cal"]],pomo:["Pomodoro timer","🍅",["pomo"]],weather:["Weather","⛅",["wweather"]],day:["Day progress","⏳",["wday"]],mini:["Mini Pomodoro","⏲️",["wmini"]],pet:["Pixel pet","🤖",["petw"]]};
let state={},editing=false,dragging=null,hover=null,hideT;
const els=id=>W[id][2].map($);
const cfg=id=>state[id]||(state[id]={pos:{}});
const mode=()=>document.body.classList.contains("pomo")?"p":"n";
const save=()=>store.set({layout:state});
const make=(tag,props,parent=document.body)=>parent.appendChild(Object.assign(document.createElement(tag),props));
const layer=make("div",{id:"chips"});
const plus=make("button",{id:"plus",textContent:"+",ariaLabel:"Edit layout"});
const panel=make("section",{id:"wpanel",hidden:true});

function box(id){ // visible area of a widget
  const r=els(id).map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height);
  if(!r.length)return null;
  return {left:Math.min(...r.map(a=>a.left)),top:Math.min(...r.map(a=>a.top)),right:Math.max(...r.map(a=>a.right)),bottom:Math.max(...r.map(a=>a.bottom))};
}
const shift=(id,x,y)=>els(id).forEach(e=>e.style.translate=x||y?`${x}px ${y}px`:"");
const clamp=(v,min,max)=>Math.min(Math.max(v,min),Math.max(min,max));
function place(id){
  if(dragging===id)return;
  size(id,cfg(id).size);els(id).forEach(e=>e.classList.toggle("w-locked",!!cfg(id).lock));
  shift(id,0,0);
  const c=cfg(id),p=c.pos[mode()],b=box(id);if(!b)return;
  const x=p?p[0]*innerWidth:0,y=p?p[1]*innerHeight:0;
  // keep it on screen, whatever the screen size
  shift(id,clamp(x,-b.left,innerWidth-b.right),clamp(y,-b.top,innerHeight-b.bottom));
}
// Edit mode shows controls on every widget; otherwise only on the one under the pointer
// the island and dock only grow when opened, so their size is kept in a variable the open state reads
const size=(id,v)=>els(id).forEach(e=>id==="island"||id==="dock"?e.style.setProperty("--k",v||1):e.style.scale=id==="clock"&&cfg(id).sx?`${cfg(id).sx} ${cfg(id).sy}`:v||"");
const hold=(id,on)=>els(id).forEach(e=>e.classList.toggle("hold",on));
const idOf=el=>Object.keys(W).find(id=>els(id).some(e=>e.contains(el)));
function follow(e,move,end){
  const up=()=>{removeEventListener("pointermove",move);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);end()};
  addEventListener("pointermove",move);addEventListener("pointerup",up);addEventListener("pointercancel",up);
}
function stretch(e,axis){
  if(e.button||cfg("clock").lock)return;
  e.preventDefault();e.stopPropagation();dragging="clock";
  const c=cfg("clock"),b=box("clock"),x0=+c.sx||+c.size||1,y0=+c.sy||+c.size||1,w=(b.right-b.left)/x0,h=(b.bottom-b.top)/y0;
  follow(e,m=>{ // the handle follows the pointer: width grows from the middle, height downwards
    if(axis!=="y")c.sx=+clamp(x0+2*(m.clientX-e.clientX)/w,.4,Math.min(2,innerWidth/w)).toFixed(2);else c.sx=x0;
    if(axis!=="x")c.sy=+clamp(y0+(m.clientY-e.clientY)/h,.4,2).toFixed(2);else c.sy=y0;
    size("clock");
  },()=>{dragging=null;save();apply()});
}
function resize(e,id){
  if(e.button||cfg(id).lock)return;
  e.preventDefault();e.stopPropagation();dragging=id;hold(id,true);
  const s0=+cfg(id).size||1,small=id==="island"||id==="dock";
  let v=s0;
  follow(e,m=>{v=clamp(s0+(m.clientX-e.clientX+m.clientY-e.clientY)/400,small?.7:.6,id==="cal"?Math.min(1.5,(innerHeight-28)/Math.min(450,innerHeight*.8)):Math.min(1.6,innerWidth/(small?(id==="dock"?620:390):260)));size(id,v)},
    ()=>{dragging=null;hold(id,false);cfg(id).size=+v.toFixed(2);save();apply()});
}
// hold anywhere on a widget and move; a press that doesn't move is still an ordinary click
document.addEventListener("pointerdown",e=>{
  const id=idOf(e.target);
  if(!id||e.button||cfg(id).lock||(id==="dock"&&$("dock").classList.contains("bar"))||(!editing&&(id==="clock"||id==="greet"||id==="cal")))return;
  const t=e.target;
  if(t.closest("button,a,#seek,input[type=number],input[type=range]")||(t.matches("input,textarea")&&t.value))return;
  let going=false,b,ox,oy,x,y;
  follow(e,m=>{
    const dx=m.clientX-e.clientX,dy=m.clientY-e.clientY;
    if(!going){
      if(Math.hypot(dx,dy)<5)return;
      going=true;dragging=id;hold(id,true);document.body.classList.add("moving");layer.replaceChildren();document.activeElement.blur();
      b=box(id);[ox,oy]=(els(id)[0].style.translate||"0px 0px").split(" ").map(parseFloat).concat(0);
    }
    x=ox+clamp(dx,-b.left,innerWidth-b.right);y=oy+clamp(dy,-b.top,innerHeight-b.bottom);shift(id,x,y);
  },()=>{
    if(!going)return;
    dragging=null;hold(id,false);document.body.classList.remove("moving");
    const stop=c=>{c.stopPropagation();c.preventDefault()};
    addEventListener("click",stop,true);setTimeout(()=>removeEventListener("click",stop,true));
    cfg(id).pos[mode()]=[x/innerWidth,y/innerHeight];save();apply();
  });
});
document.addEventListener("dragstart",e=>{if(idOf(e.target))e.preventDefault()});
// controls that live inside the widget itself (normal mode)
function decorate(id){
  if(id==="clock"||id==="greet"||id==="cal")return;
  const host=id==="search"?$("search"):els(id)[0];
  const sizer=make("button",{type:"button",className:"ctl ctl-size",textContent:"⤡",ariaLabel:"Resize "+W[id][0]},host);
  sizer.onpointerdown=e=>resize(e,id);
  if(id!=="island"&&id!=="dock"&&!host.querySelector(".del"))
    make("button",{type:"button",className:"ctl ctl-del",textContent:"×",ariaLabel:"Remove "+W[id][0],onclick:()=>{cfg(id).off=true;save();apply()}},host);
}
// lock, remove and outlines appear only in Edit Layout
function chips(){
  layer.replaceChildren();if(!editing)return;
  for(const id in W){
    const b=box(id),c=cfg(id);if(!b||isOff(id))continue;
    make("div",{className:"frame"+(c.lock?" locked":"")},layer).style.cssText=`left:${b.left}px;top:${b.top}px;width:${b.right-b.left}px;height:${b.bottom-b.top}px`;
    const chip=make("div",{className:"chip"},layer);
    make("button",{textContent:c.lock?"🔒":"🔓",ariaLabel:(c.lock?"Unlock ":"Lock ")+W[id][0],onclick:()=>{c.lock=!c.lock;save();apply()}},chip);
    if(!c.lock&&id==="clock"){
      make("button",{textContent:"×",ariaLabel:"Remove Clock",onclick:()=>{c.off=true;save();apply()}},chip);
      for(const [axis,label,icon,px,py] of [["x","Change clock width","↔",b.right,(b.top+b.bottom)/2],["y","Change clock height","↕",(b.left+b.right)/2,b.bottom],["xy","Resize Clock","⤡",b.right,b.bottom]]){
        const h=make("button",{className:"size front",textContent:icon,ariaLabel:label},layer);
        h.style.cssText=`left:${clamp(px-12,2,innerWidth-26)}px;top:${clamp(py-12,2,innerHeight-26)}px;cursor:${{x:"ew",y:"ns",xy:"nwse"}[axis]}-resize`;h.onpointerdown=e=>stretch(e,axis);
      }
    }else if(!c.lock){
      make("button",{textContent:"×",ariaLabel:"Remove "+W[id][0],onclick:()=>{c.off=true;save();apply()}},chip);
      const h=make("button",{className:"size",textContent:"⤡",ariaLabel:"Resize "+W[id][0]},layer);
      h.style.left=clamp(b.right-12,2,innerWidth-26)+"px";h.style.top=clamp(b.bottom-12,2,innerHeight-26)+"px";h.onpointerdown=e=>resize(e,id);
    }
    chip.style.left=clamp((b.left+b.right-chip.offsetWidth)/2,2,innerWidth-chip.offsetWidth-2)+"px";
    chip.style.top=clamp(b.top>36?b.top-30:b.bottom+3,2,innerHeight-30)+"px";
  }
}
function list(){
  panel.replaceChildren();make("b",{textContent:"Widgets"},panel);
  const off=Object.keys(W).filter(isOff);
  for(const id of off){
    const row=make("div",{className:"row"},panel);
    make("span",{textContent:W[id][1]+" "+W[id][0]},row);
    make("button",{textContent:"Add",onclick:()=>{cfg(id).off=false;save();apply()}},row);
  }
  if(!off.length)make("small",{textContent:"Everything is on the screen."},panel);
  if(off.includes("pomo")||mode()==="n")make("small",{textContent:"The Pomodoro timer shows only in Pomodoro mode."},panel);
  make("button",{textContent:"Reset layout",onclick:()=>{state={};save();apply()}},panel);
}
const isOff=id=>cfg(id).off??!["pomo","clock","search","dock"].includes(id); // on the desktop unless removed
function apply(){
  for(const id in W){els(id).forEach(e=>e.classList.toggle("w-off",isOff(id)));place(id)}
  chips();if(!panel.hidden)list();
}
const edit=on=>{editing=on;document.body.classList.toggle("editing",on);plus.textContent=on?"✓ Done":"+";widgetsBtn.hidden=!on;panel.hidden=true;chips()};
plus.onclick=()=>{edit(!editing);if(editing){panel.hidden=false;list()}};
// while editing: Done, plus a button to bring the widget list back
const widgetsBtn=make("button",{id:"wbtn",type:"button",textContent:"Widgets",hidden:true,onclick:()=>{panel.hidden=!panel.hidden;if(!panel.hidden)list()}},document.body);
// composedPath still includes the panel when a click has just rebuilt it
document.addEventListener("pointerdown",e=>{if(!e.composedPath().some(n=>n===panel||n===plus||n===widgetsBtn))panel.hidden=true});
document.addEventListener("keydown",e=>{if(e.key==="Escape")panel.hidden=true});
const watch=id=>decorate(id)||els(id).forEach(e=>{
  e.classList.add("wid");
  // hover-opening widgets grow, so keep the opened size on screen too
  e.addEventListener("transitionend",t=>{if(t.target===e&&(t.propertyName==="width"||t.propertyName==="height")&&!layer.matches(":has(:hover)")){place(id);chips()}});
});
Object.keys(W).forEach(watch);
window.layout={
  edit(){edit(true);panel.hidden=false;list()},
  add(id,name){W[id]=[name,"📝",["w"+id]];watch(id);apply()},
  drop(id){delete W[id];delete state[id];hover=null;save();apply()},
  show(id){cfg(id).off=false;save();apply()},
  hide(id){cfg(id).off=true;hover=null;save();apply()},
  locked:id=>!!cfg(id).lock
};
let mt=mode(),rt;
new MutationObserver(()=>{if(mode()!==mt){mt=mode();apply()}}).observe(document.body,{attributeFilter:["class"]});
addEventListener("resize",()=>{clearTimeout(rt);rt=setTimeout(apply,200)});
const use=saved=>{state=saved||{};if(state.clock&&!state.greet)state.greet=JSON.parse(JSON.stringify(state.clock));for(const id in state)state[id].pos||={};apply()};
apply(); // nothing flashes up while the saved layout is being read
bootWait.push(store.get(["layout","desktopShown"]).then(s=>{
  use(s.layout);
  // once, after this update: bring the clock, search bar and dock back (positions and sizes are kept)
  if(!s.desktopShown){for(const id of ["clock","search","dock"])delete cfg(id).off;apply();save();store.set({desktopShown:true})}
  if(!isOff("search")){$("q").focus();hide()}
}));
// another open tab changed the layout: take it, so this tab's next save can't bring back removed widgets
chrome.storage.onChanged.addListener((c,area)=>{if(area==="local"&&c.layout)use(c.layout.newValue)});
})();
