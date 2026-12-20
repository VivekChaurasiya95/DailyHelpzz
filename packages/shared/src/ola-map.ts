export interface MapPlace {
  name: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface OlaMapOptions {
  apiKey: string;
  places: MapPlace[];
  location?: { lat: number; lng: number; source?: string; label?: string } | null;
  routeTo?: { lat: number; lng: number; name?: string } | null;
}

export interface GeocodedLocation {
  lat: number;
  lng: number;
  formattedAddress?: string;
}

function isValidCoord(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" &&
    Number.isFinite(lat) &&
    Math.abs(lat) <= 90 &&
    typeof lng === "number" &&
    Number.isFinite(lng) &&
    Math.abs(lng) <= 180
  );
}

/** Old signup and GPS fallbacks wrote these coordinates for non-Delhi places. */
export function isLegacyDelhiFallback(
  lat: number | null | undefined,
  lng: number | null | undefined,
  address: string
): boolean {
  const isPlaceholder =
    (lat === 28.6145 && lng === 77.21) ||
    (lat === 28.6139 && lng === 77.209);
  return isPlaceholder && !/\bdelhi\b|\baiims\b|\bconnaught\b/i.test(address);
}

function matchesAddress(query: string, result: string): boolean {
  const parts = query.toLowerCase().split(",").map((part) => part.trim()).filter(Boolean);
  const normalized = result.toLowerCase().replace(/[^a-z0-9]/g, "");
  const first = parts[0]?.replace(/[^a-z0-9]/g, "") ?? "";
  if (!first || !normalized.includes(first)) {
    const meaningful = (parts[0] ?? "")
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length >= 4 && !["road", "street", "sector", "near"].includes(token));
    if (!meaningful.length || !meaningful.every((token) => normalized.includes(token))) return false;
  }
  // A city supplied by the user must also appear in the result.
  if (parts.length > 1) {
    const city = parts[1].replace(/[^a-z0-9]/g, "");
    if (city.length >= 4 && !normalized.includes(city)) return false;
  }
  return true;
}

/**
 * Resolve a free-text address/city/area into lat/lng coordinates using Ola Maps
 * Geocoding API first, with OpenStreetMap Nominatim as a no-key fallback.
 */
