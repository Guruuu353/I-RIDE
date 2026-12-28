// Leaflet + OpenStreetMap, shared by APK and PWA. Tap the map to pick a destination.
export const mapHtml = (lat: number, lng: number, places: { name: string; lat: number; lng: number }[] = []) => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<style>html,body,#m{height:100%;margin:0}</style><div id="m"></div><script>
var m=L.map('m').setView([${lat},${lng}],14),t;
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(m);
L.circleMarker([${lat},${lng}]).addTo(m);
function go(a,b,n){var e=document.createElement('a');e.textContent='Navigate: '+n;e.target='_blank';
e.href='https://www.google.com/maps/dir/?api=1&travelmode=two-wheeler&destination='+a+','+b;return e}
m.on('click',function(v){if(t)m.removeLayer(t);t=L.marker(v.latlng).addTo(m).bindPopup(go(v.latlng.lat,v.latlng.lng,'here')).openPopup()});
${JSON.stringify(places).replace(/</g,'\\u003c')}.forEach(function(p){L.circleMarker([p.lat,p.lng],{color:'#e85d04',radius:9}).addTo(m).bindPopup(go(p.lat,p.lng,p.name))});
fetch('https://overpass-api.de/api/interpreter?data='+encodeURIComponent('[out:json];node[amenity=fuel](around:5000,${lat},${lng});out 40;'))
.then(function(r){return r.json()}).then(function(d){d.elements.forEach(function(s){
L.marker([s.lat,s.lon]).addTo(m).bindPopup(go(s.lat,s.lon,(s.tags&&s.tags.name)||'Fuel station'))})}).catch(function(){});
</script>`;
