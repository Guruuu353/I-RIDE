export const tripHtml = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<style>html,body,#m{height:100%;margin:0}</style><div id="m"></div><script>
var m=L.map('m').setView([0,20],2),g=L.layerGroup().addTo(m),centred=false;
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(m);
function send(o){var s=JSON.stringify(o);window.ReactNativeWebView?window.ReactNativeWebView.postMessage(s):parent.postMessage(s,'*')}
var fit='';function setData(x){g.clearLayers();
 (x.routes||[]).forEach(function(r,i){if(i!==x.selected)L.polyline(r,{color:'#7a8494',weight:5,opacity:.7}).addTo(g)});
 var sel=(x.routes||[])[x.selected];if(sel)L.polyline(sel,{color:'#e85d04',weight:7}).addTo(g);
 if(x.trail&&x.trail.length>1)L.polyline(x.trail,{color:'#1769ff',weight:5}).addTo(g);
 (x.places||[]).forEach(function(p){var e=document.createElement('span');e.textContent=p.name;L.circleMarker([p.lat,p.lng],{radius:6,color:'#1b7f3b'}).addTo(g).bindTooltip(e)});
 if(x.me)L.circleMarker(x.me,{radius:10,color:'#fff',weight:3,fillColor:'#1769ff',fillOpacity:1}).addTo(g);
 if(x.follow&&x.me){m.setView(x.me,Math.max(m.getZoom(),16));centred=true}
 else if(sel&&x.fit!==fit){fit=x.fit;m.fitBounds(L.latLngBounds(sel),{padding:[60,60]});centred=true}
 if(x.dest)L.marker(x.dest).addTo(g).bindTooltip('Destination');
 x.riders.forEach(function(r){var e=document.createElement('span');e.textContent=r.name;
  L.circleMarker([r.lat,r.lng],{color:'#e85d04'}).addTo(g).bindTooltip(e,{permanent:true})});
 var c=x.dest||x.center;if(c&&!centred){m.setView(c,12);centred=true}}
m.on('click',function(v){send({lat:v.latlng.lat,lng:v.latlng.lng})});
addEventListener('message',function(e){if(e.source===parent&&e.data&&e.data.riders)setData(e.data)});
send({ready:true});
</script>`;
export type MapData = { dest?: [number, number]; center?: [number, number]; routes?: number[][][]; selected?: number; fit?: string; trail?: number[][]; me?: number[]; follow?: boolean; places?: { name: string; lat: number; lng: number }[]; riders: { name: string; lat: number; lng: number }[] };
export type MapProps = { data: MapData; onPick?: (lat: number, lng: number) => void };
