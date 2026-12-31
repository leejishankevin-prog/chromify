// Reloading once moves the cursor from the address bar into the page
if(!location.search)location.replace("newtab.html?f");
const $=id=>document.getElementById(id), store=chrome.storage.local;
const hour=new Date().getHours();
$("greet").textContent=hour>=5&&hour<12?"Good morning":hour>=12&&hour<18?"Good afternoon":"Good evening";
let h24=false;
const clock=()=>{
  const parts=new Intl.DateTimeFormat("en-US",{hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:h24?"h23":"h12"}).formatToParts(new Date());
  const get=t=>(parts.find(p=>p.type===t)||{}).value||"";
  const sec=document.createElement("span");sec.className="sec";sec.textContent=":"+get("second");
  const ap=document.createElement("span");ap.className="ap";ap.textContent=h24?"":" "+get("dayPeriod");
  $("clock").replaceChildren(`${get("hour")}:${get("minute")}`,sec,ap);
};
clock();setInterval(clock,250);

const icons={Gmail:["https://mail.google.com",'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>'],
Classroom:["https://classroom.google.com",'<path d="m2 9 10-5 10 5-10 5zM6 12v5c3 3 9 3 12 0v-5"/>'],
Spotify:["https://open.spotify.com",'<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'],
Timer:[null,'<circle cx="12" cy="14" r="8"/><path d="M12 14V9M9 2h6"/>'],
YouTube:["https://youtube.com",'<rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/>'],
Calendar:["https://calendar.google.com",'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>']};
let links=Object.entries(icons).map(([name,[url]])=>({name,url}));
const GEAR='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/><circle cx="12" cy="12" r="6.5"/></svg>';
function settingsTile(){
  const box=Object.assign(document.createElement("div"),{className:"sys"}),b=Object.assign(document.createElement("button"),{type:"button",className:"app set",title:"Settings",innerHTML:GEAR});
  b.append("Settings");box.append(b);return box;
}
function apps(){
  const tile=(name,url,i)=>{
    const box=document.createElement("div"),el=document.createElement(url?"a":"button");box.className="tile";el.className="app";
    const path=icons[name]&&icons[name][0]===url&&icons[name][1];
    if(path)el.innerHTML=`<svg viewBox="0 0 24 24">${path}</svg>`;
    if(url){const img=new Image();if(path)img.className="fav"; // .fav: full-colour icon, shown only on the taskbar
    img.src=chrome.runtime.getURL("/_favicon/?size=64&pageUrl="+encodeURIComponent(url));img.alt="";el.append(img)}
    el.append(name);el.title=name;el.dataset.app=name;if(url)el.href=url;else el.onclick=()=>$("timer").hidden=!$("timer").hidden;
    const x=document.createElement("button");x.className="x";x.textContent="×";x.ariaLabel="Remove "+name;
    x.onclick=()=>{links.splice(i,1);store.set({links});apps();$("lname").focus()};
    box.append(el,x);box.link=links[i];box.onpointerdown=e=>reorder(e,box);return box;
  };
  const plus=document.createElement("button");plus.className="app";plus.textContent="＋ Add";plus.classList.add("plus");
  plus.onclick=()=>{$("newlink").hidden=!$("newlink").hidden;if(!$("newlink").hidden)$("lname").focus()};
  $("apps").replaceChildren(settingsTile(),...links.map((l,i)=>tile(l.name,l.url,i)),plus);
}
apps();bootWait.push(store.get("links").then(s=>{if(s.links){links=s.links;apps()}}));
$("newlink").onsubmit=e=>{
  e.preventDefault();let url=$("lurl").value.trim();
  if(!/^https?:\/\//i.test(url))url="https://"+url;
  links.push({name:$("lname").value.trim(),url});store.set({links});apps();e.target.reset();e.target.hidden=true;
};
let todos=[];
function draw(){
  $("list").replaceChildren(...todos.map((t,i)=>{
    const li=document.createElement("li"),box=document.createElement("input"),text=document.createElement("span"),del=document.createElement("button");
    box.type="checkbox";box.checked=t.done;box.onchange=()=>{t.done=box.checked;save()};
    text.textContent=t.text;li.className=t.done?"done":"";
    del.textContent="×";del.ariaLabel="Delete task";del.onclick=()=>{todos.splice(i,1);save();$("task").focus()};
    li.append(box,text,del);return li;
  }));
}
const save=()=>{store.set({todos});draw()};
store.get("todos").then(s=>{todos=s.todos||[];draw()});
$("add").onsubmit=e=>{e.preventDefault();const text=$("task").value.trim();if(text){todos.unshift({text,done:false});$("task").value="";save()}};

let end=0;
store.get("end").then(s=>end=s.end||0);
$("go").onclick=()=>{end=Date.now()+Math.max(1,+$("mins").value||1)*60000;store.set({end})};
$("stop").onclick=()=>{end=0;store.set({end});document.title="New tab"};
setInterval(()=>{
  const s=Math.max(0,Math.ceil((end-Date.now())/1000));
  $("left").textContent=end?(s?`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`:"Done!"):"";
  if(end){document.title=s?$("left").textContent:"Time's up!";if(!s)$("timer").hidden=false}
},250);

const redirect=chrome.identity.getRedirectURL();
$("uri").textContent="Redirect URI: "+redirect;
const b64=a=>btoa(String.fromCharCode(...a)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=/g,"");
async function getToken(params){
  const r=await fetch("https://accounts.spotify.com/api/token",{method:"POST",body:new URLSearchParams(params)});
  const t=await r.json();
  if(!r.ok)throw Error(t.error_description||t.error);
  await store.set({access:t.access_token,expires:Date.now()+(t.expires_in-60)*1000,...(t.refresh_token&&{refresh:t.refresh_token})});
  return t.access_token;
}
$("connect").onclick=async()=>{
  try{
    const id=$("cid").value.trim(); if(!id)return;
    const verifier=b64(crypto.getRandomValues(new Uint8Array(48)));
    const challenge=b64(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(verifier))));
    const back=await chrome.identity.launchWebAuthFlow({interactive:true,url:"https://accounts.spotify.com/authorize?"+new URLSearchParams({client_id:id,response_type:"code",redirect_uri:redirect,scope:"user-read-currently-playing user-modify-playback-state",code_challenge_method:"S256",code_challenge:challenge})});
    const code=new URL(back).searchParams.get("code");
    await store.set({id});
    await getToken({client_id:id,grant_type:"authorization_code",code,redirect_uri:redirect,code_verifier:verifier});
    refresh();
  }catch(e){$("mini").textContent="Couldn't connect: "+e.message}
};
async function api(path,method="GET"){
  const s=await store.get(["id","access","refresh","expires"]);
  if(!s.refresh)return null;
  const token=await spotifyToken();
  return fetch("https://api.spotify.com/v1/me/player/"+path,{method,headers:{Authorization:"Bearer "+token}});
}
let playing=false;
// Position is estimated locally from the last Spotify reading, then corrected by each check
let track=null,dur=0,base=0,at=0,canSeek=false,noPremium=false,drag=null,ticker=0,asked=0,lock=0,waitUntil=0,ended=false;
const position=()=>Math.min(dur,base+(playing?performance.now()-at:0));
function drawBar(){
  const f=drag?drag.f:dur?position()/dur:0,seekable=canSeek&&!noPremium&&!!dur;
  $("prog").value=f;
  $("seek").classList.toggle("can",seekable);
  $("knob").style.left=f*100+"%";$("knob").style.top=$("prog").offsetTop+2+"px";
}
function run(){
  clearInterval(ticker);ticker=0;drawBar();
  if(!playing||document.hidden||!dur)return;
  ticker=setInterval(()=>{
    if(performance.now()-at>20000){playing=false;run();return} // no contact with Spotify: stop guessing
    if(position()>=dur&&!ended){ended=true;refresh()}
    if($("island").matches(":hover,:focus-within,.hold"))drawBar(); // nothing to paint while collapsed
  },100);
}
async function refresh(){
  if(performance.now()<waitUntil)return;
  const n=++asked,sent=performance.now();
  try{
    const r=await api("currently-playing"); if(!r)return;
    $("setup").hidden=true;$("player").hidden=false;
    if(r.status===429){waitUntil=performance.now()+1000*(+r.headers.get("Retry-After")||10);return}
    if(!r.ok&&r.status!==204)throw Error("Spotify error "+r.status);
    const d=r.status===200?await r.json():null, t=d&&d.item;
    if(n!==asked||sent<lock)return; // out of date: a newer check or a seek came after it
    const id=t?t.id||t.uri||t.name:null;
    if(id!==track){track=id;drag=null;$("island").classList.remove("hold");$("seek").classList.remove("drag")}
    window.nowPlaying=t;playing=!!(d&&d.is_playing);dur=t?t.duration_ms:0;
    at=performance.now();base=t?d.progress_ms+(playing?(at-sent)/2:0):0;ended=false;
    canSeek=!!t&&!d.actions?.disallows?.seeking;
    $("mini").textContent=t?t.name:"Nothing playing";
    $("song").textContent=t?t.name:"Play something in Spotify";
    $("artist").textContent=t&&t.artists?t.artists.map(a=>a.name).join(", "):"";
    const img=t&&t.album&&t.album.images[0];
    $("art").hidden=!img;if(img&&$("art").src!==img.url)$("art").src=img.url;
    $("play").classList.toggle("playing",playing);$("play").ariaLabel=playing?"Pause":"Play";
    run();
  }catch(e){$("mini").textContent=e.message}
}
async function seek(ms){
  lock=Infinity;base=ms;at=performance.now();ended=false;run();
  let ok=true;
  try{
    const r=await api("seek?position_ms="+Math.round(ms),"PUT");
    ok=!!r&&r.ok;
    if(r&&!r.ok){
      if(r.status===403)noPremium=true;
      $("mini").textContent=r.status===403?"Seeking isn't allowed (needs Premium)":r.status===404?"Open Spotify and press play first":"Couldn't seek ("+r.status+")";
    }
  }catch(e){$("mini").textContent="Couldn't seek. Check your connection";ok=false}
  lock=performance.now()+700; // give Spotify a moment before trusting its position again
  setTimeout(refresh,800);
  return ok;
}
const fraction=e=>{const b=$("prog").getBoundingClientRect();return Math.min(1,Math.max(0,(e.clientX-b.left)/b.width))};
const release=()=>{drag=null;$("island").classList.remove("hold");$("seek").classList.remove("drag")};
$("seek").onpointerdown=e=>{
  if(e.button||!$("seek").classList.contains("can"))return;
  e.preventDefault();$("seek").setPointerCapture(e.pointerId);
  drag={id:e.pointerId,f:fraction(e)};$("island").classList.add("hold");$("seek").classList.add("drag");drawBar();
};
$("seek").onpointermove=e=>{if(drag&&e.pointerId===drag.id){drag.f=fraction(e);drawBar()}};
$("seek").onpointerup=e=>{if(!drag||e.pointerId!==drag.id)return;const ms=fraction(e)*Math.max(0,dur-1000);release();seek(ms)};
$("seek").onpointercancel=$("seek").onlostpointercapture=()=>{if(drag){release();drawBar()}};
$("island").addEventListener("pointerenter",drawBar);
document.addEventListener("visibilitychange",()=>{if(document.hidden){release();clearInterval(ticker)}else refresh()});
async function control(path,method){
  const r=await api(path,method);
  if(r&&!r.ok)$("mini").textContent=r.status===403?"Controls need Premium":"Open Spotify and press play first";
  else setTimeout(refresh,500);
}
$("play").onclick=()=>control(playing?"pause":"play","PUT");
$("next").onclick=()=>control("next","POST");
$("prev").onclick=()=>control("previous","POST");
refresh();setInterval(()=>{if(!document.hidden)refresh()},4000);



