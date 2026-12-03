/* Easycraft Marine Weather v2.2
   Forecast focus: the next three Sydney-local calendar days (today excluded).
   Open-Meteo Marine API + Forecast API. Advisory thresholds are illustrative,
   not official boating safety limits.
*/
"use strict";

const SPOTS = {
  bay: { name: "Batemans Bay", lat: -35.7600, lon: 150.2500, coords: "-35.7600, 150.2500" },
  tollgate: { name: "Tollgate Island", lat: -35.7500, lon: 150.2700, coords: "-35.7500, 150.2700" },
  fad: { name: "Batemans Bay FAD", lat: -35.833333, lon: 150.377167, coords: "35° 50.000′ S, 150° 22.630′ E" }
};

const TIME_ZONE = "Australia/Sydney";
const FORECAST_DAYS = 3; // Tomorrow + the following two Sydney-local dates
let selected = "bay";
let marineData = null;
let windData = null;
let loading = false;

const $ = (id) => document.getElementById(id);
const fmt = (value, digits = 1) => {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(digits) : "—";
};
const valid = (value) => value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
const direction = (degrees) => {
  if (!valid(degrees)) return "—";
  return ["北", "东北", "东", "东南", "南", "西南", "西", "西北"][Math.round(Number(degrees) / 45) % 8];
};
const maxOf = (values) => {
  const nums = values.filter(valid).map(Number);
  return nums.length ? Math.max(...nums) : null;
};

function sydneyDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}
function addDays(dateKey, count) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + count, 12));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}
function formatDay(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "UTC", weekday: "long", month: "numeric", day: "numeric"
  }).format(date);
}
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
async function fetchJson(url, label) {
  const response = await fetch(url, { method: "GET", cache: "no-store" });
  let payload;
  try {
    payload = await response.json();
  } catch (_) {
    throw new Error(`${label} 返回的不是有效 JSON（HTTP ${response.status}）`);
  }
  if (!response.ok || payload.error) {
    throw new Error(`${label} 请求失败：${payload.reason || payload.message || `HTTP ${response.status}`}`);
  }
  if (!payload.hourly || !Array.isArray(payload.hourly.time)) {
    throw new Error(`${label} 没有返回逐小时预报数据`);
  }
  return payload;
}

