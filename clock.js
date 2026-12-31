(()=>{
const F={default:["Default","",0],stencil:["Stencil",'"Saira Stencil One",Impact,sans-serif',0],serif:["Serif",'"Cormorant Garamond",Georgia,serif',[300,600,300]],heavy:["Serif Heavy",'"Playfair Display",Georgia,serif',[600,900,800]],modern:["Modern",'Jost,system-ui,sans-serif',[200,600,300]],orbitron:["Orbitron",'"Orbitron",sans-serif',[400,900,600],96],manrope:["Manrope",'"Manrope",sans-serif',[200,800,500],126]};
// local font files, registered only once their style is chosen
const added=new Set();
function ensure(s){
  if(!F[s][3]||added.has(s))return;added.add(s);
  const face=new FontFace(F[s][0],`url(${F[s][0]}-VariableFont_wght.ttf)`,{weight:F[s][2][0]+" "+F[s][2][1]});
  document.fonts.add(face);
  return face.load().then(()=>dispatchEvent(new Event("resize")),()=>{$("fontnote").textContent=`Add ${F[s][0]}-VariableFont_wght.ttf to the extension folder to see ${F[s][0]}.`;added.delete(s);document.fonts.delete(face)});
}
for(const q of ["Saira+Stencil+One","Cormorant+Garamond:wght@300..600","Playfair+Display:wght@600..900","Jost:wght@200..600"]){
  const l=document.createElement("link");l.rel="stylesheet";l.href=`https://fonts.googleapis.com/css2?family=${q}&display=swap&text=0123456789%3AAPM%20`;document.head.append(l);
}
const base={style:"default",size:100,weight:400,spacing:0};
let saved={...base},draft={...base};
const out=document.head.appendChild(document.createElement("style"));
const look=c=>c.style==="default"?"":`font-family:${F[c.style][1]};font-weight:${F[c.style][2]?c.weight:400};`;
function apply(){
  const c=saved,k=c.size/100,plain=c.style==="default",base=F[c.style][3]||140;const font=ensure(c.style);
  const changed=!plain||c.size!==100||c.spacing;
  out.textContent=changed?`#clock{${look(c)}letter-spacing:${c.spacing}px;font-size:${(plain?144:base)*k}px;${plain?"":"transform:none;margin:4px 0 14px;"}}.pomo #clock{font-size:${40*k*(plain?1:base/140)}px;margin:0}`:"";
  return font; // the local font file, if this style needs one
}
const p=$("cpanel");
function draw(){
  $("fontnote").textContent="";ensure(draft.style);
  const w=F[draft.style][2];
  $("cprev").style.cssText=look(draft)+`letter-spacing:${draft.spacing/3}px;font-size:${44*draft.size/100}px;`+(draft.style==="default"?"transform:scaleY(1.4)":"");
  for(const b of $("cstyles").children)b.ariaPressed=b.dataset.s===draft.style;
  $("cweight").disabled=!w;if(w){$("cweight").min=w[0];$("cweight").max=w[1]}
  $("csize").value=draft.size;$("cspace").value=draft.spacing;$("cweight").value=draft.weight;
}
for(const [s,[name,font]] of Object.entries(F)){
  const b=document.createElement("button");b.dataset.s=s;b.innerHTML=`<span style='font-family:${font||"Gondens,Oswald"}'>12:45</span><small>${name}</small>`;
  b.onclick=()=>{draft.style=s;if(F[s][2])draft.weight=F[s][2][2];draw()};$("cstyles").append(b);
}
for(const [id,key] of [["csize","size"],["cweight","weight"],["cspace","spacing"]])$(id).oninput=e=>{draft[key]=+e.target.value;draw()};
const open=v=>{p.classList.toggle("open",v);p.inert=!v};
$("cbtn").onclick=()=>{draft={...saved};draw();menu(false);open(true)};
$("capply").onclick=()=>{saved={...draft};store.set({clockStyle:saved});apply();open(false)};
$("creset").onclick=()=>{saved={...base};draft={...base};store.set({clockStyle:saved});apply();draw()};
$("cclose").onclick=()=>open(false);
document.addEventListener("pointerdown",e=>{if(!e.target.closest("#cpanel,#cbtn"))open(false)});
document.addEventListener("keydown",e=>{if(e.key==="Escape")open(false)});
bootWait.push(store.get("clockStyle").then(s=>{saved={...base,...s.clockStyle};return apply()}));
})();