// Leave full screen before going anywhere else
const leave=async url=>{
  await chrome.windows.update(chrome.windows.WINDOW_ID_CURRENT,{state:"maximized"}).catch(()=>{});
  location.href=url;
};
let recent=[];
// Read fresh before each change, so another open tab's searches aren't overwritten
const editRecent=async change=>{
  const {searches=[]}=await store.get("searches");
  recent=change(searches);await store.set({searches:recent});
};
let searching=false;
addEventListener("pageshow",()=>searching=false); // coming back with the Back button
async function search(q){
  if(searching)return;searching=true;setTimeout(()=>searching=false,3000);
  if(!q)return leave("https://www.google.com");
  await editRecent(list=>list[0]?.q===q?list:[{q},...list].slice(0,6)).catch(()=>{});
  await window.launcher?.close();
  leave("https://www.google.com/search?q="+encodeURIComponent(q));
}
$("search").onsubmit=e=>{e.preventDefault();search($("q").value.trim())};

// Reverse image search: the file itself is posted to Google Lens, the same way Chrome's own New Tab page does it
let picked=null;
const closeImage=()=>{picked=null;$("lens").hidden=true;$("lfile").value="";URL.revokeObjectURL($("lthumb").src);$("lthumb").removeAttribute("src")};
const keepFile=f=>{const d=new DataTransfer();d.items.add(f);$("lfile").files=d.files};
$("qimg").onmousedown=e=>e.preventDefault();
$("qimg").onclick=$("lswap").onclick=()=>$("lfile").click();
$("lfile").onchange=()=>{
  const f=$("lfile").files[0];
  if(!f){if(picked)keepFile(picked);return} // picker cancelled: keep the earlier image
  const bad=!["image/jpeg","image/png","image/webp"].includes(f.type)?"Choose a JPG, PNG or WebP image.":f.size>20*1024*1024?"That image is over 20 MB.":"";
  hide();$("lens").hidden=false;
  if(bad){picked?keepFile(picked):$("lfile").value=""}
  else{picked=f;URL.revokeObjectURL($("lthumb").src);$("lthumb").src=URL.createObjectURL(f)}
  $("limgname").textContent=bad||f.name;$("lthumb").hidden=$("lgo").hidden=!picked;
  $("lswap").textContent=picked?"Replace":"Choose another";
  (picked?$("lgo"):$("lswap")).focus();
};
$("lx").onclick=()=>{closeImage();$("q").focus();hide()};
$("lens").onsubmit=async e=>{
  e.preventDefault();if(!picked)return;
  $("lens").action="https://lens.google.com/v3/upload?"+new URLSearchParams({ep:"cntpubb",hl:navigator.language,st:Date.now(),re:"df",s:"4"});
  await chrome.windows.update(chrome.windows.WINDOW_ID_CURRENT,{state:"maximized"}).catch(()=>{});
  $("lens").submit();
};
// going back to the text box puts the image away
$("q").addEventListener("pointerdown",closeImage);
$("q").addEventListener("input",closeImage);
document.addEventListener("click",e=>{
  const a=e.target.closest("a[href]");
  if(a&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();leave(a.href)}
});