async function loadData() {
  if (loading) return;
  loading = true;
  const spot = SPOTS[selected];
  setText("spotName", spot.name);
  setText("coords", spot.coords);
  setText("connection", "正在获取未来三天预报…");
  setText("risk", "查看每日建议");
  setText("riskNote", "未来三天分别评估、互不平均；请查看你计划出海日期对应的独立建议。");
  ["wave", "swell", "period", "wind", "gust", "direction"].forEach((id) => setText(id, "…"));

  const common = {
    latitude: String(spot.lat),
    longitude: String(spot.lon),
    forecast_days: "4",
    timezone: TIME_ZONE
  };
  const marineParams = new URLSearchParams({
    ...common,
    hourly: "wave_height,swell_wave_height,swell_wave_period",
    cell_selection: "sea"
  });
  const windParams = new URLSearchParams({
    ...common,
    hourly: "wind_speed_10m,wind_direction_10m,wind_gusts_10m",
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

    setText("connection", "在线数据已更新（仅显示未来三天）");
    setText("updated", "更新于 " + new Date().toLocaleTimeString("zh-AU", {
      hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE
    }));
  } catch (error) {
    console.error("Easycraft Marine Weather:", error);
    setText("connection", "数据获取失败");
    setText("risk", "暂无数据");
    setText("riskNote", error?.message || "请检查网络后重试");
    setText("updated", "数据获取失败");
    const hourly = $("hourly");
    const daily = $("daily");
    if (hourly) hourly.innerHTML = '<p class="muted">暂时无法获取未来三天逐小时预报，请稍后刷新。</p>';
    if (daily) daily.innerHTML = '<p class="muted">暂时无法获取未来三天评估。</p>';
    toast("暂时无法获取在线预报");
  } finally {
    loading = false;
  }
}

function assess(day) {
  const high = (valid(day.wave) && day.wave >= 1) ||
    (valid(day.gust) && day.gust >= 25) ||
    (valid(day.wind) && day.wind >= 20);
  if (high) {
    return { level: 2, label: "不建议出海", note: "浪高或风力达到较高风险参考阈值", css: "bad" };
  }
  const caution = (valid(day.wave) && day.wave >= 0.6) ||
    (valid(day.gust) && day.gust >= 20) ||
    (valid(day.wind) && day.wind >= 15) ||
    (valid(day.period) && valid(day.swell) && day.period >= 10 && day.swell >= 0.5);
  if (caution) {
    return { level: 1, label: "谨慎评估", note: "可能较颠簸；检查风浪方向、周期及返航窗口", css: "caution" };
  }
  return { level: 0, label: "相对较好", note: "指标未触发本应用的提示阈值，仍须核对官方预报", css: "good" };
}

function render() {
  if (!marineData?.hourly || !windData?.hourly) throw new Error("预报数据格式不完整");
  const m = marineData.hourly;
  const w = windData.hourly;
  const today = sydneyDateKey();
  const wantedDays = [addDays(today, 1), addDays(today, 2), addDays(today, 3)];
  const windIndex = new Map((w.time || []).map((time, i) => [time, i]));
  const records = [];

  (m.time || []).forEach((time, mi) => {
    const dayKey = String(time).slice(0, 10);
    if (!wantedDays.includes(dayKey)) return;
    const wi = windIndex.get(time);
    records.push({
      time, dayKey, mi, wi,
      wave: m.wave_height?.[mi],
      swell: m.swell_wave_height?.[mi],
      period: m.swell_wave_period?.[mi],
      wind: wi === undefined ? null : w.wind_speed_10m?.[wi],
      gust: wi === undefined ? null : w.wind_gusts_10m?.[wi],
      direction: wi === undefined ? null : w.wind_direction_10m?.[wi]
    });
  });

  const days = wantedDays.map((dayKey) => {
    const hours = records.filter((r) => r.dayKey === dayKey);
    if (!hours.length) throw new Error(`${formatDay(dayKey)} 的预报数据不完整，请稍后刷新`);
    const day = {
      dayKey, hours,
      wave: maxOf(hours.map((r) => r.wave)),
      swell: maxOf(hours.map((r) => r.swell)),
      period: maxOf(hours.map((r) => r.period)),
      wind: maxOf(hours.map((r) => r.wind)),
      gust: maxOf(hours.map((r) => r.gust)),
      direction: hours.find((r) => valid(r.direction))?.direction ?? null
    };
    day.assessment = assess(day);
    return day;
  });

  // Dashboard tiles show tomorrow's daily maxima only, never a three-day summary.
  const first = days[0];
  const setMetricLabel = (id, label) => {
    const valueEl = $(id);
    const labelEl = valueEl?.closest(".metric")?.querySelector(".label");
    if (labelEl) labelEl.textContent = label;
  };
  setMetricLabel("wind", "明天最高风速 Wind");
  setMetricLabel("wave", "明天最高浪高 Wave");
  setMetricLabel("swell", "明天最高涌浪 Swell");
  setText("wave", fmt(first.wave) + " m");
  setText("swell", fmt(first.swell) + " m");
  setText("period", fmt(first.period, 0) + " s");
  setText("wind", fmt(first.wind, 0) + " kt");
  setText("gust", fmt(first.gust, 0) + " kt");
  setText("direction", direction(first.direction));

  // Deliberately no combined three-day verdict: each date is assessed independently.
  const risk = $("risk");
  if (risk) {
    risk.textContent = "查看每日建议";
    risk.className = "risk";
  }
  setText("riskNote", "未来三天分别评估、互不平均。请根据计划出海的具体日期，查看下方当天的建议和说明。");

  const dailyEl = $("daily");
  if (dailyEl) {
    dailyEl.innerHTML = days.map((day) => `
      <div class="daily-row">
        <strong>${formatDay(day.dayKey)}</strong>
        <span class="daily-recommendation ${day.assessment.css}">${day.assessment.label}</span>
        <span class="daily-note">${day.assessment.note}</span>
        <span>最高浪高 ${fmt(day.wave)}m</span>
        <span>最高涌浪 ${fmt(day.swell)}m</span>
        <span>涌浪周期 ${fmt(day.period, 0)}s</span>
        <span>最高风速 ${fmt(day.wind, 0)}kt</span>
        <span>最大阵风 ${fmt(day.gust, 0)}kt</span>
      </div>
    `).join("");
  }

  const hourlyEl = $("hourly");
  if (hourlyEl) {
    hourlyEl.innerHTML = days.map((day) => `
      <section class="forecast-day">
        <h3>${formatDay(day.dayKey)} · 逐小时</h3>
        <div class="hourly-day">
          ${day.hours.map((hour) => `
            <div class="hour">
              <b>${String(hour.time).slice(11, 16)}</b>
              <strong>${fmt(hour.wave)}m</strong>
              <small>涌浪 ${fmt(hour.swell)}m</small>
              <small>风 ${fmt(hour.wind, 0)}kt</small>
              <small>阵风 ${fmt(hour.gust, 0)}kt</small>
            </div>
          `).join("")}
        </div>
      </section>
    `).join("");
  }
}

document.querySelectorAll(".spot").forEach((button) => {
  button.addEventListener("click", () => setSpot(button.dataset.spot));
});
const refreshButton = $("refreshBtn");
if (refreshButton) refreshButton.addEventListener("click", loadData);
const installButton = $("installBtn");
if (installButton) {
  installButton.addEventListener("click", () => toast("请使用 Safari 分享菜单中的“添加到主屏幕”"));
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
