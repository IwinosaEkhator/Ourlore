'use client';

import { useEffect, useRef, useState } from 'react';
import { MapPin, Minus, Plus } from 'lucide-react';

const TILE = 256;
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
function world(latitude: number, longitude: number, zoom: number) {
  const size = TILE * 2 ** zoom;
  const lat = clamp(latitude, -85.0511, 85.0511) * Math.PI / 180;
  return { x: (longitude + 180) / 360 * size, y: (1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2 * size };
}
function coordinates(x: number, y: number, zoom: number) {
  const size = TILE * 2 ** zoom;
  return { longitude: ((x / size * 360 + 540) % 360) - 180, latitude: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / size))) * 180 / Math.PI };
}

export function PinMap({ latitude, longitude, onPick }: { latitude: number | null; longitude: number | null; onPick: (latitude: number, longitude: number) => void }) {
  const [center, setCenter] = useState({ latitude: latitude ?? 6.5244, longitude: longitude ?? 3.3792 });
  const [zoom, setZoom] = useState(latitude === null ? 10 : 14);
  const [width, setWidth] = useState(600);
  useEffect(() => { if (latitude !== null && longitude !== null) setCenter({ latitude, longitude }); }, [latitude, longitude]);
  const drag = useRef<{ x: number; y: number; origin: { latitude: number; longitude: number }; moved: boolean } | null>(null);
  const height = 300;
  const position = world(center.latitude, center.longitude, zoom);
  const tiles = [];
  const firstX = Math.floor((position.x - width / 2) / TILE);
  const firstY = Math.floor((position.y - height / 2) / TILE);
  for (let row = 0; row < Math.ceil(height / TILE) + 2; row++) for (let column = 0; column < Math.ceil(width / TILE) + 2; column++) {
    const x = firstX + column, y = firstY + row, count = 2 ** zoom;
    if (y < 0 || y >= count) continue;
    tiles.push(<img key={`${zoom}-${x}-${y}`} alt="" draggable={false} className="pointer-events-none absolute max-w-none select-none" style={{ width: TILE, height: TILE, left: x * TILE - position.x + width / 2, top: y * TILE - position.y + height / 2 }} src={`https://tile.openstreetmap.org/${zoom}/${((x % count) + count) % count}/${y}.png`} />);
  }
  const pin = latitude !== null && longitude !== null ? world(latitude, longitude, zoom) : null;
  let pinX = pin ? pin.x - position.x : 0;
  if (pinX > TILE * 2 ** zoom / 2) pinX -= TILE * 2 ** zoom;
  if (pinX < -TILE * 2 ** zoom / 2) pinX += TILE * 2 ** zoom;
  return <div className="relative mt-4 overflow-hidden rounded-lg border border-[var(--line)] bg-[#e8e2d6]" ref={node => { if (node && node.clientWidth !== width) setWidth(node.clientWidth); }}>
    <div className="relative h-[300px] cursor-crosshair touch-none overflow-hidden" role="application" aria-label="Map. Click to place a pin, or drag to move the map. Use the zoom buttons to change scale."
      onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); drag.current = { x: event.clientX, y: event.clientY, origin: center, moved: false }; }}
      onPointerMove={event => { const start = drag.current; if (!start) return; const dx = event.clientX - start.x, dy = event.clientY - start.y; if (Math.abs(dx) + Math.abs(dy) > 4) start.moved = true; if (start.moved) { const origin = world(start.origin.latitude, start.origin.longitude, zoom); const next = coordinates(origin.x - dx, origin.y - dy, zoom); setCenter({ latitude: clamp(next.latitude, -85, 85), longitude: next.longitude }); } }}
      onPointerUp={event => { const start = drag.current; drag.current = null; if (!start || start.moved) return; const rect = event.currentTarget.getBoundingClientRect(); const point = coordinates(position.x + event.clientX - rect.left - rect.width / 2, position.y + event.clientY - rect.top - height / 2, zoom); onPick(point.latitude, point.longitude); }}>
      {tiles}
      {pin && <MapPin className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full text-[var(--accent)] drop-shadow-[0_2px_2px_#fff]" size={35} fill="#fffaf1" style={{ left: width / 2 + pinX, top: height / 2 + pin.y - position.y }} aria-hidden="true" />}
    </div>
    <div className="absolute right-3 top-3 flex flex-col rounded-md border border-[var(--line)] bg-white shadow-sm"><button type="button" className="p-2 hover:bg-[#f1e8da]" aria-label="Zoom in" onClick={() => setZoom(z => Math.min(18, z + 1))}><Plus size={18}/></button><button type="button" className="border-t border-[var(--line)] p-2 hover:bg-[#f1e8da]" aria-label="Zoom out" onClick={() => setZoom(z => Math.max(2, z - 1))}><Minus size={18}/></button></div>
    <p className="absolute bottom-2 left-2 rounded bg-white/90 px-2 py-1 font-sans text-xs">Click to pin · Drag to explore</p>
    <a className="absolute bottom-2 right-2 rounded bg-white/90 px-2 py-1 font-sans text-[10px] underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
  </div>;
}
