(()=>{
let notes=[],next=2;
const save=()=>store.set({notes,noteNext:next});
// first place (from the default corner at 14,200) that doesn't cover another widget
function freeSpot(){
  const used=[...document.querySelectorAll(".wid")].map(e=>e.getBoundingClientRect()).filter(r=>r.width);
  for(let x=14;x+230<=innerWidth;x+=40)for(let y=64;y+190<=innerHeight;y+=40)
    if(!used.some(r=>x<r.right&&x+230>r.left&&y<r.bottom&&y+190>r.top))return [x-14,y-200];
  const k=notes.length%6*28;return [k,k]; // screen is full: cascade
}
function show(n){
  const s=document.createElement("section");s.id="w"+n.id;s.className="card note";
  s.innerHTML='<header><b></b><button class="add" aria-label="Add another note">+</button><button class="del" aria-label="Delete note">×</button></header><textarea placeholder="Write something…"></textarea>';
  const name=n.id==="note"?"Sticky note":"Sticky note "+n.id.slice(4);
  s.querySelector("b").textContent=name;
  const t=s.querySelector("textarea"),del=s.querySelector(".del");t.value=n.text;
  t.oninput=()=>{n.text=t.value;save()};
  s.querySelector(".add").onclick=()=>{
    const fresh={id:"note"+next++,text:"",gap:freeSpot()};notes.push(fresh);save();show(fresh);window.layout.show(fresh.id);
  };
  del.onclick=()=>{
    if(window.layout.locked(n.id)){del.textContent="🔒";setTimeout(()=>del.textContent="×",900);return}
    if(n.id==="note")return window.layout.hide(n.id); // the first note is only hidden, so + can bring it back
    if(n.text.trim()&&del.textContent!=="Delete?"){del.textContent="Delete?";setTimeout(()=>del.textContent="×",3000);return}
    notes=notes.filter(x=>x!==n);save();window.layout.drop(n.id);s.remove();
  };
  if(Array.isArray(n.gap))s.style.margin=`${n.gap[1]}px 0 0 ${n.gap[0]}px`;
  document.body.append(s);window.layout.add(n.id,name);
}
store.get(["notes","noteNext","note"]).then(s=>{
  notes=s.notes||[{id:"note",text:s.note||""}];next=s.noteNext||2;notes.forEach(show);
});
})();
