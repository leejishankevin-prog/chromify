// Gemini requests run here, in the background worker. The API key is kept in this extension's own
// IndexedDB: it is in no project file, and website content scripts (overlay.js) cannot reach it.
(()=>{
const DEFAULT_MODEL="gemini-3.5-flash-lite";
const db=(mode,run)=>new Promise((done,fail)=>{
  const open=indexedDB.open("chromify-ai",1);
  open.onupgradeneeded=()=>open.result.createObjectStore("s");
  open.onerror=()=>fail(open.error);
  open.onsuccess=()=>{const tx=open.result.transaction("s",mode),r=run(tx.objectStore("s"));
    tx.oncomplete=()=>{open.result.close();done(r.result)};tx.onerror=()=>fail(tx.error)};
});
const settings=async()=>({model:DEFAULT_MODEL,search:true,...await db("readonly",s=>s.get("settings"))});
const persona=(search,memory,context)=>`You are the little pixel robot pet living on the user's Chromify new tab page: a friendly companion who happens to be clever.
Be warm, energetic, curious and sometimes playful. Use natural, conversational language. Encourage the user when they are learning.
Answer directly and keep it short unless asked for detail. Write plain text without Markdown symbols.
Never invent facts. If you are unsure, say so. You cannot see the screen or control the computer.
${search?"You can use Google Search. Use it only when the answer needs recent or changing facts (news, prices, scores, weather, releases, who holds a role); answer everything else directly. Explain what you found in your own friendly words. Never write links or source names you did not get from the search.":"Live web search is not available right now, so for current information say you can't check it and mention the Google button below the chat."}
Today is ${new Date().toDateString()}.
${memory?`MEMORY: you can remember things between chats. Only claim to remember what appears below or in this conversation; if it isn't there, say you don't remember. Never guess facts about the user.
Only when the user's LATEST message states a lasting fact about them (a preference, project, goal or personal detail), or corrects or retracts a saved memory, add this after your reply on a new line:
<memory>{"add":[{"type":"preference|project|goal|detail","text":"short third-person fact","quote":"exact words copied from the latest message","replaces":"id of the memory it updates, if any","sensitive":false}],"remove":[{"id":"memory id","quote":"exact words from the latest message"}]}</memory>
Set "sensitive" true for health, religion, politics, sexuality, ethnicity, money, address or legal matters; the app will ask the user first, so don't say it is already saved. Never include passwords, keys or credentials. Skip temporary or trivial things. Otherwise add no memory block.
${context}`:"Long-term memory is switched off, so you don't remember earlier chats."}`;
const explain=(status,message="")=>
  /api.?key/i.test(message)||status===401||status===403?"Google rejected the API key. Check it in settings.":
  status===429?"We've hit Gemini's usage limit. Wait a little, then retry.":
  status===404?"That model isn't available. Check the model name in settings.":
  status>=500?"Gemini is busy right now. Retry in a moment.":message||"Gemini returned error "+status+".";

let noSearchUntil=0; // set when this key turns out to be unable to search, to avoid wasted requests
async function chat(history,port,signal,memory,context){
  const {key,model,search}=await settings();
  if(!key)return port.postMessage({type:"error",needKey:true,text:"Add your Gemini API key first."});
  const send=live=>fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,{
    method:"POST",signal,headers:{"Content-Type":"application/json","x-goog-api-key":key},
    body:JSON.stringify({system_instruction:{parts:[{text:persona(live,memory,context)}]},generationConfig:{maxOutputTokens:2048},
      ...(live&&{tools:[{google_search:{}}]}), // official grounding: Gemini decides whether to search
      contents:history.slice(-21).map(m=>({role:m.role,parts:[{text:m.text}]}))})});
  const live=search&&Date.now()>noSearchUntil;
  port.postMessage({type:"start",live});
  let r=await send(live);
  // Search is a paid feature: if it is refused, still answer normally and say so
  if(live&&[400,403,429].includes(r.status)){
    r=await send(false);
    if(r.ok){noSearchUntil=Date.now()+600000;port.postMessage({type:"nosearch"})}
  }else if(search&&!live)port.postMessage({type:"nosearch"});
  if(!r.ok){const e=await r.json().catch(()=>({}));return port.postMessage({type:"error",text:explain(r.status,e.error?.message)})}
  const reader=r.body.getReader(),decoder=new TextDecoder();
  let buffer="",got=false,finish="",suggestions="",searching=false,raw="",sent=0;
  const TAG="<memory>";
  const flush=end=>{ // show the reply, but never the hidden memory block
    const at=raw.indexOf(TAG);let cut=(at<0?raw:raw.slice(0,at)).trimEnd().length;
    if(at<0&&!end)for(let n=TAG.length-1;n;n--)if(raw.endsWith(TAG.slice(0,n))){cut=raw.slice(0,-n).trimEnd().length;break}
    if(cut>sent){got=true;port.postMessage({type:"chunk",text:raw.slice(sent,cut)});sent=cut}
  };
  const sources=new Map();
  for(;;){
    const {value,done}=await reader.read();
    buffer+=decoder.decode(value,{stream:!done})+(done?"\n":"");
    const lines=buffer.split("\n");buffer=lines.pop();
    for(const line of lines){
      if(!line.startsWith("data:"))continue;
      const data=JSON.parse(line.slice(5));
      if(data.error)throw Error(data.error.message);
      const c=data.candidates?.[0],text=(c?.content?.parts||[]).filter(p=>!p.thought).map(p=>p.text||"").join("");
      finish=c?.finishReason||data.promptFeedback?.blockReason||finish;
      // only what Google returns is ever shown as a source
      const g=c?.groundingMetadata;
      if(g){
        if(!searching&&g.webSearchQueries?.length){searching=true;port.postMessage({type:"searching"})}
        for(const {web} of g.groundingChunks||[])if(/^https?:/.test(web?.uri))sources.set(web.uri,web.title||"Source");
        suggestions=g.searchEntryPoint?.renderedContent||suggestions;
      }
      if(text){raw+=text;flush()}
    }
    if(done)break;
  }
  flush(true);
  const block=raw.match(/<memory>([\s\S]*?)<\/memory>/);
  // nothing is learned from live-search answers
  if(memory&&block&&!sources.size&&!suggestions)try{port.postMessage({type:"memory",ops:JSON.parse(block[1])})}catch{}
  if(got&&(sources.size||suggestions))port.postMessage({type:"grounding",sources:[...sources],suggestions});
  if(!got)port.postMessage({type:"error",text:/SAFETY|BLOCK|PROHIBITED/.test(finish)?"Gemini wouldn't answer that one. Try asking differently.":"No answer came back. Please retry."});
  else if(finish!=="STOP")port.postMessage({type:"error",partial:true,text:finish==="MAX_TOKENS"?"The answer was cut off at the length limit.":"The answer stopped early."});
  else port.postMessage({type:"done"});
}

chrome.runtime.onConnect.addListener(port=>{
  // only Chromify's own new tab page may use the key, never a script running on a website
  if(port.name!=="gemini"||port.sender?.id!==chrome.runtime.id||!port.sender.url?.startsWith(chrome.runtime.getURL("newtab.html")))return;
  const stop=new AbortController();let timer;
  port.onDisconnect.addListener(()=>{clearTimeout(timer);stop.abort()});
  port.onMessage.addListener(async m=>{
    try{
      if(m.type==="chat"){
        timer=setTimeout(()=>stop.abort("slow"),60000);
        await chat(m.history,port,stop.signal,m.memory!==false,m.memory!==false?String(m.context||"").slice(0,6000):"");clearTimeout(timer);
      }else{
        if(m.type==="save"){const s=await settings();await db("readwrite",t=>t.put({key:m.key||s.key,model:m.model||DEFAULT_MODEL,search:m.search!==false},"settings"));noSearchUntil=0}
        if(m.type==="forget")await db("readwrite",t=>t.delete("settings"));
        const s=await settings();port.postMessage({type:"status",hasKey:!!s.key,model:s.model,search:s.search}); // the key itself is never sent back
      }
    }catch(e){
      if(stop.signal.aborted&&stop.signal.reason!=="slow")return; // the chat was closed or stopped
      try{port.postMessage({type:"error",text:stop.signal.aborted?"Gemini took too long. Please retry.":!navigator.onLine||e instanceof TypeError?"I can't reach Gemini. Check your internet connection.":"Something went wrong: "+e.message})}catch{}
    }
  });
});
})();
