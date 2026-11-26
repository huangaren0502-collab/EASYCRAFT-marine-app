const SPOTS={
 bay:{name:"Batemans Bay",lat:-35.7600,lon:150.2500,coords:"-35.7600, 150.2500"},
 tollgate:{name:"Tollgate Island",lat:-35.7500,lon:150.2700,coords:"-35.7500, 150.2700"},
 fad:{name:"Batemans Bay FAD",lat:-35.833333,lon:150.377167,coords:"35° 50.000′ S, 150° 22.630′ E"}
};
let selected="bay", marineData=null, windData=null, deferredInstall=null;
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>Number.isFinite(Number(v))?Number(v).toFixed(d):"—";
const direction=d=>{if(!Number.isFinite(Number(d)))return"—";return ["北","东北","东","东南","南","西南","西","西北"][Math.round(Number(d)/45)%8]};
function toast(s){$("toast").textContent=s;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2600)}
function setSpot(key){selected=key;document.querySelectorAll(".spot").forEach(b=>b.classList.toggle("active",b.dataset.spot===key));loadData()}
async function loadData(){
 const s=SPOTS[selected];$("spotName").textContent=s.name;$("coords").textContent=s.coords;$("connection").textContent="获取预报中…";
 $("wave").textContent=$("swell").textContent=$("period").textContent=$("wind").textContent=$("gust").textContent=$("direction").textContent="…";
 const marineURL=`https://marine-api.open-meteo.com/v1/marine?latitude=${s.lat}&longitude=${s.lon}&hourly=wave_height,wave_direction,wave_period,wind_wave_height,swell_wave_height,swell_wave_period&daily=wave_height_max,swell_wave_height_max,wave_period_max&forecast_days=7&timezone=Australia%2FSydney&cell_selection=sea`;
 const windURL=`https://api.open-meteo.com/v1/forecast?latitude=${s.lat}&longitude=${s.lon}&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m&daily=wind_speed_10m_max,wind_gusts_10m_max&forecast_days=7&timezone=Australia%2FSydney&wind_speed_unit=kn`;
 try{
  const [mr,wr]=await Promise.all([fetch(marineURL),fetch(windURL)]);
  if(!mr.ok||!wr.ok)throw new Error("天气服务暂时不可用");
  const [m,w]=await Promise.all([mr.json(),wr.json()]);
  marineData=m;windData=w;render();
  $("connection").textContent="在线数据已更新";$("updated").textContent="更新于 "+new Date().toLocaleTimeString("zh-AU",{hour:"2-digit",minute:"2-digit"});
 }catch(e){$("connection").textContent="连接失败";$("risk").textContent="暂无数据";$("riskNote").textContent=e.message+"。请检查网络后刷新。";$("updated").textContent="数据获取失败";toast("暂时无法获取在线预报")}
}
function render(){
 const m=marineData.hourly,w=windData.hourly;
 const idx=m.time.findIndex(t=>new Date(t)>=new Date());const i=Math.max(0,idx);
 const wave=m.wave_height?.[i],swell=m.swell_wave_height?.[i],period=m.swell_wave_period?.[i]??m.wave_period?.[i],wind=w.wind_speed_10m?.[i],gust=w.wind_gusts_10m?.[i],dir=w.wind_direction_10m?.[i];
 $("wave").textContent=fmt(wave)+" m";$("swell").textContent=fmt(swell)+" m";$("period").textContent=fmt(period,0)+" s";$("wind").textContent=fmt(wind,0)+" kt";$("gust").textContent=fmt(gust,0)+" kt";$("direction").textContent=direction(dir);
 let label="相对较好",note="仍需核对官方预报、潮汐和实际海况",cls="good";
 if(wave>=1||gust>=25||wind>=20){label="不建议出海";note="浪高或风力达到高风险参考阈值";cls="bad"}
 else if(wave>=.6||gust>=20||wind>=15||(period>=10&&swell>=.5)){label="谨慎评估";note="条件可能较颠簸，检查风浪方向、周期及返航窗口";cls="caution"}
 $("risk").textContent=label;$("risk").className="risk "+cls;$("riskNote").textContent=note;
 const hours=m.time.slice(i,i+24);$("hourly").innerHTML=hours.map((t,n)=>{const k=i+n;return `<div class="hour"><b>${new Date(t).toLocaleTimeString("en-AU",{hour:"2-digit",minute:"2-digit"})}</b><strong>${fmt(m.wave_height?.[k])}m</strong><small>涌浪 ${fmt(m.swell_wave_height?.[k])}m</small><small>风 ${fmt(w.wind_speed_10m?.[k],0)}kt</small></div>`}).join("");
 const d=m.time.slice(0,0);const md=m.daily,wd=windData.daily;
 $("daily").innerHTML=md.time.map((t,n)=>`<div class="daily-row"><strong>${new Date(t+"T12:00:00").toLocaleDateString("zh-AU",{weekday:"short",day:"numeric",month:"short"})}</strong><span>浪 ${fmt(md.wave_height_max?.[n])}m</span><span>涌浪 ${fmt(md.swell_wave_height_max?.[n])}m</span><span>风 ${fmt(wd.wind_speed_10m_max?.[n],0)}kt</span></div>`).join("");
}
document.querySelectorAll(".spot").forEach(b=>b.addEventListener("click",()=>setSpot(b.dataset.spot)));
$("refreshBtn").addEventListener("click",loadData);
setInterval(loadData,30*60*1000);
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstall=e;$("installBtn").hidden=false});
$("installBtn").addEventListener("click",async()=>{if(!deferredInstall){toast("请使用浏览器菜单中的“添加到主屏幕”");return}deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;$("installBtn").hidden=true});
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
loadData();