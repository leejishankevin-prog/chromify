// Fullscreen and miniplayer views. They show the island's playback state and press its controls: one player only.
(()=>{
const make=(tag,props,parent)=>parent.appendChild(Object.assign(document.createElement(tag),props));
const isl=$("island");
const icon=d=>`<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const player=`<div class="cover"><img alt=""></div><div class="info"><div class="song"></div><div class="who"></div></div>
<div class="prog"><div class="sbar"><i></i></div><div class="times"><span></span><span></span></div></div>
<div class="keys"><button data-k="prev" aria-label="Previous">${icon("M11 6v12l-8.5-6zM21 6v12l-8.5-6z")}</button><button data-k="play" aria-label="Play or pause"></button><button data-k="next" aria-label="Next">${icon("M3 6v12l8.5-6zM13 6v12l8.5-6z")}</button></div>`;
const fs=make("div",{id:"fs",hidden:true,innerHTML:`<div class="bg"></div><button class="x" aria-label="Exit full screen">×</button><div class="player">${player}</div><div class="side"><div class="lyrics"></div><div class="tools">Lyrics from LRCLIB</div></div>`},document.body);
const mp=make("div",{id:"mp",hidden:true,innerHTML:`<div class="bg"></div><button class="x" aria-label="Close miniplayer">×</button><div class="player">${player}</div><i class="rs r" data-d="w"></i><i class="rs b" data-d="h"></i><i class="rs c" data-d="wh"></i>`},document.body);
const open=make("div",{className:"modes"},isl);
const toMini=make("button",{textContent:"⧉",title:"Miniplayer",ariaLabel:"Open miniplayer"},open);
const toFull=make("button",{textContent:"⛶",title:"Full screen",ariaLabel:"Open full screen"},open);

let timer=0,lines=[],shown=null,cur=-1,dragF=null,m={on:false,w:300,h:420,x:24,y:90};
const time=ms=>`${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,"0")}`;
const set=(el,t)=>{if(el.textContent!==t)el.textContent=t};
function parse(text){
  const out=[],off=+(text.match(/\[offset:\s*([+-]?\d+)/i)?.[1]||0);
  for(const row of text.split(/\r?\n/)){
    const tags=[...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)],words=row.replace(/\[[^\]]*\]/g,"").trim();
    for(const t of tags)out.push({at:t[1]*60000+t[2]*1000-off,words:words||"♪"});
  }
  return out.sort((a,b)=>a.at-b.at);
}
// LRCLIB: one search per new track, results saved. Only asked while the fullscreen view is open.
let cache={},ready,request,retryAt=0,tries=0;
const norm=t=>(t||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s*[-(\[]\s*(\d{4}\s*)?(remaster(ed)?|feat\.?|ft\.|with )[^)\]]*[)\]]?/g,"").replace(/[^\p{L}\p{N}]+/gu,"");
function paintLyrics(entry,message){
  const box=fs.querySelector(".lyrics");stopBrowsing();cur=-1;box.scrollTop=0;box.replaceChildren();
  lines=entry?.text?parse(entry.text):[];
  if(lines.length)lines.forEach(l=>make("p",{textContent:l.words,tabIndex:0},box));
  else make("p",{className:"none",textContent:message||(entry?.state==="instrumental"?"This track is instrumental.":entry?.state==="plain"?"Synced lyrics aren't available for this song.":"No matching lyrics were found for this song.")},box);
}
async function loadLyrics(){
  const id=track,t=window.nowPlaying;shown=id;retryAt=0;request?.abort();
  if(!id||!t?.artists?.length)return paintLyrics(null,id?"Lyrics aren't available for this item.":"Play something in Spotify.");
  paintLyrics(null,"Finding lyrics…");
  await ready;if(shown!==id)return;
  const hit=cache[id];
  if(hit&&(hit.text||Date.now()-hit.at<864e5))return paintLyrics(hit); // misses are retried after a day
  request=new AbortController();
  try{
    const artist=t.artists[0].name,title=t.name.replace(/ - (\d{4} )?Remaster(ed)?.*$| \((feat|ft|with)\.? [^)]*\)/i,"");
    const r=await fetch("https://lrclib.net/api/search?"+new URLSearchParams({track_name:title,artist_name:artist}),{signal:request.signal,headers:{"Lrclib-Client":"Chromify v1.0 (personal Chrome new tab extension)"}});
    if(!r.ok){const e=Error();e.wait=+r.headers.get("Retry-After")||(r.status===429?60:30);throw e}
    const seconds=t.duration_ms/1000;
    const same=(await r.json()).filter(x=>norm(x.trackName)===norm(t.name)&&t.artists.some(a=>norm(x.artistName).includes(norm(a.name)))&&Math.abs(x.duration-seconds)<=2)
      .sort((a,b)=>!a.syncedLyrics-!b.syncedLyrics||Math.abs(a.duration-seconds)-Math.abs(b.duration-seconds));
    const best=same[0],entry={at:Date.now(),text:best?.syncedLyrics||"",state:best?.instrumental?"instrumental":best?.plainLyrics?"plain":"none"};
    cache[id]=entry;
    for(const old of Object.keys(cache).sort((a,b)=>cache[a].at-cache[b].at).slice(0,-60))delete cache[old];
    store.set({lrcCache:cache});
    if(shown===id){tries=0;paintLyrics(entry)}
  }catch(e){
    if(e.name==="AbortError"||shown!==id)return;
    const again=++tries<=3;
    if(again)retryAt=Date.now()+(e.wait||30)*1000*(1+Math.random()*.3);
    paintLyrics(null,again?"Couldn't load lyrics. Trying again shortly.":"Couldn't load lyrics. Reopen full screen to retry.");
  }
}
function render(){
  if(document.hidden)return;
  const pos=track?position():0,f=dragF??(dur?pos/dur:0),on=[fs,mp].filter(v=>!v.hidden);
  const src=$("art").hidden?"":$("art").getAttribute("src")||"";
  for(const v of on){
    const q=s=>v.querySelector(s),img=q("img");
    if(img.getAttribute("src")!==src){src?img.src=src:img.removeAttribute("src");img.hidden=!src}
    set(q(".song"),$("setup").hidden?$("song").textContent:"Connect Spotify from the island first");set(q(".who"),$("artist").textContent);
    const fill=q(".sbar i"),w=`scaleX(${f.toFixed(4)})`;if(fill.style.transform!==w)fill.style.transform=w;q(".sbar").classList.toggle("can",canSeek&&!noPremium);
    set(q(".times span"),time(f*dur));set(q(".times span+span"),"-"+time(dur*(1-f)));
    const k=q("[data-k=play]");if(k.dataset.p!==String(playing)){k.dataset.p=playing;k.innerHTML=icon(playing?"M6 4h4v16H6zM14 4h4v16h-4z":"M7 4v16l13-8z")}
  }
  if(fs.hidden)return;
  if(shown!==track){tries=0;loadLyrics()}else if(retryAt&&Date.now()>retryAt)loadLyrics();
  let i=-1;while(i+1<lines.length&&lines[i+1].at<=pos+150)i++;
  if(i!==cur){
    const p=fs.querySelector(".lyrics").children;p[cur]?.classList.remove("on");cur=i;p[i]?.classList.add("on");
    if(!browsing)follow();
  }
}
// scrolls the current line to the middle
function follow(){
  const box=fs.querySelector(".lyrics"),t=box.children[Math.max(cur,0)];
  if(t&&lines.length)box.scrollTo({top:t.offsetTop+t.offsetHeight/2-box.clientHeight*.48,behavior:"smooth"});
}
// browsing by hand pauses following for 3 seconds; the highlight keeps tracking
let browsing=false,back=0,downX=0,downY=0;
function stopBrowsing(){clearTimeout(back);browsing=false;fs.querySelector(".lyrics").classList.remove("browsing")}
function browse(){
  if(!lines.length)return;
  if(!browsing){browsing=true;fs.querySelector(".lyrics").classList.add("browsing")}
  clearTimeout(back);back=setTimeout(()=>{stopBrowsing();follow()},3000);
}
async function jump(line){
  if(!line||!lines.length)return;
  const note=fs.querySelector(".tools"),warn=t=>{note.textContent=t;setTimeout(()=>note.textContent="Lyrics from LRCLIB",4000)};
  if(!canSeek||noPremium)return warn("Seeking isn't available for this playback");
  const at=lines[[...line.parentNode.children].indexOf(line)].at,id=track;
  stopBrowsing();
  const done=seek(Math.min(Math.max(0,at),dur-1000));render();follow();
  if(!await done)return warn("Spotify couldn't seek. Check that it's still playing on a device");
  if(!playing&&track===id)$("play").click();
}
{
  const box=fs.querySelector(".lyrics");box.tabIndex=0;
  box.addEventListener("wheel",browse,{passive:true});box.addEventListener("touchmove",browse,{passive:true});
  box.addEventListener("keydown",e=>{
    if(["ArrowUp","ArrowDown","PageUp","PageDown","Home","End"].includes(e.key))browse();
    else if(e.key==="Enter")jump(e.target.closest("p"));
  });
  box.onpointerdown=e=>{downX=e.clientX;downY=e.clientY};
  box.onclick=e=>{ // a drag or a text selection is not a request to seek
    if(Math.hypot(e.clientX-downX,e.clientY-downY)>6||String(getSelection()))return;
    jump(e.target.closest("p:not(.none)"));
  };
}
// one light timer, only while a view is open and the tab is visible
function run(){
  clearInterval(timer);timer=0;
  if(!document.hidden&&(!fs.hidden||!mp.hidden)){render();timer=setInterval(render,200)}
}
document.addEventListener("visibilitychange",run);
const wallpaper=v=>v.querySelector(".bg").style.backgroundImage=$("wpimg").style.backgroundImage;

function full(on){
  fs.hidden=!on;document.body.classList.toggle("fsmode",on);
  if(on){wallpaper(fs);shown=null;tries=0}else{stopBrowsing();
    dispatchEvent(new Event("resize"));
    if(m.on)wallpaper(mp);else{isl.classList.add("hold");addEventListener("pointerdown",e=>{if(!isl.contains(e.target))isl.classList.remove("hold")},{once:true});isl.addEventListener("pointerleave",()=>isl.classList.remove("hold"),{once:true})}
  }
  run();
}
const clamp=(v,a,b)=>Math.min(Math.max(v,a),Math.max(a,b));
function place(){
  const w=clamp(m.w,220,Math.min(560,innerWidth-16)),h=clamp(m.h,130,Math.min(640,innerHeight-16));
  Object.assign(mp.style,{width:w+"px",height:h+"px",left:clamp(m.x,8,innerWidth-w-8)+"px",top:clamp(m.y,8,innerHeight-h-8)+"px"});
}
function mini(on){
  m.on=on;mp.hidden=!on;document.body.classList.toggle("mpmode",on);isl.classList.remove("hold");
  if(on){place();wallpaper(mp)}
  store.set({mp:m});run();
}
toFull.onclick=()=>{toFull.blur();full(true)};toMini.onclick=()=>{toMini.blur();mini(true)};
fs.querySelector(".x").onclick=()=>full(false);mp.querySelector(".x").onclick=()=>mini(false);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!fs.hidden)full(false)});

for(const v of [fs,mp]){
  for(const b of v.querySelectorAll("[data-k]"))b.onclick=()=>$(b.dataset.k).click();
  const bar=v.querySelector(".sbar"),at=e=>{const r=bar.getBoundingClientRect();return clamp((e.clientX-r.left)/r.width,0,1)};
  bar.onpointerdown=e=>{if(e.button||!bar.classList.contains("can"))return;e.stopPropagation();bar.setPointerCapture(e.pointerId);dragF=at(e);render()};
  bar.onpointermove=e=>{if(dragF!==null){dragF=at(e);render()}};
  bar.onpointerup=e=>{if(dragF===null)return;dragF=null;seek(at(e)*Math.max(0,dur-1000));render()};
  bar.onpointercancel=()=>dragF=null;
}
// drag the miniplayer to move it; drag an edge or corner to resize width, height or both
mp.onpointerdown=e=>{
  if(e.button||e.target.closest("button,.sbar"))return;
  e.preventDefault();
  const d=e.target.dataset.d,r=mp.getBoundingClientRect(),x=e.clientX,y=e.clientY;
  const move=n=>{
    const dx=n.clientX-x,dy=n.clientY-y;
    if(d){if(d.includes("w"))m.w=clamp(r.width+dx,220,Math.min(560,innerWidth-r.left-8));if(d.includes("h"))m.h=clamp(r.height+dy,130,Math.min(640,innerHeight-r.top-8))}
    else{m.x=clamp(r.left+dx,8,innerWidth-r.width-8);m.y=clamp(r.top+dy,8,innerHeight-r.height-8)}
    place();
  };
  const up=()=>{removeEventListener("pointermove",move);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);store.set({mp:m})};
  addEventListener("pointermove",move);addEventListener("pointerup",up);addEventListener("pointercancel",up);
};
addEventListener("resize",()=>{if(!mp.hidden&&fs.hidden)place()});
addEventListener("mpsync",e=>{ // moved, resized, opened or closed in another tab
  m={...m,...e.detail};const on=!!m.on;
  if(on===mp.hidden){mp.hidden=!on;document.body.classList.toggle("mpmode",on);if(on)wallpaper(mp);run()}
  if(on)place();
});
ready=store.get(["mp","lrcCache"]).then(s=>{cache=s.lrcCache||{};if(s.mp){m={...m,...s.mp};if(m.on)setTimeout(()=>mini(true),300)}});
})();

// Small island: album cover in place of the dot, and a visualiser that moves while music plays
(()=>{
const pill=$("pill"),cover=document.createElement("img"),viz=document.createElement("span");
cover.id="pcover";cover.alt="";cover.hidden=true;viz.id="viz";viz.hidden=true;viz.innerHTML="<i></i>".repeat(5);
pill.prepend(cover);pill.append(viz);
// The bars take the cover's main colour. Worked out once per cover, from a tiny 24x24 copy
let tinted="";
function tint(src){
  if(src===tinted)return;tinted=src;viz.style.removeProperty("--accent");
  if(!src)return;
  const img=new Image();img.crossOrigin="anonymous";
  img.onload=()=>{
    if(src!==tinted)return; // the song changed while this one was loading
    const g=Object.assign(document.createElement("canvas"),{width:24,height:24}).getContext("2d",{willReadFrequently:true});
    g.drawImage(img,0,0,24,24);
    const d=g.getImageData(0,0,24,24).data,groups=Array.from({length:12},()=>[0,0,0,0]);
    for(let i=0;i<d.length;i+=4){
      const r=d[i],gr=d[i+1],b=d[i+2],max=Math.max(r,gr,b),c=max-Math.min(r,gr,b);
      if(c<40||max<50)continue; // skip greys, whites and near-black
      const hue=((max===r?(gr-b)/c:max===gr?2+(b-r)/c:4+(r-gr)/c)+6)%6,x=groups[Math.floor(hue*2)];
      x[0]+=r*c;x[1]+=gr*c;x[2]+=b*c;x[3]+=c;
    }
    const best=groups.reduce((a,b)=>b[3]>a[3]?b:a);
    if(best[3]<1500)return; // a black and white cover keeps white bars
    let rgb=best.slice(0,3).map(v=>v/best[3]);
    // lighten dark colours so the bars stay visible on the island
    const light=()=>.21*rgb[0]+.72*rgb[1]+.07*rgb[2];
    while(light()<110)rgb=rgb.map(v=>v+(255-v)*.12);
    viz.style.setProperty("--accent",`rgb(${rgb.map(Math.round)})`);
  };
  img.src=src;
}
const sync=()=>{
  const src=$("art").hidden?"":$("art").getAttribute("src")||"";
  if(src&&cover.getAttribute("src")!==src)cover.src=src;
  tint(src);cover.hidden=!src;pill.classList.toggle("has-cover",!!src);
  viz.hidden=!src;viz.classList.toggle("playing",$("play").classList.contains("playing"));
};
const watch=new MutationObserver(sync);
watch.observe($("art"),{attributeFilter:["src","hidden"]});watch.observe($("play"),{attributeFilter:["class"]});sync();
})();

// keep the New Tab miniplayer in step with changes made on websites
chrome.storage.onChanged?.addListener(c=>{if(c.mp)dispatchEvent(new CustomEvent("mpsync",{detail:c.mp.newValue}))});
