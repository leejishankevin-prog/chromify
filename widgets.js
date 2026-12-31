(()=>{
// Day progress, redrawn once a minute
const day=()=>{
  const n=new Date(),p=(n.getHours()*60+n.getMinutes())/1440;
  $("dayfill").style.transform=`scaleX(${p})`;
  $("daypct").textContent=Math.floor(p*100)+"%";
  const left=1440-n.getHours()*60-n.getMinutes();
  $("dayleft").textContent=`${Math.floor(left/60)}h ${left%60}m left today`;
};
day();setInterval(day,60000);

// Weather from Open-Meteo (free, no key). Saved for 30 minutes to limit requests.
const sky=c=>c===0?["☀️","Clear"]:c<=2?["🌤️","Partly cloudy"]:c===3?["☁️","Cloudy"]:c<=48?["🌫️","Fog"]:c<=67?["🌧️","Rain"]:c<=77?["❄️","Snow"]:c<=82?["🌦️","Showers"]:c<=86?["❄️","Snow showers"]:["⛈️","Thunderstorm"];
const json=async u=>{const r=await fetch(u);if(!r.ok)throw Error();return r.json()};
let w=null;
function show(){
  $("wform").hidden=!!w;$("wshow").hidden=!w;
  if(!w?.now)return;
  const [icon,text]=sky(w.now.code);
  $("wtemp").textContent=`${icon} ${Math.round(w.now.temp)}°C`;
  $("wtext").textContent=`${text} · H ${Math.round(w.now.hi)}° L ${Math.round(w.now.lo)}°`;
  $("wcity").textContent=w.name;
}
async function update(){
  if(!w||document.hidden||(w.now&&Date.now()-w.time<18e5))return;
  const place=w;
  try{
    const d=await json(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`);
    if(w!==place)return;
    w.now={temp:d.current.temperature_2m,code:d.current.weather_code,hi:d.daily.temperature_2m_max[0],lo:d.daily.temperature_2m_min[0]};
    w.time=Date.now();store.set({weather:w});show();
  }catch{$("wtext").textContent="Couldn't update the weather"}
}
$("wform").onsubmit=async e=>{
  e.preventDefault();$("werr").textContent="Searching…";
  try{
    const r=(await json("https://geocoding-api.open-meteo.com/v1/search?count=1&name="+encodeURIComponent($("wq").value.trim()))).results?.[0];
    if(!r){$("werr").textContent="City not found";return}
    w={name:`${r.name}, ${r.country_code}`,lat:r.latitude,lon:r.longitude};store.set({weather:w});$("werr").textContent="";$("wtemp").textContent="…";$("wtext").textContent="";show();update();
  }catch{$("werr").textContent="Couldn't search. Check your connection"}
};
$("wchange").onclick=()=>{w=null;store.set({weather:null});show();$("wq").focus()};
store.get("weather").then(s=>{w=s.weather||null;show();update()});
setInterval(update,600000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden){day();update()}});
})();
