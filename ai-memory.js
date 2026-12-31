// Long-term memory for the pet. Compact facts live in chrome.storage.local ("petMemory"),
// conversations in IndexedDB. Both stay on this device and are read only when needed.
(()=>{
const box=chrome.storage.local,uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const SECRET=/AIza[\w-]{20,}|AQ\.[\w-]{20,}|\bsk-[\w-]{16,}|\bgh[pousr]_\w{20,}|\b(?:\d[ -]?){13,19}\b|\b(pass\s?word|passcode|passphrase|pin|api[ _-]?key|secret|token|otp|cvv)\b(\s+code)?\s*(is|:|=)\s*\S+/gi;
const SENSITIVE=/diagnos|disabilit|depress|anxiety|adhd|autis|medication|allerg|therap|pregnan|health|religio|muslim|christian|hindu|buddhis|jewish|gay\b|lesbian|bisexual|transgender|sexual|politic|votes? for|salary|debt|income|arrest|court|home address|lives at|phone number|passport|nric|ethnic|race\b/i;
const redact=t=>t.replace(SECRET,"[secret removed]");
const hasSecret=t=>redact(t)!==t;
const TYPES=["preference","project","goal","detail"];
const load=async()=>({enabled:true,items:[],...(await box.get("petMemory")).petMemory});
const save=m=>box.set({petMemory:m});
async function change(fn){const m=await load();fn(m);await save(m);return m}
const clean=t=>String(t||"").toLowerCase().replace(/\s+/g," ").trim();

function commit(items,a){
  const item={id:uid(),type:TYPES.includes(a.type)?a.type:"detail",text:a.text.trim().slice(0,200),updated:Date.now()};
  const old=items.find(i=>i.id===a.replaces)||items.find(i=>clean(i.text)===clean(item.text));
  if(old)Object.assign(old,item,{id:old.id});else items.push(item);
  if(items.length>200)items.sort((a,b)=>a.updated-b.updated).shift();
}
// Changes suggested by Gemini are accepted only if they quote what the user actually typed
async function apply(ops,said){
  const quoted=o=>o&&clean(o.quote).length>2&&clean(said).includes(clean(o.quote)),ask=[];let saved=0;
  if(!(await load()).enabled)return{saved,ask};
  await change(m=>{
    for(const r of ops.remove||[])if(quoted(r)){const n=m.items.length;m.items=m.items.filter(i=>i.id!==r.id);saved+=n-m.items.length}
    for(const a of ops.add||[]){
      if(!quoted(a)||typeof a.text!=="string"||!a.text.trim()||hasSecret(a.text)||hasSecret(a.quote))continue;
      if(a.sensitive||SENSITIVE.test(a.text))ask.push(a);else{commit(m.items,a);saved++}
    }
  });
  return{saved,ask};
}

// Conversations
const db=(mode,run)=>new Promise((done,fail)=>{
  const open=indexedDB.open("chromify-chats",1);
  open.onupgradeneeded=()=>open.result.createObjectStore("c",{keyPath:"id"});
  open.onerror=()=>fail(open.error);
  open.onsuccess=()=>{const tx=open.result.transaction("c",mode),r=run(tx.objectStore("c"));
    tx.oncomplete=()=>{open.result.close();done(r.result)};tx.onerror=tx.onabort=()=>{open.result.close();fail(tx.error)}};
});
const chats={
  list:async()=>(await db("readonly",s=>s.getAll())).sort((a,b)=>b.updated-a.updated),
  async put(c){
    await db("readwrite",s=>s.put({...c,messages:c.messages.slice(-200).map(m=>({...m,text:redact(m.text)}))}));
    for(const old of (await this.list()).slice(200))await this.del(old.id);
  },
  del:id=>db("readwrite",s=>s.delete(id)),
  clear:()=>db("readwrite",s=>s.clear())
};

// Retrieval: simple word matching, so no extra requests
const STOP=new Set("the and for are was were you your with that this what how can about have has did does from they them will would should could please tell just like want need know some any our out not but into when where which who why its i'm it's me my we us is".split(" "));
const words=t=>new Set((clean(t).match(/[\p{L}\p{N}']{3,}/gu)||[]).filter(w=>!STOP.has(w)).map(w=>w.replace(/(?<=\w{3})s$/,"")));
const overlap=(q,t)=>{let n=0;for(const w of words(t))if(q.has(w))n++;return n};
async function recall(query,previous,currentId){
  const m=await load();if(!m.enabled)return "";
  const q=words(query+" "+previous),all=/remember|about me|know about me|recall/i.test(query),past=/last time|yesterday|earlier|before|we (were )?(talk|discuss|work)|previous/i.test(query);
  const scored=m.items.map(i=>[overlap(q,i.text),i]).sort((a,b)=>b[0]-a[0]||b[1].updated-a[1].updated);
  const picked=new Set(all?scored.slice(0,30).map(s=>s[1]):[...scored.filter(s=>s[0]).slice(0,8),...scored.filter(s=>s[1].type==="preference").slice(0,4)].map(s=>s[1]));
  const found=[],others=(await chats.list().catch(()=>[])).filter(c=>c.id!==currentId);
  others.forEach(c=>c.messages.forEach((x,i)=>{
    if(x.role!=="user")return;
    const reply=c.messages[i+1],answer=reply&&!reply.g?reply.text:""; // live-search answers are never reused
    const score=overlap(q,x.text+" "+answer);
    if(score>=(past||q.size<3?1:2))found.push({score,c,text:`User: ${x.text.slice(0,200)}\n  You: ${answer.slice(0,250)}`});
  }));
  found.sort((a,b)=>b.score-a.score||b.c.updated-a.c.updated);
  if(!found.length&&past&&others[0])found.push({c:others[0],text:others[0].messages.slice(-4).filter(x=>!x.g).map(x=>(x.role==="user"?"User: ":"You: ")+x.text.slice(0,200)).join("\n  ")});
  let out="";
  if(picked.size)out+="Saved memories (the user told you these):\n"+[...picked].map(i=>`- [${i.id}] (${i.type}) ${i.text}`).join("\n");
  if(found.length)out+="\nExcerpts from older chats (may be outdated, so say if you're unsure):\n"+found.slice(0,3).map(f=>`- ${new Date(f.c.updated).toDateString()}: ${f.text}`).join("\n");
  return out;
}

// Backup file
async function exportData(){
  const m=await load();
  return{app:"chromify-pet",version:1,enabled:m.enabled,memories:m.items,
    chats:(await chats.list()).map(c=>({...c,messages:c.messages.map(x=>x.g?{...x,text:"(live search answer, not included in backups)"}:x)}))};
}
async function importData(data){
  if(data?.app!=="chromify-pet"||!Array.isArray(data.memories))throw Error("That isn't a Chromify memory backup.");
  let count=0;
  await change(m=>{for(const i of data.memories)if(typeof i?.text==="string"&&i.text.trim()&&!hasSecret(i.text)){commit(m.items,{...i,replaces:i.id});count++}});
  const have=new Map((await chats.list()).map(c=>[c.id,c.updated]));
  for(const c of data.chats||[])
    if(typeof c?.id==="string"&&Array.isArray(c.messages)&&c.messages.every(x=>typeof x?.text==="string"&&(x.role==="user"||x.role==="model"))&&!(have.get(c.id)>=c.updated))
      await chats.put({id:c.id,title:String(c.title||"Chat").slice(0,60),updated:+c.updated||Date.now(),messages:c.messages});
  return count;
}
window.petMemory={load,change,apply,commit,chats,recall,redact,exportData,importData,uid};
})();
