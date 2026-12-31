// One place to get a Spotify access token, shared by the New Tab page and the background worker.
// The lock stops them refreshing at the same moment, which could sign you out.
const spotifyToken=()=>navigator.locks.request("spotify-token",async()=>{
  const s=await chrome.storage.local.get(["id","access","refresh","expires"]);
  if(!s.refresh)return null;
  if(Date.now()<s.expires)return s.access;
  const r=await fetch("https://accounts.spotify.com/api/token",{method:"POST",body:new URLSearchParams({client_id:s.id,grant_type:"refresh_token",refresh_token:s.refresh})});
  const t=await r.json();
  if(!r.ok)throw Error(t.error_description||t.error);
  await chrome.storage.local.set({access:t.access_token,expires:Date.now()+(t.expires_in-60)*1000,...(t.refresh_token&&{refresh:t.refresh_token})});
  return t.access_token;
});
