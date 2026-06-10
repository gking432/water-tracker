(function () {
  "use strict";

  const STORAGE_KEY = "waterTracker";
  const OZ_PER_GALLON = 128;

  const DEFAULTS = {
    bottleSizeOz: 24,
    dailyGoalOz: 128,
    targetHour: 21,
    targetMinute: 0,
    weeklyGoalGallons: 7,
  };

  let state = loadState();
  let historyPeriod = "days";

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  function todayKey() {
    const d = new Date();
    return formatDateKey(d);
  }

  function formatDateKey(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          settings: { ...DEFAULTS, ...parsed.settings },
          dailyLogs: parsed.dailyLogs || {},
        };
      }
    } catch (_) {}
    return { settings: { ...DEFAULTS }, dailyLogs: {} };
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function getDayLog(key) {
    if (!state.dailyLogs[key]) {
      state.dailyLogs[key] = { totalOz: 0, entries: [] };
    }
    return state.dailyLogs[key];
  }

  function ozToGallons(oz) {
    return (oz / OZ_PER_GALLON).toFixed(1);
  }

  function formatTime12(h, m) {
    const period = h >= 12 ? "PM" : "AM";
    const hour = h % 12 || 12;
    return `${hour}:${String(m).padStart(2, "0")} ${period}`;
  }

  function getPaceStatus(totalOz, settings) {
    const now = new Date();
    const { dailyGoalOz, targetHour, targetMinute } = settings;

    const target = new Date(now);
    target.setHours(targetHour, targetMinute, 0, 0);

    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);

    if (totalOz >= dailyGoalOz) {
      return { text: "Daily goal reached!", class: "done" };
    }

    if (now >= target) {
      const short = dailyGoalOz - totalOz;
      return {
        text: `Past ${formatTime12(targetHour, targetMinute)} — ${short} oz to go`,
        class: "missed",
      };
    }

    const elapsed = now - dayStart;
    const windowMs = target - dayStart;
    const expectedOz = (elapsed / windowMs) * dailyGoalOz;
    const diff = totalOz - expectedOz;

    if (Math.abs(diff) < 4) {
      return {
        text: `On track for ${formatTime12(targetHour, targetMinute)}`,
        class: "on-track",
      };
    }
    if (diff > 0) {
      return {
        text: `Ahead of pace (+${Math.round(diff)} oz)`,
        class: "ahead",
      };
    }
    return {
      text: `Behind pace (${Math.round(-diff)} oz) — drink up!`,
      class: "behind",
    };
  }

  function getWeekStart(d) {
    const date = new Date(d);
    const day = date.getDay();
    date.setDate(date.getDate() - day);
    date.setHours(0, 0, 0, 0);
    return date;
  }

  function getWeekKey(d) {
    return formatDateKey(getWeekStart(d));
  }

  function getMonthKey(d) {
    const date = new Date(d);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  }

  function sumOzInRange(startKey, endKey) {
    let total = 0;
    const keys = Object.keys(state.dailyLogs).sort();
    for (const key of keys) {
      if (key >= startKey && key <= endKey) {
        total += state.dailyLogs[key].totalOz;
      }
    }
    return total;
  }

  function getCurrentWeekTotal() {
    const start = getWeekStart(new Date());
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return sumOzInRange(formatDateKey(start), formatDateKey(end));
  }

  function logWater() {
    const log = getDayLog(todayKey());
    const oz = state.settings.bottleSizeOz;
    log.entries.push({ oz, timestamp: new Date().toISOString() });
    log.totalOz += oz;
    saveState();
    renderHome();
    if (navigator.vibrate) navigator.vibrate(30);
  }

  function subtractWater() {
    const log = getDayLog(todayKey());
    if (log.totalOz <= 0) return;
    const oz = state.settings.bottleSizeOz;
    if (log.entries.length > 0) {
      const last = log.entries.pop();
      log.totalOz = Math.max(0, log.totalOz - last.oz);
    } else {
      log.totalOz = Math.max(0, log.totalOz - oz);
    }
    saveState();
    renderHome();
    if (navigator.vibrate) navigator.vibrate(20);
  }

  function renderHome() {
    const { settings } = state;
    const log = getDayLog(todayKey());
    const total = log.totalOz;
    const pct = Math.min(100, (total / settings.dailyGoalOz) * 100);

    $("#progress-text").textContent = `${total} / ${settings.dailyGoalOz} oz`;
    $("#progress-gallons").textContent = `${ozToGallons(total)} gal`;
    $("#progress-fill").style.width = `${pct}%`;

    const bar = $(".progress-bar");
    bar.setAttribute("aria-valuemax", settings.dailyGoalOz);
    bar.setAttribute("aria-valuenow", total);

    const pace = getPaceStatus(total, settings);
    const paceEl = $("#pace-status");
    paceEl.textContent = pace.text;
    paceEl.className = `pace-status ${pace.class}`;

    $("#btn-log-label").textContent = `+ ${settings.bottleSizeOz} oz`;
    $("#btn-subtract-label").textContent = `− ${settings.bottleSizeOz} oz`;
    $("#btn-subtract").disabled = total <= 0;

    const weekTotal = getCurrentWeekTotal();
    const weekGoalOz = settings.weeklyGoalGallons * OZ_PER_GALLON;
    const weekPct = Math.min(100, (weekTotal / weekGoalOz) * 100);
    $("#week-mini-fill").style.width = `${weekPct}%`;
    $("#week-mini-text").textContent = `${ozToGallons(weekTotal)} / ${settings.weeklyGoalGallons} gal`;
  }

  function formatDisplayDate(key) {
    const [y, m, d] = key.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    const today = todayKey();
    const yesterday = formatDateKey(new Date(Date.now() - 86400000));
    if (key === today) return "Today";
    if (key === yesterday) return "Yesterday";
    return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  }

  function formatWeekLabel(weekStartKey) {
    const [y, m, d] = weekStartKey.split("-").map(Number);
    const start = new Date(y, m - 1, d);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    const opts = { month: "short", day: "numeric" };
    const currentWeek = getWeekKey(new Date());
    const prefix = weekStartKey === currentWeek ? "This week · " : "";
    return `${prefix}${start.toLocaleDateString(undefined, opts)} – ${end.toLocaleDateString(undefined, opts)}`;
  }

  function formatMonthLabel(monthKey) {
    const [y, m] = monthKey.split("-").map(Number);
    const date = new Date(y, m - 1, 1);
    const current = getMonthKey(new Date());
    const prefix = monthKey === current ? "This month · " : "";
    return prefix + date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  }

  function goalBadge(actualOz, goalOz) {
    if (actualOz >= goalOz) return { text: "Goal hit", class: "badge-hit" };
    if (actualOz >= goalOz * 0.75) return { text: "Close", class: "badge-partial" };
    return { text: "Missed", class: "badge-miss" };
  }

  function renderHistory() {
    const list = $("#history-list");
    const { settings } = state;
    const dailyGoal = settings.dailyGoalOz;
    const weeklyGoalOz = settings.weeklyGoalGallons * OZ_PER_GALLON;

    if (historyPeriod === "days") {
      const keys = Object.keys(state.dailyLogs).sort().reverse().slice(0, 60);
      if (keys.length === 0) {
        list.innerHTML = '<li class="history-empty">No days logged yet. Tap the button!</li>';
        return;
      }
      list.innerHTML = keys
        .map((key) => {
          const oz = state.dailyLogs[key].totalOz;
          const badge = goalBadge(oz, dailyGoal);
          const bottles = state.dailyLogs[key].entries.length;
          return `
            <li class="history-item">
              <div>
                <div class="history-item-label">${formatDisplayDate(key)}</div>
                <div class="history-item-sub">${bottles} bottle${bottles !== 1 ? "s" : ""}</div>
              </div>
              <div class="history-item-right">
                <div class="history-item-amount">${ozToGallons(oz)} gal</div>
                <span class="history-item-badge ${badge.class}">${badge.text}</span>
              </div>
            </li>`;
        })
        .join("");
      return;
    }

    if (historyPeriod === "weeks") {
      const weekMap = {};
      for (const key of Object.keys(state.dailyLogs)) {
        const wk = getWeekKey(new Date(key + "T12:00:00"));
        weekMap[wk] = (weekMap[wk] || 0) + state.dailyLogs[key].totalOz;
      }
      const weeks = Object.keys(weekMap).sort().reverse().slice(0, 26);
      if (weeks.length === 0) {
        list.innerHTML = '<li class="history-empty">No weeks logged yet.</li>';
        return;
      }
      list.innerHTML = weeks
        .map((wk) => {
          const oz = weekMap[wk];
          const badge = goalBadge(oz, weeklyGoalOz);
          const daysLogged = Object.keys(state.dailyLogs).filter(
            (k) => getWeekKey(new Date(k + "T12:00:00")) === wk
          ).length;
          return `
            <li class="history-item">
              <div>
                <div class="history-item-label">${formatWeekLabel(wk)}</div>
                <div class="history-item-sub">${daysLogged} day${daysLogged !== 1 ? "s" : ""} logged</div>
              </div>
              <div class="history-item-right">
                <div class="history-item-amount">${ozToGallons(oz)} / ${settings.weeklyGoalGallons} gal</div>
                <span class="history-item-badge ${badge.class}">${badge.text}</span>
              </div>
            </li>`;
        })
        .join("");
      return;
    }

    if (historyPeriod === "months") {
      const monthMap = {};
      for (const key of Object.keys(state.dailyLogs)) {
        const mk = getMonthKey(new Date(key + "T12:00:00"));
        monthMap[mk] = (monthMap[mk] || 0) + state.dailyLogs[key].totalOz;
      }
      const months = Object.keys(monthMap).sort().reverse().slice(0, 12);
      if (months.length === 0) {
        list.innerHTML = '<li class="history-empty">No months logged yet.</li>';
        return;
      }
      const monthlyGoalOz = weeklyGoalOz * 4.33;
      list.innerHTML = months
        .map((mk) => {
          const oz = monthMap[mk];
          const badge = goalBadge(oz, monthlyGoalOz);
          const daysLogged = Object.keys(state.dailyLogs).filter(
            (k) => getMonthKey(new Date(k + "T12:00:00")) === mk
          ).length;
          return `
            <li class="history-item">
              <div>
                <div class="history-item-label">${formatMonthLabel(mk)}</div>
                <div class="history-item-sub">${daysLogged} day${daysLogged !== 1 ? "s" : ""} logged</div>
              </div>
              <div class="history-item-right">
                <div class="history-item-amount">${ozToGallons(oz)} gal</div>
                <span class="history-item-badge ${badge.class}">${badge.text}</span>
              </div>
            </li>`;
        })
        .join("");
    }
  }

  function renderSettings() {
    const s = state.settings;
    $("#setting-bottle").value = s.bottleSizeOz;
    $("#setting-daily").value = s.dailyGoalOz;
    $("#setting-target-time").value = `${String(s.targetHour).padStart(2, "0")}:${String(s.targetMinute).padStart(2, "0")}`;
    $("#setting-weekly").value = s.weeklyGoalGallons;
    renderHistory();
  }

  function saveSettingsFromForm() {
    state.settings.bottleSizeOz = Math.max(1, parseInt($("#setting-bottle").value, 10) || DEFAULTS.bottleSizeOz);
    state.settings.dailyGoalOz = Math.max(1, parseInt($("#setting-daily").value, 10) || DEFAULTS.dailyGoalOz);
    const timeVal = $("#setting-target-time").value || "21:00";
    const [h, m] = timeVal.split(":").map(Number);
    state.settings.targetHour = h;
    state.settings.targetMinute = m;
    state.settings.weeklyGoalGallons = Math.max(0.5, parseFloat($("#setting-weekly").value) || DEFAULTS.weeklyGoalGallons);
    saveState();
    renderHome();
  }

  function showView(id) {
    $$(".view").forEach((v) => v.classList.remove("active"));
    $(`#view-${id}`).classList.add("active");
  }

  function init() {
    $("#btn-log").addEventListener("click", logWater);
    $("#btn-subtract").addEventListener("click", subtractWater);

    $("#btn-settings").addEventListener("click", () => {
      renderSettings();
      showView("settings");
    });

    $("#btn-back-settings").addEventListener("click", () => {
      saveSettingsFromForm();
      showView("home");
    });

    ["setting-bottle", "setting-daily", "setting-target-time", "setting-weekly"].forEach((id) => {
      $(`#${id}`).addEventListener("change", () => {
        saveSettingsFromForm();
        renderHistory();
      });
    });

    $$(".history-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        $$(".history-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        historyPeriod = tab.dataset.period;
        renderHistory();
      });
    });

    renderHome();

    setInterval(renderHome, 60000);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
