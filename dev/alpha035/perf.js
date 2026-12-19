/* Opt-in diagnostics, ?rpb-perf=1. Does not drive the musical clock. */
(()=>{"use strict";
const forced=new URLSearchParams(location.search).get("rpb-perf")==="1",key="rpb.perf.enabled.v1";
const toggle=document.getElementById("rpbPerfToggle"),readout=document.getElementById("rpbPerfStatus");
let enabled=forced,lastSnapshot=null;try{enabled=forced||localStorage.getItem(key)==="1"}catch{}
if(toggle){toggle.checked=enabled;toggle.disabled=forced;toggle.onchange=()=>{enabled=toggle.checked;try{localStorage.setItem(key,enabled?"1":"0")}catch{}reset();if(readout)readout.textContent=enabled?"Se medirá durante la próxima partida.":"Diagnóstico desactivado.";};}
if(readout&&enabled)readout.textContent="Se medirá durante la próxima partida.";
const frame=[],draw=[];let previous=null,lastReport=0,panel;
const push=(arr,n)=>{if(!Number.isFinite(n)||n<0)return;arr.push(n);if(arr.length>180)arr.shift()};
const percentile=(arr,p)=>{if(!arr.length)return 0;const sorted=[...arr].sort((a,b)=>a-b);return sorted[Math.min(sorted.length-1,Math.ceil(sorted.length*p)-1)]};
const mean=arr=>arr.length?arr.reduce((a,b)=>a+b,0)/arr.length:0;
function snapshot(){
 const avg=mean(frame),video=document.getElementById("bg");
 const quality=video&&!video.paused&&video.getVideoPlaybackQuality?.();
 return {
  samples:frame.length,fps:avg?Math.round(1000/avg):0,
  frameP95:percentile(frame,.95),drawP95:percentile(draw,.95),
  slowFrames:frame.filter(ms=>ms>50).length,
  videoDrops:quality?.totalVideoFrames?quality.droppedVideoFrames:null,
  videoFrames:quality?.totalVideoFrames||0,
  backend:window.CherryMotion?.backend?.()||"unknown",notes:window.RPBPixiNotes?.status?.()||"dom",
  width:innerWidth,height:innerHeight
 };
}
function start(){if(!enabled)return null;const now=performance.now();if(previous!==null){const gap=now-previous;if(gap>1000||document.hidden){frame.length=0;draw.length=0}else push(frame,gap)}previous=now;return now}
function end(now){if(now===null||!enabled)return;push(draw,performance.now()-now);if(now-lastReport<1000)return;lastReport=now;const s=snapshot();lastSnapshot=s;
const drops=s.videoDrops===null?"":" · Vídeo perdido "+s.videoDrops+"/"+s.videoFrames;
const slow="Más de 50 ms · "+s.slowFrames+"/"+s.samples;
if(readout)readout.textContent=s.fps+" FPS · fotograma p95 "+s.frameP95.toFixed(1)+" ms · "+s.notes+" · "+slow+drops;
if(!panel){panel=document.createElement("output");panel.id="rpbPerfOverlay";panel.setAttribute("aria-label","Diagnóstico gráfico");panel.style.cssText="position:fixed;right:8px;top:8px;padding:8px 10px;background:#111827e8;color:#fff;font:11px/1.5 monospace;z-index:1450;border:1px solid #68728c;border-radius:7px;pointer-events:none;white-space:pre";document.body.append(panel)}
panel.hidden=false;
panel.textContent="RPB · "+s.backend+" · "+s.notes+"\n"+s.fps+" FPS · p95 "+s.frameP95.toFixed(1)+" ms\nDibujo p95 "+s.drawP95.toFixed(1)+" ms · "+s.width+" × "+s.height+"\n"+slow+(drops?"\n"+drops.slice(3):"");
}
function reset(){previous=null;lastReport=0;frame.length=0;draw.length=0;if(panel)panel.hidden=true}
document.addEventListener("visibilitychange",reset);window.RPBPerf={start,end,reset,snapshot,last:()=>lastSnapshot};
})();