export async function geocodeLocationText(
  address: string,
  olaApiKey?: string
): Promise<GeocodedLocation | null> {
  const query = address.trim();
  if (query.length < 2) return null;

  const g = globalThis as unknown as {
    fetch?: (
      input: string,
      init?: { headers?: Record<string, string>; signal?: unknown }
    ) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;
    AbortController?: new () => { signal: unknown; abort: () => void };
    setTimeout: (fn: () => void, ms: number) => unknown;
    clearTimeout: (id: unknown) => void;
  };
  if (typeof g.fetch !== "function") return null;

  const fetchWithTimeout = async (
    url: string,
    headers?: Record<string, string>
  ) => {
    const controller = g.AbortController ? new g.AbortController() : undefined;
    const timer = controller ? g.setTimeout(() => controller.abort(), 5000) : null;
    try {
      return await g.fetch!(url, {
        headers,
        signal: controller?.signal,
      });
    } finally {
      if (timer !== null) g.clearTimeout(timer);
    }
  };

  const key = olaApiKey?.trim();
  if (key) {
    try {
      const res = await fetchWithTimeout(
        `https://api.olamaps.io/places/v1/geocode?address=${encodeURIComponent(query)}&api_key=${encodeURIComponent(key)}`
      );
      if (res.ok) {
        const json = (await res.json()) as {
          geocodingResults?: Array<{
            formatted_address?: string;
            geometry?: { location?: { lat?: number; lng?: number } };
          }>;
        };
        const results = json.geocodingResults ?? [];
        const tokens = query
          .toLowerCase()
          .split(/[\s,]+/)
          .filter((t) => t.length >= 3);
        const scored = results
          .filter((r) =>
            isValidCoord(r.geometry?.location?.lat, r.geometry?.location?.lng) &&
            matchesAddress(query, r.formatted_address ?? "")
          )
          .map((r) => {
            const addr = (r.formatted_address ?? "").toLowerCase();
            const hits = tokens.filter((t) => addr.includes(t)).length;
            return { r, hits };
          })
          .sort((a, b) => b.hits - a.hits);

        const best = scored[0]?.r;
        const lat = best?.geometry?.location?.lat;
        const lng = best?.geometry?.location?.lng;
        if (isValidCoord(lat, lng) && (tokens.length <= 1 || (scored[0]?.hits ?? 0) > 0)) {
          return {
            lat: lat as number,
            lng: lng as number,
            formattedAddress: best?.formatted_address,
          };
        }
      }
    } catch {
      // Fall through to Nominatim fallback
    }
  }

  try {
    const isNode = typeof (globalThis as { window?: unknown }).window === "undefined";
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(query)}`,
      isNode ? { "User-Agent": "DailyHelpz/1.0" } : undefined
    );
    if (res.ok) {
      const rows = (await res.json()) as Array<{
        lat?: string;
        lon?: string;
        display_name?: string;
      }>;
      const first = rows.find((row) => matchesAddress(query, row.display_name ?? ""));
      const lat = first?.lat ? Number(first.lat) : NaN;
      const lng = first?.lon ? Number(first.lon) : NaN;
      if (isValidCoord(lat, lng)) {
        return {
          lat,
          lng,
          formattedAddress: first?.display_name,
        };
      }
    }
  } catch {
    // Ignore network failure and return null
  }

  return null;
}

/** Isolated map document shared by browser iframes and native WebViews. */
export function createOlaMapHtml({
  apiKey,
  places,
  location,
  routeTo,
}: OlaMapOptions): string {
  const markers = places
    .filter((p) => isValidCoord(p.latitude, p.longitude))
    .map((p) => ({
      name: p.name,
      lat: p.latitude as number,
      lng: p.longitude as number,
      color: "#1b6b52",
    }));

  if (location && isValidCoord(location.lat, location.lng)) {
    const userLabel =
      location.label?.trim() ||
      "Your location";
    markers.push({
      name: userLabel,
      lat: location.lat,
      lng: location.lng,
      color: "#2563eb",
    });
  }

  const routeLine =
    location &&
    routeTo &&
    isValidCoord(location.lat, location.lng) &&
    isValidCoord(routeTo.lat, routeTo.lng)
      ? [
          [location.lng, location.lat],
          [routeTo.lng, routeTo.lat],
        ]
      : null;

  // Escape HTML delimiters even inside JSON so provider names cannot close the script.
  const data = JSON.stringify({ apiKey, markers, routeLine })
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");

  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css">
<style>html,body,#map{margin:0;padding:0;width:100%;height:100%;overflow:hidden;font-family:system-ui,sans-serif}#status{position:absolute;z-index:2;top:12px;left:12px;right:12px;padding:12px;border-radius:10px;background:white;color:#1c2421;font-size:13px}#retry{margin-left:8px}a{color:#1b6b52}</style></head>
<body><div id="map" aria-label="Ola Maps provider locations"></div><div id="status" role="status"><span id="message">Loading Ola Maps…</span><button id="retry" hidden>Retry</button></div>
<script>
const data=${data};
const status=document.getElementById('status'), message=document.getElementById('message'), retry=document.getElementById('retry');
retry.onclick=()=>location.reload();
function fail(){status.hidden=false;message.textContent='Map unavailable. Check your connection and try again.';retry.hidden=false;}
if(!data.markers.length){message.textContent='No location available. Enter an address or allow location access.';}
else if(!data.apiKey){message.textContent='Map is not configured yet.';}
else {
const timer=setTimeout(fail,20000);
const script=document.createElement('script');
script.src='https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js';
script.onerror=()=>{clearTimeout(timer);fail();};
script.onload=()=>{try{
const map=new maplibregl.Map({container:'map',style:'https://api.olamaps.io/tiles/vector/v1/styles/default-light-standard/style.json',
center:[data.markers[0].lng,data.markers[0].lat],zoom:13,
attributionControl:false,
transformRequest:(url)=>{try{const target=new URL(url);if(target.protocol==='https:' && (target.hostname==='api.olamaps.io' || target.hostname.endsWith('.olamaps.io'))){target.searchParams.set('api_key',data.apiKey);}return {url:target.toString()};}catch{return {url};}}});
map.addControl(new maplibregl.NavigationControl(),'top-right');
map.addControl(new maplibregl.AttributionControl({compact:false,customAttribution:'<a href="https://maps.olakrutrim.com/" target="_blank" rel="noopener noreferrer">Ola Maps</a> | <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>'}));
map.on('styleimagemissing',(e)=>{if(e && e.id && !map.hasImage(e.id)){map.addImage(e.id,{width:1,height:1,data:new Uint8Array(4)});}});
map.on('load',()=>{
  clearTimeout(timer);
  status.hidden=true;
  map.resize();
  if(data.routeLine){
    map.addSource('route-line',{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:data.routeLine}}});
    map.addLayer({id:'route-line-layer',type:'line',source:'route-line',paint:{'line-color':'#2563eb','line-width':3.5,'line-dasharray':[2,1.5]}});
  }
});
window.addEventListener('resize',()=>map.resize());
map.on('error',(ev)=>{if(!map.isStyleLoaded() && ev && ev.error){clearTimeout(timer);fail();}});
const bounds=new maplibregl.LngLatBounds();
data.markers.forEach(p=>{new maplibregl.Marker({color:p.color}).setLngLat([p.lng,p.lat]).setPopup(new maplibregl.Popup({offset:25}).setText(p.name)).addTo(map);bounds.extend([p.lng,p.lat]);});
if(data.markers.length>1)map.fitBounds(bounds,{padding:60,maxZoom:14,duration:0});
window.addEventListener('pagehide',()=>{clearTimeout(timer);map.remove();},{once:true});
}catch{clearTimeout(timer);fail();}};
document.head.appendChild(script);
}
</script></body></html>`;
}