// Calendar
let events=[],offset=0;
const day=d=>d.toDateString();
const start=e=>new Date(e.start.dateTime||e.start.date+"T00:00");
const label=e=>{
  const d=start(e),date=day(d)===day(new Date())?"Today":d.toLocaleDateString([],{weekday:"short",day:"numeric",month:"short"});
  return `${date}, ${e.start.dateTime?d.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):"all day"}: ${e.summary||"Untitled"}`;
};
function month(){
  const now=new Date(),first=new Date(now.getFullYear(),now.getMonth()+offset,1);
  $("month").textContent=first.toLocaleDateString([],{month:"long",year:"numeric"});
  const cells=["S","M","T","W","T","F","S"].concat(Array(first.getDay()).fill(""));
  const days=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
  for(let i=1;i<=days;i++)cells.push(i);
  $("grid").replaceChildren(...cells.map(c=>{
    const el=document.createElement("span");el.textContent=c;
    if(typeof c==="number"){
      const k=day(new Date(first.getFullYear(),first.getMonth(),c));
      if(k===day(now))el.className="today";else if(events.some(e=>day(start(e))===k))el.className="has";
    }
    return el;
  }));
}
let greeted=false;
function info(){
  if(!greeted)return;
  const top=document.createElement("div");
  top.textContent=new Date().toLocaleDateString([],{weekday:"long",day:"numeric",month:"long"});
  $("greet").replaceChildren(top,...events.slice(0,3).map(e=>{const s=document.createElement("small");s.textContent=label(e);return s}));
  $("greet").classList.add("info"); // add only: replacing the classes would un-hide a removed widget
}
$("greet").addEventListener("animationend",()=>{if(!greeted){greeted=true;info()}});
function show(){
  $("events").replaceChildren(...(events.length?events.slice(0,6).map(label):["No upcoming events"]).map(t=>{const li=document.createElement("li");li.textContent=t;return li}));
  month();info();
}
$("back").onclick=()=>{offset--;month()};
$("fwd").onclick=()=>{offset++;month()};

