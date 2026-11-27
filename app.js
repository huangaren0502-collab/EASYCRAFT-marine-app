/* Easycraft Marine Weather - robust data loader
   Uses Open-Meteo Marine API + Forecast API.
   Forecast summaries are calculated from hourly data to avoid daily-variable
   compatibility issues. Advisory thresholds are illustrative only.
*/
"use strict";

const SPOTS = {
  bay: { name: "Batemans Bay", lat: -35.7600, lon: 150.2500, coords: "-35.7600, 150.2500" },
  tollgate: { name: "Tollgate Island", lat: -35.7500, lon: 150.2700, coords: "-35.7500, 150.2700" },
  fad: { name: "Batemans Bay FAD", lat: -35.833333, lon: 150.377167, coords: "35° 50.000′ S, 150° 22.630′ E" }
};

let selected = "bay";
let marineData = null;
let windData = null;
let loading = false;

const $ = (id) => document.getElementById(id);
const fmt = (value, digits = 1) => {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(digits) : "—";
};
const valid = (value) => value !== null && value !== undefined && Number.isFinite(Number(value));
const direction = (degrees) => {
  if (!valid(degrees)) return "—";
  return ["北", "东北", "东", "东南", "南", "西南", "西", "西北"][Math.round(Number(degrees) / 45) % 8];
};

