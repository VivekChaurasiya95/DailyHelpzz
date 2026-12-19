export interface MapPlace {
  name: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface OlaMapOptions {
  apiKey: string;
  places: MapPlace[];
  location?: { lat: number; lng: number; source?: string } | null;
}

/** Isolated map document shared by browser iframes and native WebViews. */
export function createOlaMapHtml({ apiKey, places, location }: OlaMapOptions): string {
  const valid = (lat: unknown, lng: unknown): boolean =>
    typeof lat === "number" && Number.isFinite(lat) && Math.abs(lat) <= 90 &&
    typeof lng === "number" && Number.isFinite(lng) && Math.abs(lng) <= 180;
  const markers = places.filter(p => valid(p.latitude, p.longitude)).map(p => ({
    name: p.name, lat: p.latitude, lng: p.longitude, color: "#1b6b52",
  }));
  if (location && valid(location.lat, location.lng)) {
    markers.push({ name: location.source === "demo-house-fallback" ? "Demo home (GPS unavailable)" : "Your location",
      lat: location.lat, lng: location.lng, color: "#2563eb" });
  }
  // Escape HTML delimiters even inside JSON so provider names cannot close the script.
  const data = JSON.stringify({ apiKey, markers }).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css">
<style>html,body,#map{margin:0;width:100%;height:100%;font-family:system-ui,sans-serif}#status{position:absolute;z-index:2;top:12px;left:12px;right:12px;padding:12px;border-radius:10px;background:white;color:#1c2421;font-size:13px}#retry{margin-left:8px}a{color:#1b6b52}</style></head>
<body><div id="map" aria-label="Ola Maps provider locations"></div><div id="status" role="status"><span id="message">Loading Ola Maps…</span><button id="retry" hidden>Retry</button></div>
<script>
const data=${data};
const status=document.getElementById('status'), message=document.getElementById('message'), retry=document.getElementById('retry');
retry.onclick=()=>location.reload();
function fail(){status.hidden=false;message.textContent='Map unavailable. Check your connection and try again.';retry.hidden=false;}
if(!data.apiKey){message.textContent='Map is not configured yet.';}
else {
const timer=setTimeout(fail,20000);
const script=document.createElement('script');
script.src='https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js';
script.onerror=()=>{clearTimeout(timer);fail();};
script.onload=()=>{try{
const map=new maplibregl.Map({container:'map',style:'https://api.olamaps.io/tiles/vector/v1/styles/default-light-standard/style.json',
center:data.markers.length?[data.markers[0].lng,data.markers[0].lat]:[77.209,28.6139],zoom:13,
attributionControl:false,
transformRequest:(url)=>{const target=new URL(url);if(target.protocol==='https:' && target.hostname==='api.olamaps.io'){target.searchParams.set('api_key',data.apiKey);}return {url:target.toString()};}});
map.addControl(new maplibregl.NavigationControl(),'top-right');
map.addControl(new maplibregl.AttributionControl({compact:false,customAttribution:'<a href="https://maps.olakrutrim.com/" target="_blank" rel="noopener noreferrer">Ola Maps</a> | <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>'}));
map.on('load',()=>{clearTimeout(timer);status.hidden=true;});
map.on('error',()=>{clearTimeout(timer);fail();});
const bounds=new maplibregl.LngLatBounds();
data.markers.forEach(p=>{new maplibregl.Marker({color:p.color}).setLngLat([p.lng,p.lat]).setPopup(new maplibregl.Popup({offset:25}).setText(p.name)).addTo(map);bounds.extend([p.lng,p.lat]);});
if(data.markers.length>1)map.fitBounds(bounds,{padding:60,maxZoom:14,duration:0});
window.addEventListener('pagehide',()=>{clearTimeout(timer);map.remove();},{once:true});
}catch{clearTimeout(timer);fail();}};
document.head.appendChild(script);
}
</script></body></html>`;
}