// Reads the calendar's secret iCal address. Times with a named time zone are treated as this device's time.
const unesc=t=>t.replace(/\\n/gi," ").replace(/\\([,;\\])/g,"$1");
function when(v){
  const [,y,m,d,h,mi,s,z]=v.match(/(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?/);
  const a=[+y,m-1,+d,+(h||0),+(mi||0),+(s||0)];
  return {d:z?new Date(Date.UTC(...a)):new Date(...a),allDay:!h};
}
function parse(text){
  const out=[];let e=null,depth=0;
  for(const line of text.replace(/\r?\n[ \t]/g,"").split(/\r?\n/)){
    if(line==="BEGIN:VEVENT"){e={ex:[]};continue}
    if(!e)continue;
    if(line.startsWith("BEGIN:")){depth++;continue}
    if(line.startsWith("END:")&&depth){depth--;continue}
    if(line==="END:VEVENT"){if(e.DTSTART)out.push(e);e=null;continue}
    if(depth)continue;
    const i=line.indexOf(":"),key=line.slice(0,i).split(";")[0],val=line.slice(i+1);
    if(key==="EXDATE")e.ex.push(...val.split(",").map(v=>+when(v).d));else e[key]=val;
  }
  return out;
}
const DAYS=["SU","MO","TU","WE","TH","FR","SA"];
const midnight=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate());
function starts(e,until){
  const first=when(e.DTSTART).d;
  if(!e.RRULE)return [first];
  const r=Object.fromEntries(e.RRULE.split(";").map(p=>p.split("=")));
  const gap=+r.INTERVAL||1,stop=r.UNTIL?when(r.UNTIL).d:until,by=r.BYDAY&&r.BYDAY.split(",");
  const out=[];let count=0;
  for(const c=new Date(first);c<=until&&c<=new Date(+stop+(r.UNTIL&&r.UNTIL.length===8?864e5-1:0));c.setDate(c.getDate()+1)){
    const days=Math.round((midnight(c)-midnight(first))/864e5);
    const months=(c.getFullYear()-first.getFullYear())*12+c.getMonth()-first.getMonth();
    const onDay=()=>by.some(b=>{
      const n=parseInt(b)||0;
      if(DAYS[c.getDay()]!==b.slice(-2))return false;
      if(!n)return true;
      const last=new Date(c.getFullYear(),c.getMonth()+1,0).getDate();
      return n>0?Math.ceil(c.getDate()/7)===n:Math.ceil((last-c.getDate()+1)/7)===-n;
    });
    const dom=()=>by?onDay():c.getDate()===(+r.BYMONTHDAY||first.getDate());
    let hit=false;
    if(r.FREQ==="DAILY")hit=days%gap===0&&(!by||onDay());
    if(r.FREQ==="WEEKLY")hit=Math.floor((days+(first.getDay()+6)%7)/7)%gap===0&&(by?onDay():c.getDay()===first.getDay());
    if(r.FREQ==="MONTHLY")hit=months%gap===0&&dom();
    if(r.FREQ==="YEARLY")hit=c.getMonth()===first.getMonth()&&(c.getFullYear()-first.getFullYear())%gap===0&&dom();
    if(hit){out.push(new Date(c));if(r.COUNT&&++count>=+r.COUNT)break}
  }
  return out;
}
function upcoming(text){
  const all=parse(text),now=new Date(),until=new Date(+now+400*864e5),list=[];
  const moved=new Set(all.filter(e=>e["RECURRENCE-ID"]).map(e=>e.UID+"|"+ +when(e["RECURRENCE-ID"]).d));
  for(const e of all){
    if(e.STATUS==="CANCELLED")continue;
    const s=when(e.DTSTART),len=e.DTEND?when(e.DTEND).d-s.d:(s.allDay?864e5:0);
    for(const d of starts(e,until)){
      if(+d+len<=+now||e.ex.includes(+d)||(e.RRULE&&moved.has(e.UID+"|"+ +d)))continue;
      const date=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
      list.push({at:d,summary:unesc(e.SUMMARY||""),start:s.allDay?{date}:{dateTime:d.toISOString()}});
    }
  }
  return list.sort((a,b)=>a.at-b.at);
}
async function load(){
  const {ics}=await store.get("ics");
  if(!ics)return;
  try{
    const r=await fetch(ics,{cache:"no-store"});
    if(!r.ok)throw Error("Google error "+r.status);
    const text=await r.text();
    if(!text.includes("BEGIN:VCALENDAR"))throw Error("That isn't a calendar address");
    events=upcoming(text);$("gsetup").hidden=true;show();
  }catch(e){$("gsetup").hidden=false;$("guri").textContent="Couldn't load your calendar: "+e.message}
}
$("gconnect").onclick=async()=>{
  const ics=$("gid").value.trim();
  if(!ics.startsWith("https://calendar.google.com/calendar/ical/")){$("guri").textContent="Paste the secret address in iCal format";return}
  await store.set({ics});$("gid").value="";load();
};
month();load();setInterval(load,300000);

