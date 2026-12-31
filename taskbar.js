(()=>{
const set=on=>{$("dock").classList.toggle("bar",on);$("barsw").ariaChecked=on;dispatchEvent(new Event("resize"))};
$("barsw").onclick=()=>{const on=!$("dock").classList.contains("bar");store.set({taskbar:on});$("barsw").blur();set(on)};
bootWait.push(store.get("taskbar").then(s=>set(!!s.taskbar)));
})();
