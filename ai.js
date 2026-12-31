// Chat window for the pet. Conversations are saved on this device by ai-memory.js.
(()=>{
const box=document.body.appendChild(Object.assign(document.createElement("section"),{id:"aichat",hidden:true}));
box.setAttribute("aria-label","Chat with your pet");
box.innerHTML=`<header><b>Pixel pal</b><button type="button" id="ainew" title="New chat" aria-label="New chat">＋</button><button type="button" id="aihist" title="Past chats" aria-label="Past chats">🕘</button><button type="button" id="aimem" title="Memory" aria-label="Memory">🧠</button><button type="button" id="aigear" aria-label="Gemini settings">⚙</button><button type="button" id="aibig" title="Expand" aria-label="Expand chat" aria-expanded="false">⤢</button><button type="button" id="aimin" aria-label="Minimise chat">–</button></header>
<div id="ailog" role="log" aria-live="polite"></div>
<div id="aipanel" hidden></div>
<div id="aiset" hidden><label>Gemini API key<input id="aikey" type="password" autocomplete="off" spellcheck="false"></label><label>Model<input id="aimodel" spellcheck="false"></label><label class="row"><input id="ailive" type="checkbox" checked>Live web search (needs billing)</label>
<small>Get a key at aistudio.google.com/apikey (18+). It is stored only in this browser. On the free tier Google may use your chats to improve its products, so don't share private details.</small>
<div><button type="button" id="aisave">Save</button><button type="button" id="aiforget">Remove key</button></div></div>
<footer><textarea id="aiin" rows="1" placeholder="Ask me anything…" aria-label="Message"></textarea><button type="button" id="aisend">Send</button><button type="button" id="aigoogle" title="Search Google for webpages">Google</button></footer>`;
const mem=window.petMemory,fresh=()=>({id:mem.uid(),title:"",updated:0,messages:[]});
const el=(tag,props,...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
let chat=fresh(),port=null,shownState="",happyT;
const pet=()=>window.petAI;
const react=s=>{shownState=s;pet().react(s)};
const bubble=(cls,text="")=>{const d=Object.assign(document.createElement("div"),{className:cls,textContent:text});$("ailog").append(d);down();return d};
const down=()=>$("ailog").scrollTop=$("ailog").scrollHeight;
const hello=()=>bubble("model","Hi! I'm so happy you stopped by. What are we figuring out today?");
// The chat sits beside the pet and is always fitted inside the window
let side="right",petRect=null;
function place(secs=0,rect){
  if(box.hidden)return;
  petRect=rect||$("petface").getBoundingClientRect();
  const p=petRect,vw=document.documentElement.clientWidth,vh=document.documentElement.clientHeight,m=8,gap=14,big=box.classList.contains("big");
  let w=Math.min(big?660:340,vw-2*m),h=Math.min(big?720:440,vh-2*m),x,y;
  const room={right:vw-p.right-gap-m,left:p.left-gap-m,above:p.top-gap-m,below:vh-p.bottom-gap-m};
  const fits=s=>s==="right"||s==="left"?room[s]>=w:room[s]>=Math.min(h,300);
  if(!(fits(side)&&(side==="right"||room.right<w))){ // keep the current side while it still fits, right preferred
    side=fits("right")?"right":fits("left")?"left":["above","below"].filter(fits).sort((a,b)=>room[b]-room[a])[0]
      ||(Math.max(room.right,room.left)>=260?(room.right>=room.left?"right":"left"):"over");
  }
  if(side==="right"||side==="left"){w=Math.min(w,room[side]);x=side==="right"?p.right+gap:p.left-gap-w;y=p.top+p.height/2-h/2}
  else if(side==="over"){x=(vw-w)/2;y=(vh-h)/2} // a very small window: use what there is
  else{h=Math.min(h,room[side]);x=p.left+p.width/2-w/2;y=side==="above"?p.top-gap-h:p.bottom+gap}
  const fit=(v,size,max)=>Math.max(m,Math.min(v,max-size-m));
  box.style.transition=secs?["translate","width","height"].map(k=>`${k} ${secs}s linear`).join():"none";
  Object.assign(box.style,{width:w+"px",height:h+"px",translate:`${Math.round(fit(x,w,vw))}px ${Math.round(fit(y,h,vh))}px`});
}
// the pet announces where it is heading, so one CSS transition follows it: no animation loop
document.addEventListener("petmove",e=>place(e.detail.secs,e.detail.rect));
let over=false,busyNow=false;
const holdPet=()=>pet().hold(!box.hidden&&(over||busyNow||!!$("aiin").value||$("ailog").hidden));
function open(){
  box.hidden=false;pet().chatting(true);if(!$("ailog").childElementCount)hello();place();holdPet();$("aiin").focus();
  if(!port)talk({type:"status"},m=>{$("aimodel").value=m.model;$("ailive").checked=m.search;if(!m.hasKey)settings(true)});
}
function close(){ // minimise: the conversation is kept
  if(waiting)stop();box.hidden=true;over=false;holdPet();pet().chatting(false);
}
function view(name){
  $("aiset").hidden=name!=="set";$("ailog").hidden=name!=="log";$("aipanel").hidden=name!=="hist"&&name!=="mem";
  $("aipanel").dataset.name=name;holdPet();
}
function settings(show){
  view(show?"set":"log");
  if(show){$("aikey").focus();if(!port)talk({type:"status"},m=>{$("aimodel").value=m.model;$("ailive").checked=m.search;$("aikey").placeholder=m.hasKey?"A key is saved. Paste to replace it":"Paste your key"})}
}
const toggle=(name,draw)=>{if($("aipanel").dataset.name===name&&!$("aipanel").hidden)return view("log");view(name);draw()};
function button(text,act,label=text){return el("button",{type:"button",textContent:text,title:label,ariaLabel:label,onclick:act})}
// Clear buttons ask for a second press instead of using a dialog
function confirmButton(text,act){const b=button(text,()=>{if(b.dataset.sure)return act();b.dataset.sure=1;b.textContent="Press again to confirm"});return b}
function showChat(c){
  chat=c;$("ailog").replaceChildren();noted=false;
  for(const m of c.messages){bubble(m.role,m.text);if(m.g){m.old=true;bubble("note","Answered with live search; sources aren't saved.")}}
  if(!c.messages.length)hello();view("log");down();
}
async function drawHistory(){
  const all=await mem.chats.list(),panel=$("aipanel");if(panel.dataset.name!=="hist")return;
  panel.replaceChildren(el("b",{textContent:"Past chats"}),...all.map(c=>el("div",{className:"item"},
    button(`${c.title} · ${new Date(c.updated).toLocaleDateString()}`,()=>{if(waiting)stop();showChat(c)}),
    button("×",async()=>{if(waiting&&c.id===chat.id)stop();await mem.chats.del(c.id);if(c.id===chat.id){showChat(fresh());view("hist")}drawHistory()},"Delete chat"))),
    all.length?confirmButton("Clear chat history",async()=>{if(waiting)stop();await mem.chats.clear();showChat(fresh())}):el("small",{textContent:"No saved chats yet."}));
}
async function drawMemory(status=""){
  const m=await mem.load(),panel=$("aipanel");if(panel.dataset.name!=="mem")return;
  const toggleBox=el("input",{type:"checkbox",id:"aimemon",checked:m.enabled,onchange:async()=>{await mem.change(x=>x.enabled=toggleBox.checked);drawMemory()}});
  const rows=m.items.slice().sort((a,b)=>b.updated-a.updated).map(i=>{
    const input=el("input",{value:i.text,ariaLabel:i.type+" memory",maxLength:200,onchange:async()=>{
      const text=mem.redact(input.value.trim());
      await mem.change(x=>{const t=x.items.find(y=>y.id===i.id);if(t&&text){t.text=text;t.updated=Date.now()}});drawMemory("Saved.")}});
    return el("div",{className:"item"},el("small",{textContent:i.type}),input,button("×",async()=>{await mem.change(x=>x.items=x.items.filter(y=>y.id!==i.id));drawMemory()},"Delete memory"));
  });
  const file=el("input",{type:"file",id:"aifile",accept:".json,application/json",hidden:true,onchange:async()=>{
    try{drawMemory(`Imported ${await mem.importData(JSON.parse(await file.files[0].text()))} memories and their chats.`)}catch(e){drawMemory(e.message||"Import failed.")}}});
  const download=async()=>{
    const a=el("a",{href:URL.createObjectURL(new Blob([JSON.stringify(await mem.exportData(),null,1)],{type:"application/json"})),download:`chromify-memory-${new Date().toISOString().slice(0,10)}.json`});
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  };
  panel.replaceChildren(el("label",{className:"row"},toggleBox,"Use and save memory"),...rows,
    rows.length?"":el("small",{textContent:"Nothing remembered yet. Tell me about a project or something you like."}),
    el("div",{className:"tools"},button("Export backup",download),button("Import",()=>file.click()),confirmButton("Clear memories",async()=>{await mem.change(x=>x.items=[]);drawMemory()})),
    file,el("small",{textContent:status}));
}
// one short-lived connection to the worker for each job
function talk(message,onReply){
  const p=chrome.runtime.connect({name:"gemini"});
  p.onMessage.addListener(m=>{if(["done","error","status"].includes(m.type)){if(port===p)port=null;p.disconnect()}onReply(m)});
  p.onDisconnect.addListener(()=>{if(port===p){port=null;onReply({type:"error",text:"The connection dropped. Please retry."})}});
  if(message.type==="chat")port=p;
  // (memory messages arrive on the same connection)
  p.postMessage(message);
}
// sources and Google's search suggestions, under the answer they belong to
function cite(reply,{sources,suggestions}){
  const box=Object.assign(document.createElement("div"),{className:"sources"});
  if(sources.length)box.append(Object.assign(document.createElement("small"),{textContent:"Sources"}));
  for(const [url,title] of sources.slice(0,8))box.append(Object.assign(document.createElement("a"),{href:url,textContent:title,target:"_blank",rel:"noopener"}));
  if(suggestions){ // Google's own markup, shown unchanged, in a shadow root so neither style affects the other
    const host=document.createElement("span"),root=host.attachShadow({mode:"open"});
    root.innerHTML=suggestions;root.querySelectorAll("a").forEach(a=>{a.target="_blank";a.rel="noopener"}); // keeps the chat open
    box.append(host);
  }
  reply.after(box);down();
}
let noted=false;
const busy=on=>{busyNow=on;$("aisend").textContent=on?"Stop":"Send";holdPet()};
let waiting=null;
function stop(){
  const p=port;port=null;p?.disconnect();clearTimeout(slowT);busy(false);react("idle");
  if(waiting){waiting.className="note";waiting.textContent="Stopped.";retryButton(waiting,waiting.question);waiting=null}
}
function retryButton(el,question){
  const b=Object.assign(document.createElement("button"),{type:"button",textContent:"Retry"});
  b.onclick=()=>{el.remove();ask(question,true)};el.append(" ",b);
}
let slowT=0;
async function ask(question,again){
  if(waiting)return;
  if(!again)bubble("user",question);
  const reply=bubble("model wait","Thinking");reply.question=question;waiting=reply;
  let answer="",grounded=false,ops=null;const here=chat;
  busy(true);react("thinking");
  const status=text=>{if(!answer)reply.textContent=text};
  // only the latest few messages go along; older chats are searched for what is relevant
  const recent=here.messages.slice(-10).map(x=>({role:x.role,text:x.g&&x.old?"(an earlier live search answer)":x.text.slice(0,4000)}));
  let memory=false,context="";
  try{
    memory=(await mem.load()).enabled;
    if(memory)context=await mem.recall(question,here.messages.filter(x=>x.role==="user").pop()?.text||"",here.id);
  }catch{} // a storage problem must not stop the chat
  if(waiting!==reply)return; // stopped meanwhile
  talk({type:"chat",history:[...recent,{role:"user",text:question}],memory,context},m=>{
    if(m.type==="start"){if(m.live)slowT=setTimeout(()=>status("Thinking, maybe checking the web"),2500);return}
    if(m.type==="searching"){clearTimeout(slowT);return status("Searching the web")}
    if(m.type==="nosearch"){
      if(!noted){noted=true;reply.before(Object.assign(document.createElement("div"),{className:"note",textContent:"Live search isn't available for your key right now (it needs billing turned on). Answering without it."}))}
      return;
    }
    if(m.type==="grounding"){grounded=true;return cite(reply,m)}
    if(m.type==="memory"){ops=m.ops;return}
    clearTimeout(slowT);
    if(m.type==="chunk"){
      if(!answer){react("listening");reply.classList.remove("wait")}else if(shownState!=="talking")react("talking");
      answer+=m.text;reply.textContent=answer;down();return;
    }
    busy(false);waiting=null;
    if(m.type==="done"||m.partial){
      here.messages.push({role:"user",text:question},{role:"model",text:answer,...(grounded&&{g:true})});
      here.title||=mem.redact(question).slice(0,60);here.updated=Date.now();
      mem.chats.put(here).catch(()=>bubble("note","I couldn't save this chat."));
      if(m.type==="done"&&ops&&!grounded)remember(ops,question);
    }
    if(m.type==="done"){react("happy");clearTimeout(happyT);happyT=setTimeout(()=>{if(!port)react("idle")},1500)}
    else{
      react("idle");
      const note=m.partial?bubble("note",m.text):Object.assign(reply,{className:"note",textContent:m.text});
      if(!m.partial)retryButton(note,question);
      if(m.needKey)settings(true);
      down();
    }
  });
}
async function remember(ops,said){
  const {saved,ask}=await mem.apply(ops,said);
  if(saved)bubble("note","Memory updated");
  for(const a of ask){
    const note=bubble("note",`Shall I remember this? "${a.text}" `);
    note.append(button("Save",async()=>{await mem.change(m=>{if(m.enabled)mem.commit(m.items,a)});note.textContent="Saved to memory"}),button("Don't save",()=>note.remove()));
    down();
  }
}
const send=()=>{
  const q=$("aiin").value.trim();if(!q||waiting)return;
  if(!$("aiset").hidden)settings(false);
  view("log");$("ailog").querySelectorAll(".note button").forEach(b=>b.remove()); // older retries are out of date
  $("aiin").value="";grow();ask(q);
};
const grow=()=>{const i=$("aiin");i.style.height="auto";i.style.height=Math.min(i.scrollHeight,96)+"px"};
$("aisend").onclick=()=>waiting?stop():send();
$("aiin").oninput=()=>{grow();holdPet()};
$("aiin").onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}};
$("aigoogle").onclick=()=>{
  const q=$("aiin").value.trim()||chat.messages.filter(m=>m.role==="user").pop()?.text||"";
  window.open("https://www.google.com/"+(q?"search?q="+encodeURIComponent(q):""),"_blank","noopener");
};
$("aimin").onclick=close;
$("aigear").onclick=()=>settings($("aiset").hidden);
$("ainew").onclick=()=>{if(waiting)stop();showChat(fresh());$("aiin").focus()};
$("aihist").onclick=()=>toggle("hist",drawHistory);
$("aimem").onclick=()=>toggle("mem",drawMemory);
$("aibig").onclick=()=>{
  const big=box.classList.toggle("big");$("aibig").ariaExpanded=big;$("aibig").textContent=big?"⤡":"⤢";
  $("aibig").title=$("aibig").ariaLabel=big?"Collapse chat":"Expand chat";place(.22);down();
};
box.onpointerenter=()=>{over=true;holdPet()};box.onpointerleave=()=>{over=false;holdPet()};
$("aisave").onclick=()=>talk({type:"save",key:$("aikey").value.trim(),model:$("aimodel").value.trim(),search:$("ailive").checked},m=>{
  $("aikey").value="";if(m.hasKey){settings(false);bubble("note","Saved. Ask me something!");$("aiin").focus()}
});
$("aiforget").onclick=()=>talk({type:"forget"},m=>{$("aikey").value="";$("aikey").placeholder="Key removed";$("aimodel").value=m.model});
box.addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();close();$("petface").focus()}});
document.addEventListener("petpoke",()=>{if(!document.body.classList.contains("editing"))box.hidden?open():close()});
addEventListener("resize",()=>place(),{passive:true}); // also fires when browser zoom changes
new MutationObserver(()=>place()).observe($("petw"),{attributeFilter:["style"]}); // dragged or resized
// removing the pet in Edit Layout closes its chat too
new MutationObserver(()=>{if(!box.hidden&&$("petw").classList.contains("w-off"))close()}).observe($("petw"),{attributeFilter:["class"]});
})();