// Full screen switch: on means windowed
let windowed=false;
const view=()=>{$("mode").ariaChecked=windowed;chrome.windows.update(chrome.windows.WINDOW_ID_CURRENT,{state:windowed?"maximized":"fullscreen"}).catch(()=>{})};
store.get("windowed").then(s=>{windowed=!!s.windowed;view()});
$("mode").onclick=()=>{windowed=!windowed;store.set({windowed});view()};

// Search suggestions
let typed="",pick=-1;
const hide=()=>{$("sugg").hidden=true;$("sugg").classList.remove("recent");$("sugg").style.maxHeight="";pick=-1};
const isRecent=()=>$("sugg").classList.contains("recent");
const make=(tag,props)=>Object.assign(document.createElement(tag),props);
function showRecent(){
  if($("q").value.trim())return;
  hide();if(!recent.length)return;
  const rows=recent.map(({q},i)=>{
    const li=make("li"),go=make("button",{type:"button",className:"go",title:"Web search: "+q});
    go.innerHTML='<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-5-5"/></svg>';
    go.append(make("span",{textContent:q}));go.onclick=()=>search(q);
    const rm=make("button",{type:"button",className:"rm",textContent:"×",ariaLabel:"Remove "+q+" from history"});
    rm.onclick=async()=>{$("q").focus();await editRecent(list=>list.filter((_,n)=>n!==i));showRecent()};
    li.append(go,rm);return li;
  });
  const clear=make("li",{className:"clear"}),all=make("button",{type:"button",textContent:"Clear history"});
  all.onclick=async()=>{$("q").focus();await editRecent(()=>[]);hide()};
  clear.append(all);
  $("sugg").replaceChildren(...rows,clear);$("sugg").classList.add("recent");$("sugg").hidden=false;
  // fit between the search bar and the bottom of the screen (the bar may have been moved or resized)
  const bar=$("sw").getBoundingClientRect(),scale=bar.width/$("sw").offsetWidth||1;
  $("sugg").style.maxHeight=Math.max(80,(innerHeight-bar.bottom)/scale-12)+"px";
}
$("q").focus();
// Attached after the focus above, so a new tab doesn't open with the history showing
$("q").onfocus=$("q").onclick=showRecent;
store.get("searches").then(s=>recent=s.searches||[]);
chrome.storage.onChanged?.addListener(c=>{if(c.searches){recent=c.searches.newValue||[];if(isRecent())showRecent()}});
$("q").oninput=async()=>{
  const q=typed=$("q").value.trim();if(!q)return showRecent();
  try{
    const list=(await (await fetch("https://suggestqueries.google.com/complete/search?client=firefox&q="+encodeURIComponent(q))).json())[1];
    if(q!==typed)return;
    hide();$("sugg").hidden=!list.length;
    $("sugg").replaceChildren(...list.slice(0,6).map(t=>{const li=document.createElement("li");li.textContent=t;li.onmousedown=e=>{e.preventDefault();$("q").value=t;$("search").requestSubmit()};return li}));
  }catch{hide()}
};
$("q").onkeydown=e=>{
  const items=[...$("sugg").querySelectorAll("li:not(.clear)")];
  if(e.key==="Escape")return hide();
  if(e.key==="ArrowDown"&&$("sugg").hidden&&!$("q").value.trim()){e.preventDefault();return showRecent()}
  if(e.key==="Enter"&&isRecent()&&pick>=0){e.preventDefault();return items[pick].firstChild.click()}
  if($("sugg").hidden||!["ArrowDown","ArrowUp"].includes(e.key))return;
  e.preventDefault();pick=(pick+(e.key==="ArrowDown"?1:pick<0?0:-1)+items.length)%items.length;
  items.forEach((li,i)=>li.className=i===pick?"on":"");items[pick].scrollIntoView({block:"nearest"});if(!isRecent())$("q").value=items[pick].textContent;
};
$("sugg").onmousedown=e=>e.preventDefault(); // keep the cursor in the search box
$("sw").addEventListener("focusout",e=>{if(!$("sw").contains(e.relatedTarget))hide()});
$("sw").addEventListener("keydown",e=>{if(e.key!=="Escape")return;const image=!$("lens").hidden;closeImage();if(image||e.target!==$("q")){$("q").focus();hide()}});
document.addEventListener("pointerdown",e=>{if(!e.target.closest("#sw"))hide()});

