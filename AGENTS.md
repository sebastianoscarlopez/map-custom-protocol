# Map-IFC Project

## Architecture

Next.js App Router + Mapbox GL JS + three.js + IFC (web-ifc).

### Stack

- **Map rendering**: Mapbox GL JS (loaded via `next/dynamic` with `ssr: false`)
- **3D IFC models**: three.js inside a Mapbox custom layer (`renderingMode: '3d'`)
- **IFC parsing**: `web-ifc` / `web-ifc-three` / That Open `engine_components`
- **UI framework**: Next.js App Router with React client components

### Key Constraints

- **Client-only map**: `mapbox-gl` and `three.js` must never execute during SSR. Use `dynamic(() => import(...), { ssr: false })`.
- **Token hygiene**: Mapbox token via `NEXT_PUBLIC_MAPBOX_TOKEN` only. Never hardcode tokens or commit `.env.local`.
- **Coordinate system**: IFC local coords → WGS84/Mercator via `MercatorCoordinate.fromLngLat()`. Model matrix must apply scale (from `meterInMercatorCoordinateUnits()`), rotation (including true-north from `IfcSite`), and altitude.
- **Asset pipeline**: IFC files >100MB must be converted offline (glTF / 3D Tiles). Client-side `web-ifc` is for ad-hoc uploads or small files only.
- **WebAssembly**: `web-ifc.wasm` goes in `public/`, referenced by URL — not imported through Webpack.
- **TypeScript**: Always in use. Flag any scaffolding that suggests otherwise.

### Agent Roster

| Agent | Scope |
|-------|-------|
| `map-ifc-orchestrator` | Cross-cutting tasks; decomposes and delegates to specialists |
| `nextjs-map-ui` | React components, routes, env vars, build hygiene |
| `threejs-mapbox-bridge` | Custom layers, MercatorCoordinate math, WebGL context sharing, depth, raycasting |
| `ifc-pipeline` | IFC parsing, georeferencing, property sets, offline conversions |
| `mapbox-layer-builder` | Declarative layers, sources, expressions, feature-state, clustering |

### IFC Georeferencing Notes

- `RefLatitude` / `RefLongitude` are `IfcCompoundPlaneAngleMeasure` tuples: `[degrees, minutes, seconds, millionths]`. Sign from first component.
- `RefElevation` is in project units (check `IfcUnitAssignment`).
- Many IFC files have missing or wrong `IfcSite` coordinates — always log and degrade gracefully.
- Always scale geometry to meters before handing off to the three.js bridge.

### Common Gotchas

- `renderer.resetState()` must be called every frame in the custom layer `render()` method.
- `map.triggerRepaint()` needed for animated custom layers.
- `promoteId` required on GeoJSON sources for `setFeatureState` to work.
- `map.current?.remove()` on component unmount to avoid WebGL context leaks during HMR.
