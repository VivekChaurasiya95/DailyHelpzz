# Gwalior Expo mobile web map test — 20 December 2026

> This report records behavior before the Delhi fallback fix. The subsequent source changes reject ambiguous signup addresses, hide old Delhi fallback pins and distances, remove the Delhi GPS fallback, and use the caller's location for request distances.

Tested with Playwright at a 390 × 844 mobile viewport against local Expo web (`localhost:8081`) and the app's configured API (`dailyhelpzz.onrender.com`). Fresh family and provider test accounts were created. Browser geolocation was set near Gwalior.

## Results

| Check | Result | Evidence |
| --- | --- | --- |
| Family signup and provider signup | Passed | Family and four provider signups returned 201. |
| Family to provider connection | Passed for Phoolbagh | The family created a household request, selected the Phoolbagh provider, approved it at 0.32 km, and the provider accepted it in the portal. |
| Provider address at Gola Ka Mandir | Failed | Signup stored `28.6145, 77.21` (Delhi fallback); distance from Gola Ka Mandir test origin was 280.24 km. |
| Provider address at Sewa Nagar | Failed | Signup stored the same Delhi fallback; distance was 281.72 km. |
| Provider address at Patel Nagar | Failed | Signup stored the same Delhi fallback; distance was 282.73 km. |
| Provider address at Phoolbagh | Passed | Signup stored `26.2186, 78.1726`; distance from Phoolbagh test origin was 0.32 km. |
| Browser geolocation allowed | Passed | Nearby showed the supplied Gwalior GPS coordinate `26.2310, 78.1780`. |
| Browser geolocation denied | Failed for Gwalior use | Nearby silently used `28.6139, 77.2090` (Delhi) as its demo home. |
| Address marking | Mixed | The first run failed with `geocodeLocationText is not a function` because the built shared package was stale. Rebuilding `packages/shared` fixed the runtime error locally. Gola Ka Mandir then resolved to `26.2336, 78.2067`; Sewa Nagar and Patel Nagar resolved to the same generic Gwalior coordinate `26.221191, 78.186609`. |
| Pin versus distance | Failed | Nearby re-geocoded the Delhi fallback provider pins in the browser but continued displaying server distances based on the stored Delhi coordinates. The map and distance can therefore disagree. |
| Request detail versus Nearby distance | Failed | With the same Phoolbagh origin, request detail returned **282.81 km** and Nearby returned **0.32 km** for the same provider. |
| Route path | Failed for road routing | The enlarged map's `routeLine` had exactly two points, `[78.186609, 26.221191]` and `[78.1726, 26.2186]`. This is a straight line, with no road geometry or travel distance. |

## Causes found in code

- Provider signup geocodes `addressLabel` combined with a default coverage area of `Sector 10 - 18 (5 km radius)` and writes Delhi coordinates when geocoding fails: `apps/api/src/modules/identity/auth.routes.ts`.
- Nearby replaces some stored provider coordinates in the browser without recalculating `distanceKm`: `apps/mobile/app/(tabs)/nearby.tsx`.
- Request detail calculates distance from hard-coded Delhi coordinates and ignores the supplied `lat` and `lng` query: `apps/api/src/modules/requests/requests.routes.ts`.
- GPS failure falls back to Delhi: `apps/mobile/src/lib/comms.ts`.
- The map builds a route from just origin and destination, so it cannot follow roads: `packages/shared/src/ola-map.ts`.
- The shared source exports `geocodeLocationText`, but the local built output initially did not. The Playwright run succeeded after rebuilding the shared package; this is a build artifact synchronization issue.

## Scope

These are browser tests of Expo mobile web. They do not validate native Android or iOS GPS. Test accounts and one booking remain in the configured test API. The fix adds a deployment-time cleanup for legacy Delhi fallback coordinates; affected providers must verify a precise service address before their pin reappears.