// Pomodoro: one timer, shown by both the full view and the mini widget. Time comes from the end timestamp.
let p={on:false,phase:"work",work:1500,brk:300,total:1500,left:1500,end:0},audio;
const keep=()=>store.set({p});
function chime(){
  audio=audio||new AudioContext();audio.resume();
  [659,784,1047].forEach((f,i)=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.35;o.frequency.value=f;g.gain.setValueAtTime(.25,t);g.gain.exponentialRampToValueAtTime(.001,t+1.4);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+1.5)});
}
const phaseTo=name=>{p.phase=name;p.total=p.left=name==="work"?p.work:p.brk;p.end=0};
function paint(){
  if(p.end){p.left=Math.max(0,Math.ceil((p.end-Date.now())/1000));if(!p.left){chime();phaseTo(p.phase==="work"?"brk":"work");keep()}}
  if(document.hidden)return;
  const done=1-p.left/p.total,time=`${Math.floor(p.left/60)}:${String(p.left%60).padStart(2,"0")}`,name=p.phase==="work"?"Work":"Break",go=p.end?"Pause":"Start";
  for(const [id,text] of [["ptime",time],["mtime",time],["phase",name],["mphase",name],["pgo",go],["mgo",go]])if($(id).textContent!==text)$(id).textContent=text;
  $("arc").style.strokeDashoffset=done*100;
  $("arc").style.stroke=`rgb(${255-done*115},${225*(1-done)},${200*(1-done)**2})`;
  $("mfill").style.transform=`scaleX(${done})`;
  for(const [id,v] of [["pmins",p.total],["mwork",p.work],["mbrk",p.brk]])if(document.activeElement!==$(id))$(id).value=v/60;
  $("pomo").hidden=!p.on;document.body.classList.toggle("pomo",p.on);
}
function setLength(key,value){
  const sec=Math.round(Math.min(180,Math.max(1,+value||(key==="work"?25:5)))*60);
  if(p[key]===sec)return;
  p[key]=sec;if(p.phase===key)phaseTo(key); // changing the other phase leaves a running timer alone
  keep();paint();
}
const toggle=()=>{
  audio=audio||new AudioContext();
  if(p.end){p.left=Math.max(1,Math.ceil((p.end-Date.now())/1000));p.end=0}else p.end=Date.now()+p.left*1000;
  keep();paint();
};
const reset=()=>{p.end=0;p.left=p.total;keep();paint()};
$("pbtn").onclick=()=>{p.on=!p.on;keep();paint()};
$("pmins").onchange=()=>setLength(p.phase,$("pmins").value);
$("mwork").onchange=()=>setLength("work",$("mwork").value);
$("mbrk").onchange=()=>setLength("brk",$("mbrk").value);
$("pgo").onclick=$("mgo").onclick=toggle;
$("preset").onclick=$("mreset").onclick=reset;
const restore=saved=>{if(saved)p={phase:"work",brk:300,work:saved.total||1500,...saved};paint()};
store.get("p").then(s=>restore(s.p));
chrome.storage.onChanged?.addListener(c=>{if(c.p)restore(c.p.newValue)}); // other open tabs
document.addEventListener("visibilitychange",paint);
setInterval(paint,250);
// Custom wallpaper, shrunk so it fits in storage
const wall=src=>{animateWall(src||chrome.runtime.getURL("wallpaper.jpg"));$("wreset").hidden=!src};
savedWall.then(wall);
$("edit").onclick=()=>$("file").click();
$("file").onchange=async()=>{
  const f=$("file").files[0];if(!f)return;
  try{
    const img=await createImageBitmap(f),k=Math.min(1,2560/img.width),c=document.createElement("canvas");
    c.width=img.width*k;c.height=img.height*k;c.getContext("2d").drawImage(img,0,0,c.width,c.height);
    const src=c.toDataURL("image/jpeg",.85);await store.set({wall:src});wall(src);
  }catch{alert("That image couldn't be used. Try a JPG or PNG.")}
  $("file").value="";
};
$("wreset").onclick=()=>{store.set({wall:""});wall("")};

