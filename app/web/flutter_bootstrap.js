{{flutter_js}}
{{flutter_build_config}}
// Phase 0: ?wasm=1 erlaubt den Wasm-Weg auch in Firefox und Safari (Flutter 3.47 hat ihn dort standardmäßig aus),
// damit wir beide Wege auf echten Geräten vergleichen können.
const fasanWasm = new URLSearchParams(location.search).get('wasm') === '1';
_flutter.loader.load({ config: fasanWasm ? { wasmAllowList: { gecko: true, webkit: true } } : {} });
