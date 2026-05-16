# Map Custom Protocol Project

## Architecture

Next.js App Router + MapLibre GL JS + three.js + IFC (web-ifc).

### Stack

- **Map rendering**: MapLibre GL JS (loaded via `next/dynamic` with `ssr: false`)
- **3D IFC models**: three.js inside a MapLibre custom layer (`renderingMode: '3d'`)
- **IFC parsing**: `web-ifc` / `web-ifc-three` / That Open `engine_components`
- **Custom tile sources**: MapLibre `addProtocol`/`removeProtocol` (PMTiles, COG, local, custom APIs)
- **UI framework**: Next.js App Router with React client components

### Key Constraints

- **Client-only map**: `maplibre-gl` and `three.js` must never execute during SSR. Use `dynamic(() => import(...), { ssr: false })`.
- **No token required**: MapLibre GL JS does not require an API key. Do not introduce Mapbox token wiring unless specifically using Mapbox tile services.
- **Coordinate system**: IFC local coords → WGS84/Mercator via `MercatorCoordinate.fromLngLat()`. Model matrix must apply scale (from `meterInMercatorCoordinateUnits()`), rotation (including true-north from `IfcSite`), and altitude.
- **Asset pipeline**: IFC files >100MB must be converted offline (glTF / 3D Tiles). Client-side `web-ifc` is for ad-hoc uploads or small files only.
- **WebAssembly**: `web-ifc.wasm` goes in `public/`, referenced by URL — not imported through Webpack.
- **TypeScript**: Always in use. Flag any scaffolding that suggests otherwise.

### Agent Roster

| Agent | Scope |
|-------|-------|
| `map-orchestrator` | Cross-cutting tasks; decomposes and delegates to specialists |
| `nextjs-map-ui` | React components, routes, env vars, build hygiene |
| `threejs-maplibre-bridge` | Custom layers, MercatorCoordinate math, WebGL context sharing, depth, raycasting |
| `ifc-pipeline` | IFC parsing, georeferencing, property sets, offline conversions |
| `maplibre-layer-builder` | Declarative layers, sources, expressions, feature-state, clustering |
| `maplibre-custom-protocol` | addProtocol/removeProtocol, custom tile loading, PMTiles, COG, offline sources |

### IFC Georeferencing Notes

- `RefLatitude` / `RefLongitude` are `IfcCompoundPlaneAngleMeasure` tuples: `[degrees, minutes, seconds, millionths]`. Sign from first component.
- `RefElevation` is in project units (check `IfcUnitAssignment`).
- Many IFC files have missing or wrong `IfcSite` coordinates — always log and degrade gracefully.
- Always scale geometry to meters before handing off to the three.js bridge.

### Custom Protocol Notes

- Protocol handlers run on the main thread. Offload heavy decoding (COG, PBF transform) to a Web Worker.
- Always handle `abortController.signal` — aborted requests that resolve anyway corrupt the map.
- Register protocols before creating the `Map` instance. Cleanup with `removeProtocol` on unmount.
- Never shadow built-in schemes: `http`, `https`, `tms`, `wms`, `terrarium`, `dem`.

### Common Gotchas

- `renderer.resetState()` must be called every frame in the custom layer `render()` method.
- `map.triggerRepaint()` needed for animated custom layers.
- `promoteId` required on GeoJSON sources for `setFeatureState` to work.
- `map.current?.remove()` on component unmount to avoid WebGL context leaks during HMR.