// Settings window (settings.js) and 24-hour clock
const menu=open=>window.settingsApp?.(open);
document.addEventListener("pointerdown",e=>{if(!e.target.closest("#drawer,.set,#homeset"))menu(false)});
document.addEventListener("keydown",e=>{if(e.key==="Escape")menu(false)});
const hours=()=>{$("h24").ariaChecked=h24;$("h24").textContent="24-hour clock: "+(h24?"On":"Off");clock()};
bootWait.push(store.get("h24").then(s=>{h24=!!s.h24;hours()}));
$("h24").onclick=()=>{h24=!h24;store.set({h24});hours()};

// Hold a shortcut and drag to move it. The + button isn't a tile, so it always stays last.
function reorder(e,box){
  if(e.button||e.target.closest(".x"))return;
  const x0=e.clientX,y0=e.clientY;let going=false;
  const move=m=>{
    if(!going){
      if(Math.hypot(m.clientX-x0,m.clientY-y0)<6)return;
      going=true;box.classList.add("lifted");$("dock").classList.add("hold");
    }
    const over=document.elementFromPoint(m.clientX,m.clientY)?.closest("#apps .tile");
    if(!over||over===box)return;
    const tiles=[...$("apps").querySelectorAll(".tile")];
    $("apps").insertBefore(box,tiles.indexOf(box)<tiles.indexOf(over)?over.nextSibling:over);
  };
  const up=()=>{
    removeEventListener("pointermove",move);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);
    if(!going)return; // a simple click still opens the shortcut
    const stop=c=>{c.stopPropagation();c.preventDefault()};
    addEventListener("click",stop,true);setTimeout(()=>removeEventListener("click",stop,true));
    $("dock").classList.remove("hold");
    links=[...$("apps").querySelectorAll(".tile")].map(t=>t.link);store.set({links});apps();
  };
  addEventListener("pointermove",move);addEventListener("pointerup",up);addEventListener("pointercancel",up);
}

// Keep half-typed tasks, and keep other open tabs' to-do lists in step
store.get("draft").then(s=>$("task").value=s.draft||"");
$("task").addEventListener("input",()=>store.set({draft:$("task").value}));
$("add").addEventListener("submit",()=>store.set({draft:$("task").value}));
chrome.storage.onChanged?.addListener(c=>{if(c.todos){todos=c.todos.newValue||[];draw()}});