function toast(message) {
  const el = $("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  window.setTimeout(() => el.classList.remove("show"), 3000);
}

function setText(id, value) {
  const el = $(id);
  if (el) el.textContent = value;
}

function setSpot(key) {
  if (!SPOTS[key]) return;
  selected = key;
  document.querySelectorAll(".spot").forEach((button) => {
    button.classList.toggle("active", button.dataset.spot === key);
  });
  loadData();
}

function currentHourIndex(times) {
  if (!Array.isArray(times) || times.length === 0) return 0;
  const now = Date.now();
  let best = 0;
  let bestDiff = Infinity;
  times.forEach((time, index) => {
    const stamp = new Date(time).getTime();
    if (Number.isFinite(stamp)) {
      const diff = Math.abs(stamp - now);
      if (diff < bestDiff) {
        best = index;
        bestDiff = diff;
      }
    }
  });
  return best;
}

async function fetchJson(url, label) {
  const response = await fetch(url, { method: "GET", cache: "no-store" });
  let payload;
  try {
    payload = await response.json();
  } catch (_) {
    throw new Error(label + " 返回的不是有效 JSON（HTTP " + response.status + "）");
  }
  if (!response.ok || payload.error) {
    const reason = payload.reason || payload.message || ("HTTP " + response.status);
    throw new Error(label + " 请求失败：" + reason);
  }
  if (!payload.hourly || !Array.isArray(payload.hourly.time)) {
    throw new Error(label + " 没有返回逐小时预报数据");
  }
  return payload;
}

async function loadData() {
  if (loading) return;
  loading = true;

  const spot = SPOTS[selected];
  setText("spotName", spot.name);
  setText("coords", spot.coords);
  setText("connection", "获取预报中…");
  setText("risk", "正在获取");
  setText("riskNote", "正在连接海浪及风速预报服务");
  ["wave", "swell", "period", "wind", "gust", "direction"].forEach((id) => setText(id, "…"));

  const marineParams = new URLSearchParams({
    latitude: String(spot.lat),
    longitude: String(spot.lon),
    hourly: "wave_height,swell_wave_height,swell_wave_period",
    forecast_days: "7",
    timezone: "Australia/Sydney",
    cell_selection: "sea"
  });
  const windParams = new URLSearchParams({
    latitude: String(spot.lat),
    longitude: String(spot.lon),
    hourly: "wind_speed_10m,wind_direction_10m,wind_gusts_10m",
    forecast_days: "7",
    timezone: "Australia/Sydney",
    wind_speed_unit: "kn"
  });

  try {
    const [marine, wind] = await Promise.all([
      fetchJson("https://marine-api.open-meteo.com/v1/marine?" + marineParams.toString(), "海浪数据"),
      fetchJson("https://api.open-meteo.com/v1/forecast?" + windParams.toString(), "风速数据")
    ]);

    marineData = marine;
    windData = wind;
    render();

    setText("connection", "在线数据已更新");
    setText("updated", "更新于 " + new Date().toLocaleTimeString("zh-AU", {
      hour: "2-digit", minute: "2-digit"
    }));
  } catch (error) {
    console.error("Easycraft Marine Weather:", error);
    setText("connection", "数据获取失败");
    setText("risk", "暂无数据");
    setText("riskNote", error && error.message ? error.message : "请检查网络后重试");
    setText("updated", "数据获取失败");
    const hourly = $("hourly");
    const daily = $("daily");
    if (hourly) hourly.innerHTML = '<p class="muted">暂时无法获取逐小时预报，请稍后刷新。</p>';
    if (daily) daily.innerHTML = '<p class="muted">暂时无法获取未来 7 天预报。</p>';
    toast("暂时无法获取在线预报");
  } finally {
    loading = false;
  }
}

function render() {
  if (!marineData?.hourly || !windData?.hourly) {
    throw new Error("预报数据格式不完整");
  }

  const m = marineData.hourly;
  const w = windData.hourly;
  const index = currentHourIndex(m.time);
  const wave = m.wave_height?.[index];
  const swell = m.swell_wave_height?.[index];
  const period = m.swell_wave_period?.[index];
  const wind = w.wind_speed_10m?.[index];
  const gust = w.wind_gusts_10m?.[index];
  const dir = w.wind_direction_10m?.[index];

  setText("wave", fmt(wave) + " m");
  setText("swell", fmt(swell) + " m");
  setText("period", fmt(period, 0) + " s");
  setText("wind", fmt(wind, 0) + " kt");
  setText("gust", fmt(gust, 0) + " kt");
  setText("direction", direction(dir));

  let label = "相对较好";
  let note = "仍需核对官方预报、潮汐和实际海况";
  let cssClass = "good";
  if ((valid(wave) && wave >= 1) || (valid(gust) && gust >= 25) || (valid(wind) && wind >= 20)) {
    label = "不建议出海";
    note = "浪高或风力达到高风险参考阈值";
    cssClass = "bad";
  } else if ((valid(wave) && wave >= 0.6) || (valid(gust) && gust >= 20) ||
             (valid(wind) && wind >= 15) ||
             (valid(period) && valid(swell) && period >= 10 && swell >= 0.5)) {
    label = "谨慎评估";
    note = "条件可能较颠簸，检查风浪方向、周期及返航窗口";
    cssClass = "caution";
  }

  const risk = $("risk");
  if (risk) {
    risk.textContent = label;
    risk.className = "risk " + cssClass;
  }
  setText("riskNote", note);

  const hourlyEl = $("hourly");
  if (hourlyEl) {
    const times = m.time.slice(index, index + 24);
    hourlyEl.innerHTML = times.map((time, offset) => {
      const i = index + offset;
      return `<div class="hour">
        <b>${new Date(time).toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}</b>
        <strong>${fmt(m.wave_height?.[i])}m</strong>
        <small>涌浪 ${fmt(m.swell_wave_height?.[i])}m</small>
        <small>风 ${fmt(w.wind_speed_10m?.[i], 0)}kt</small>
      </div>`;
    }).join("");
  }

  // Build daily summaries from hourly values (local Sydney dates).
  const dailyEl = $("daily");
  if (dailyEl) {
    const byDay = new Map();
    m.time.forEach((time, i) => {
      const day = String(time).slice(0, 10);
      if (!byDay.has(day)) byDay.set(day, { wave: [], swell: [], wind: [] });
      const entry = byDay.get(day);
      if (valid(m.wave_height?.[i])) entry.wave.push(Number(m.wave_height[i]));
      if (valid(m.swell_wave_height?.[i])) entry.swell.push(Number(m.swell_wave_height[i]));
      if (valid(w.wind_speed_10m?.[i])) entry.wind.push(Number(w.wind_speed_10m[i]));
    });

    dailyEl.innerHTML = Array.from(byDay.entries()).slice(0, 7).map(([day, values]) => {
      const date = new Date(day + "T12:00:00+11:00");
      const max = (arr) => arr.length ? Math.max(...arr) : null;
      return `<div class="daily-row">
        <strong>${date.toLocaleDateString("zh-AU", { weekday: "short", day: "numeric", month: "short" })}</strong>
        <span>浪 ${fmt(max(values.wave))}m</span>
        <span>涌浪 ${fmt(max(values.swell))}m</span>
        <span>风 ${fmt(max(values.wind), 0)}kt</span>
      </div>`;
    }).join("");
  }
}

document.querySelectorAll(".spot").forEach((button) => {
  button.addEventListener("click", () => setSpot(button.dataset.spot));
});

const refreshButton = $("refreshBtn");
if (refreshButton) refreshButton.addEventListener("click", loadData);

const installButton = $("installBtn");
if (installButton) {
  installButton.addEventListener("click", () => {
    toast("请使用 Safari 分享菜单中的“添加到主屏幕”");
  });
}

window.setInterval(loadData, 30 * 60 * 1000);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.warn("Service worker registration failed:", error);
    });
  });
}

loadData();
