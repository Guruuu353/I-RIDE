// Leaflet + OpenStreetMap, shared by APK and PWA. Tap the map to pick a destination.
export const mapHtml = (lat: number, lng: number, places: { name: string; lat: number; lng: number }[] = []) => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<style>html,body,#m{height:100%;margin:0;font-family:system-ui}#s,#i{position:absolute;left:54px;right:10px;z-index:1000;background:#fff;border-radius:14px;box-shadow:0 3px 12px #0004;padding:12px;font-size:15px;border:0}#s{top:10px}#i{top:64px;display:none}</style><div id="m"></div><input id="s" placeholder="Where to? Type a place, press Enter" enterkeyhint="search"><div id="i"></div><script>
var m=L.map('m').setView([${lat},${lng}],14),t;
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(m);
L.circleMarker([${lat},${lng}]).addTo(m);
function go(a,b,n){var e=document.createElement('a');e.textContent='Navigate: '+n;e.target='_blank';
e.href='https://www.google.com/maps/dir/?api=1&travelmode=two-wheeler&destination='+a+','+b;return e}
var line;function info(s){var e=document.getElementById('i');e.style.display='block';e.textContent=s;return e}
function route(a,b,n){info('Finding route…');fetch('https://router.project-osrm.org/route/v1/driving/${lng},${lat};'+b+','+a+'?overview=full&geometries=geojson')
.then(function(r){return r.json()}).then(function(d){var x=d.routes[0];if(line)m.removeLayer(line);line=L.geoJSON(x.geometry,{style:{color:'#e85d04',weight:6}}).addTo(m);m.fitBounds(line.getBounds(),{padding:[50,50]});
info(n+' · '+(x.distance/1000).toFixed(1)+' km · about '+Math.round(x.duration/60)+' min  ').appendChild(go(a,b,'start'))}).catch(function(){info('No route found.')})}
document.getElementById('s').addEventListener('keydown',function(v){if(v.key!=='Enter'||!this.value.trim())return;info('Searching…');
fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q='+encodeURIComponent(this.value)).then(function(r){return r.json()})
.then(function(d){if(!d[0])return info('Place not found. Try adding the town.');route(+d[0].lat,+d[0].lon,d[0].display_name.split(',')[0])}).catch(function(){info('Search failed. Check your connection.')})});
m.on('click',function(v){route(v.latlng.lat,v.latlng.lng,'Pinned spot');if(t)m.removeLayer(t);t=L.marker(v.latlng).addTo(m).bindPopup(go(v.latlng.lat,v.latlng.lng,'here')).openPopup()});
${JSON.stringify(places).replace(/</g,'\\u003c')}.forEach(function(p){L.circleMarker([p.lat,p.lng],{color:'#e85d04',radius:9}).addTo(m).bindPopup(go(p.lat,p.lng,p.name))});
fetch('https://overpass-api.de/api/interpreter?data='+encodeURIComponent('[out:json];node[amenity=fuel](around:5000,${lat},${lng});out 40;'))
.then(function(r){return r.json()}).then(function(d){d.elements.forEach(function(s){
L.marker([s.lat,s.lon]).addTo(m).bindPopup(go(s.lat,s.lon,(s.tags&&s.tags.name)||'Fuel station'))})}).catch(function(){});
</script>`;
