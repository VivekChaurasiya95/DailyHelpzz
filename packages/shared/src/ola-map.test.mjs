import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createOlaMapHtml } from "../dist/ola-map.js";

test("map labels cannot inject scripts and invalid coordinates are excluded", () => {
  const name = '</script><script>alert("injected")</script>';
  const html = createOlaMapHtml({ apiKey: "test", places: [
    { name, latitude: 28.6, longitude: 77.2 },
    { name: "invalid", latitude: 91, longitude: 20 },
    { name: "missing", latitude: null, longitude: null },
    { name: "nonfinite", latitude: NaN, longitude: Infinity },
  ], location: { lat: 28.61, lng: 77.21, source: "demo-house-fallback" } });
  assert.equal(html.includes(name), false);
  const data = JSON.parse(html.match(/const data=(.*);/)[1]);
  assert.equal(data.markers.length, 2);
  assert.equal(data.markers[0].name, name);
  assert.equal(data.markers[1].name, "Demo home (GPS unavailable)");
});

test("authentication preserves query parameters and only goes to Ola HTTPS endpoints", () => {
  const html = createOlaMapHtml({ apiKey: "test key", places: [] });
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
