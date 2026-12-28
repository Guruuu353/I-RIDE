// Free OpenStreetMap services: fine for testing, replace with a paid or self-hosted provider before launch.
export const metres = (a: number[], b: number[]) => { const r = Math.PI / 180;
  return 12742000 * Math.asin(Math.sqrt(Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2)); };
export type Route = { line: number[][]; m: number; s: number; steps: { at: number[]; text: string }[] };
export async function search(q: string) {
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=5&q=' + encodeURIComponent(q), { headers: { 'User-Agent': 'IRIDE-test' } });
  return (await r.json()).map((p: any) => ({ name: p.display_name as string, at: [Number(p.lat), Number(p.lon)] }));
}
export async function routes(from: number[], to: number[], via: number[][] = []): Promise<Route[]> {
  const points = [from, ...via, to].map(p => `${p[1]},${p[0]}`).join(';');
  const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${points}?alternatives=3&steps=true&overview=full&geometries=geojson`);
  const d = await r.json();
  return (d.routes ?? []).map((x: any) => ({ m: x.distance, s: x.duration, line: x.geometry.coordinates.map((c: number[]) => [c[1], c[0]]),
    steps: x.legs.flatMap((l: any) => l.steps).map((t: any) => ({ at: [t.maneuver.location[1], t.maneuver.location[0]],
      text: `${t.maneuver.type === 'arrive' ? 'Arrive' : (t.maneuver.modifier ? 'Go ' + t.maneuver.modifier : 'Continue')}${t.name ? ' · ' + t.name : ''}` })) }));
}
export const nearest = (line: number[][], p: number[]) => line.reduce((best, q, i) => { const d = metres(p, q); return d < best.d ? { i, d } : best; }, { i: 0, d: Infinity });

// Fuel stations within 1 km of the route, plus places to sleep on rides over 150 km (OpenStreetMap data).
export async function along(r: Route) {
  const step = Math.max(1, Math.floor(r.line.length / 40));
  const path = r.line.filter((_, i) => i % step === 0).map(p => p.join(',')).join(',');
  const stays = r.m > 150000 ? `nwr[tourism~"hotel|guest_house|motel|camp_site"](around:1500,${path});` : '';
  const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(`[out:json][timeout:25];(nwr[amenity=fuel](around:1000,${path});${stays});out center 80;`) });
  return (await res.json()).elements.map((e: any) => ({ lat: e.lat ?? e.center.lat, lng: e.lon ?? e.center.lon,
    fuel: e.tags?.amenity === 'fuel', name: `${e.tags?.amenity === 'fuel' ? '⛽' : '🛏'} ${e.tags?.name ?? (e.tags?.amenity === 'fuel' ? 'Fuel' : 'Stay')}` }));
}

export async function fuelNear(p: number[]) {
  const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(`[out:json][timeout:25];nwr[amenity=fuel](around:5000,${p[0]},${p[1]});out center 40;`) });
  return (await res.json()).elements.map((e: any) => ({ lat: e.lat ?? e.center.lat, lng: e.lon ?? e.center.lon, fuel: true, name: `⛽ ${e.tags?.name ?? 'Fuel'}` }));
}
