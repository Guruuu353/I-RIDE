export const streamHtml = (url: string, token: string, host: boolean) => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;background:#000;color:#fff;font:15px system-ui}video{width:100vw;height:100vh;object-fit:cover}#s{position:fixed;top:10px;left:10px;background:#0009;padding:8px 12px;border-radius:16px}</style>
<video id="v" autoplay playsinline ${host ? 'muted' : ''}></video><div id="s">Connecting…</div>
<script src="https://cdn.jsdelivr.net/npm/livekit-client@2.25.0/dist/livekit-client.umd.min.js"></script><script>
var v=document.getElementById('v'),s=document.getElementById('s'),L=window.LivekitClient,room=new L.Room({adaptiveStream:true});
function say(t){s.textContent=t}
room.on(L.RoomEvent.TrackSubscribed,function(t){if(t.kind==='video'){t.attach(v);say('LIVE')}else t.attach()});
room.on(L.RoomEvent.LocalTrackPublished,function(p){if(p.track.kind==='video')p.track.attach(v)});
room.on(L.RoomEvent.ParticipantConnected,count);room.on(L.RoomEvent.ParticipantDisconnected,count);
function count(){if(${host})say('LIVE · '+room.remoteParticipants.size+' watching')}
room.on(L.RoomEvent.Disconnected,function(){say('Stream ended')});
room.connect(${JSON.stringify(url)},${JSON.stringify(token)}).then(function(){
if(${host}){return room.localParticipant.setCameraEnabled(true,{facingMode:'environment'}).then(function(){return room.localParticipant.setMicrophoneEnabled(true)}).then(count)}
say('Waiting for video…')}).catch(function(e){say('Could not start: '+e.message)});
</script>`;
