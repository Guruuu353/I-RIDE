export const tripHtml = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<style>html,body,#m{height:100%;margin:0}</style><div id="m"></div><script>
var m=L.map('m').setView([0,20],2),g=L.layerGroup().addTo(m),centred=false;
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(m);
function send(o){var s=JSON.stringify(o);window.ReactNativeWebView?window.ReactNativeWebView.postMessage(s):parent.postMessage(s,'*')}
function setData(x){g.clearLayers();
 if(x.dest)L.marker(x.dest).addTo(g).bindTooltip('Destination');
 x.riders.forEach(function(r){var e=document.createElement('span');e.textContent=r.name;
  L.circleMarker([r.lat,r.lng],{color:'#e85d04'}).addTo(g).bindTooltip(e,{permanent:true})});
 var c=x.dest||x.center;if(c&&!centred){m.setView(c,12);centred=true}}
m.on('click',function(v){send({lat:v.latlng.lat,lng:v.latlng.lng})});
addEventListener('message',function(e){if(e.source===parent&&e.data&&e.data.riders)setData(e.data)});
send({ready:true});
</script>`;
export type MapData = { dest?: [number, number]; center?: [number, number]; riders: { name: string; lat: number; lng: number }[] };
export type MapProps = { data: MapData; onPick?: (lat: number, lng: number) => void };
