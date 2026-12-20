import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createOlaMapHtml, geocodeLocationText, isLegacyDelhiFallback } from "../dist/ola-map.js";

test("map labels cannot inject scripts and invalid coordinates are excluded", () => {
  const name = '</script><script>alert("injected")</script>';
  const html = createOlaMapHtml({ apiKey: "test", places: [
    { name, latitude: 26.23, longitude: 78.20 },
    { name: "invalid", latitude: 91, longitude: 20 },
    { name: "missing", latitude: null, longitude: null },
    { name: "nonfinite", latitude: NaN, longitude: Infinity },
  ], location: { lat: 26.22, lng: 78.18, source: "browser-geolocation" } });
  assert.equal(html.includes(name), false);
  const data = JSON.parse(html.match(/const data=(.*);/)[1]);
  assert.equal(data.markers.length, 2);
  assert.equal(data.markers[0].name, name);
  assert.equal(data.markers[1].name, "Your location");
});

test("legacy Delhi placeholders for other cities are never treated as real pins", () => {
  assert.equal(isLegacyDelhiFallback(28.6145, 77.21, "Sewa Nagar, Gwalior"), true);
  assert.equal(isLegacyDelhiFallback(28.6139, 77.209, "Patel Nagar, Gwalior"), true);
  assert.equal(isLegacyDelhiFallback(28.6145, 77.21, "New Delhi"), false);
  assert.equal(isLegacyDelhiFallback(26.2186, 78.1726, "Phoolbagh, Gwalior"), false);
  const html = createOlaMapHtml({ apiKey: "test", places: [] });
  assert.match(html, /No location available/);
  assert.doesNotMatch(html, /\[77\.209,28\.6139\]/);
});

test("geocoder rejects a generic city hit for a specific Gwalior landmark", async () => {
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (url.includes("olamaps")) return { ok: true, json: async () => ({ geocodingResults: [
      { formatted_address: "Gwalior, Madhya Pradesh", geometry: { location: { lat: 26.221191, lng: 78.186609 } } },
    ] }) };
    return { ok: true, json: async () => [{ lat: "26.221191", lon: "78.186609", display_name: "Gwalior, Madhya Pradesh" }] };
  };
  try {
    assert.equal(await geocodeLocationText("Sewa Nagar, Gwalior, Madhya Pradesh", "test"), null);
  } finally {
    globalThis.fetch = oldFetch;
  }
});

test("geocoder chooses a matching landmark result", async () => {
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ geocodingResults: [
    { formatted_address: "Gwalior, Madhya Pradesh", geometry: { location: { lat: 26.221191, lng: 78.186609 } } },
    { formatted_address: "Gola Ka Mandir, Gwalior, Madhya Pradesh", geometry: { location: { lat: 26.2336, lng: 78.2067 } } },
  ] }) });
  try {
    assert.deepEqual(await geocodeLocationText("Gola Ka Mandir, Gwalior, Madhya Pradesh", "test"), {
      lat: 26.2336, lng: 78.2067, formattedAddress: "Gola Ka Mandir, Gwalior, Madhya Pradesh",
    });
  } finally {
    globalThis.fetch = oldFetch;
  }
});

test("authentication preserves query parameters and only goes to Ola HTTPS endpoints", () => {
  const html = createOlaMapHtml({ apiKey: "test key", places: [{ name: "Gwalior", latitude: 26.22, longitude: 78.18 }] });
  const elements = { status: {}, message: {}, retry: {} };
  let script, options;
  class Map {
    constructor(value) { options = value; }
    addControl() {}
    on() {}
  }
  runInNewContext(html.match(/<script>([\s\S]*)<\/script>/)[1], {
    document: {
      getElementById: id => elements[id],
      createElement: () => ({}),
      head: { appendChild: value => { script = value; } },
    },
    setTimeout: () => 1, clearTimeout() {}, URL,
    window: { addEventListener() {} },
    maplibregl: { Map, NavigationControl: class {}, AttributionControl: class {}, LngLatBounds: class {} },
  });
  script.onload();
  assert.ok(options);
  const authenticated = new URL(options.transformRequest("https://api.olamaps.io/tiles?language=en&api_key=old").url);
  assert.equal(authenticated.searchParams.get("api_key"), "test key");
  assert.equal(authenticated.searchParams.get("language"), "en");
  assert.equal(authenticated.searchParams.getAll("api_key").length, 1);
  for (const url of ["https://example.com/tiles", "https://api.olamaps.io.example.com/tiles", "http://api.olamaps.io/tiles"]) {
    assert.equal(options.transformRequest(url).url, url);
  }
});
