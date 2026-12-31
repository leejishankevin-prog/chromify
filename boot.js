// Runs before the page is first drawn. A cover in the wallpaper's own colour stays up until the wallpaper is ready.
document.documentElement.classList.add("booting");
try{const c=localStorage.getItem("wallColor");if(c)document.documentElement.style.setProperty("--wallcolor",c)}catch{}
// Ask for the saved wallpaper straight away. "" means use the default (nothing saved, unreadable, or no answer in 3s)
window.savedWall=Promise.race([chrome.storage.local.get("wall").then(s=>s.wall||""),new Promise(done=>setTimeout(done,3000,""))]).catch(()=>"");
window.bootWait=[]; // other startup reads the cover waits for
// Safety net: never leave the page covered
setTimeout(()=>document.documentElement.classList.remove("booting"),4000);
