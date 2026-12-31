// The Chromify miniplayer on websites. Does nothing unless it is open and this tab is visible.
(()=>{
let m,host,root,mp,s={},got=0,drawTimer=0,askTimer=0,drag=null,busy=false;
const store=chrome.storage.local,clamp=(v,a,b)=>Math.min(Math.max(v,a),Math.max(a,b));
const icon=d=>`<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const q=x=>root.querySelector(x),set=(el,t)=>{if(el.textContent!==t)el.textContent=t};
const time=ms=>`${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,"0")}`;
const position=()=>Math.min(s.dur||0,(s.pos||0)+(s.playing?performance.now()-got:0));
function draw(){
  const dur=s.dur||0,f=drag??(dur?position()/dur:0),fill=q(".sbar i"),img=q(".cover img");
  if(img.getAttribute("src")!==(s.art||null)){s.art?img.src=s.art:img.removeAttribute("src");img.hidden=!s.art}
  set(q(".song"),s.name||"");set(q(".who"),s.error||s.artist||"");
  fill.style.transform=`scaleX(${f.toFixed(4)})`;q(".sbar").classList.toggle("can",!!s.canSeek);
  set(q(".times span"),time(f*dur));set(q(".times span+span"),"-"+time(dur*(1-f)));
  const k=q("[data-k=play]");if(k.dataset.p!==String(!!s.playing)){k.dataset.p=!!s.playing;k.innerHTML=icon(s.playing?"M6 4h4v16H6zM14 4h4v16h-4z":"M7 4v16l13-8z")}
}
async function ask(cmd="state",pos){
  if(busy&&cmd==="state")return;
  busy=true;
  try{const r=await chrome.runtime.sendMessage({cmd,pos});if(r){s=r;got=performance.now();if(mp)draw()}}
  catch{stop();host?.remove();host=mp=null} // the extension was reloaded
  busy=false;
}
function stop(){clearInterval(drawTimer);clearInterval(askTimer)}
function start(){
  stop();if(!mp||document.hidden)return;
  ask();askTimer=setInterval(ask,4000);drawTimer=setInterval(()=>{if(s.playing)draw()},500);
}
function place(){
  const w=clamp(m.w,220,Math.min(560,innerWidth-16)),h=clamp(m.h,130,Math.min(640,innerHeight-16));
  Object.assign(mp.style,{width:w+"px",height:h+"px",left:clamp(m.x,8,innerWidth-w-8)+"px",top:clamp(m.y,8,innerHeight-h-8)+"px"});
}
async function build(){
  host=document.createElement("chromify-miniplayer");
  host.style.cssText="all:initial;position:fixed;z-index:2147483647;top:0;left:0";
  const mine=host;
  const a=await chrome.runtime.sendMessage({cmd:"assets"});
  if(host!==mine||!m.on||document.hidden){if(host===mine)host=null;return}
  root=host.attachShadow({mode:"closed"});
  const sheet=new CSSStyleSheet();
  sheet.replaceSync(a.css+`*{box-sizing:border-box}[hidden]{display:none!important}#mp{font:500 14px/normal Quicksand,system-ui,sans-serif;text-align:center}button{font:inherit;color:inherit;border:0;border-radius:12px;padding:8px 12px;cursor:pointer}.sbar i{transition:transform .5s linear}`);
  root.adoptedStyleSheets=[sheet];
  root.innerHTML=`<div id="mp"><div class="bg"></div><button class="x" aria-label="Close miniplayer">&#215;</button><div class="player"><div class="cover"><img alt="" hidden></div><div class="info"><div class="song"></div><div class="who"></div></div><div class="prog"><div class="sbar"><i></i></div><div class="times"><span></span><span></span></div></div><div class="keys"><button data-k="previous" aria-label="Previous">${icon("M11 6v12l-8.5-6zM21 6v12l-8.5-6z")}</button><button data-k="play" aria-label="Play or pause"></button><button data-k="next" aria-label="Next">${icon("M3 6v12l8.5-6zM13 6v12l8.5-6z")}</button></div></div><i class="rs r" data-d="w"></i><i class="rs b" data-d="h"></i><i class="rs c" data-d="wh"></i></div>`;
  mp=q("#mp");q(".bg").style.backgroundImage=`url("${a.wall}")`;
  q(".x").onclick=()=>store.set({mp:{...m,on:false}});
  for(const b of root.querySelectorAll("[data-k]"))b.onclick=()=>ask(b.dataset.k==="play"&&s.playing?"pause":b.dataset.k);
  const bar=q(".sbar"),at=e=>{const r=bar.getBoundingClientRect();return clamp((e.clientX-r.left)/r.width,0,1)};
  bar.onpointerdown=e=>{if(e.button||!s.canSeek)return;e.stopPropagation();bar.setPointerCapture(e.pointerId);drag=at(e);draw()};
  bar.onpointermove=e=>{if(drag!==null){drag=at(e);draw()}};
  bar.onpointerup=e=>{if(drag===null)return;const ms=at(e)*Math.max(0,s.dur-1000);drag=null;s.pos=ms;got=performance.now();draw();ask("seek",ms)};
  bar.onpointercancel=()=>drag=null;
  // same drag and resize behaviour as on the New Tab page
  mp.onpointerdown=e=>{
    if(e.button||e.target.closest("button,.sbar"))return;
    e.preventDefault();
    const d=e.target.dataset.d,r=mp.getBoundingClientRect(),x=e.clientX,y=e.clientY;mp.setPointerCapture(e.pointerId);
    mp.onpointermove=n=>{
      const dx=n.clientX-x,dy=n.clientY-y;
      if(d){if(d.includes("w"))m.w=clamp(r.width+dx,220,Math.min(560,innerWidth-r.left-8));if(d.includes("h"))m.h=clamp(r.height+dy,130,Math.min(640,innerHeight-r.top-8))}
      else{m.x=clamp(r.left+dx,8,innerWidth-r.width-8);m.y=clamp(r.top+dy,8,innerHeight-r.height-8)}
      place();
    };
    mp.onpointerup=mp.onpointercancel=()=>{mp.onpointermove=mp.onpointerup=mp.onpointercancel=null;store.set({mp:m})};
  };
  document.documentElement.append(host);place();start();
}
function update(){
  if(!m?.on||document.hidden){stop();if(!m?.on&&host){host.remove();host=mp=null}return}
  if(!host)build().catch(()=>host=null);else if(mp){place();start()}
}
chrome.storage.onChanged.addListener(c=>{
  if(c.mp){m=c.mp.newValue;update()}
  if(c.wall&&host){host.remove();host=mp=null;stop();update()}
});
document.addEventListener("visibilitychange",update);
addEventListener("resize",()=>{if(mp)place()},{passive:true});
store.get("mp").then(x=>{m=x.mp;update()});
})();
