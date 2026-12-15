/* =========================================================
   交互原型逻辑
   ========================================================= */
(function () {
  "use strict";

  const D = window.DEMO;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const esc = (value) => String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));

  const icon = (name, cls = "ic") => `<svg class="${cls}" aria-hidden="true"><use href="#${name}"></use></svg>`;

  const state = {
    page: "overview",
    overviewRange: 30,
    penetrationLevel: "province",
    extTab: "credit",
    traderFilters: { q: "", institution: "all", type: "all", risk: "all" },
    signalFilters: { status: "all", dimension: "all", severity: "all", q: "", overdue: false, page: 1, pageSize: 9 },
    modelFilters: { dimension: "all", q: "", page: 1, pageSize: 10 }
  };

  const pageTitles = {
    overview: "监测总览",
    market: "市场风险",
    operation: "操作风险",
    compliance: "合规风险",
    extension: "延伸监测",
    traders: "交易员画像",
    signals: "预警信号闭环",
    models: "模型与阈值",
    reports: "报表中心"
  };

  const severityTone = { "高": "badge-red", "中": "badge-amber", "低": "badge-blue" };
  const riskTone = {
    "正常": "badge-green", "达标": "badge-green", "完整": "badge-green", "合规": "badge-green", "已闭环": "badge-green",
    "预警": "badge-amber", "关注": "badge-amber", "持续关注": "badge-amber", "待审阅": "badge-amber", "待完善": "badge-amber",
    "超限": "badge-red", "禁投": "badge-red", "严限": "badge-red", "待触发": "badge-red",
    "待审核": "badge-amber", "待分配": "badge-blue", "处理中": "badge-blue", "待解除": "badge-navy",
    "已生成": "badge-green", "按需生成": "badge-blue", "落实中": "badge-blue"
  };

  let chartSeq = 0;
  let lastFocused = null;
  let activeOverlay = null;
  const tooltip = $("#chartTooltip");

  /* =========================================================
     Utilities
     ========================================================= */
  function deltaBadge(text, tone) {
    return `<span class="badge ${tone || ""}">${esc(text)}</span>`;
  }

  function badge(text, tone) {
    return `<span class="badge ${tone || riskTone[text] || ""}">${esc(text)}</span>`;
  }

  function severityBadge(severity) {
    return `<span class="badge ${severityTone[severity] || ""}">${esc(severity)}</span>`;
  }

  function statusBadge(signal) {
    const key = D.statusOf(signal);
    const tone = key === "closed" ? "badge-green" : key === "pending_release" ? "badge-navy" : key === "pending_assign" || key === "processing" ? "badge-blue" : "badge-amber";
    return `<span class="badge ${tone}">${D.statusLabel(signal)}</span>`;
  }

  function dimBadge(dimension) {
    const meta = D.dimensionMeta[dimension] || { short: dimension, color: "#64748b", soft: "#eef2f7" };
    return `<span class="badge" style="background:${meta.soft};color:${meta.color}">${esc(meta.short)}</span>`;
  }

  function formatCellValue(value) {
    return value === null || value === undefined || value === "" ? "—" : esc(value);
  }

  function formatUnitValue(value, unit) {
    return `${formatCellValue(value)}${unit ? `<small> ${esc(unit)}</small>` : ""}`;
  }

  function nowClock() {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return hh + ":" + mm;
  }

  function showTooltip(html, event) {
    tooltip.innerHTML = html;
    tooltip.hidden = false;
    positionTooltip(event);
  }

  function positionTooltip(event) {
    if (tooltip.hidden) return;
    const pad = 12;
    const rect = tooltip.getBoundingClientRect();
    let x = event.clientX + 14;
    let y = event.clientY - 12;
    if (x + rect.width > window.innerWidth - pad) x = event.clientX - rect.width - 14;
    if (y + rect.height > window.innerHeight - pad) y = window.innerHeight - rect.height - pad;
    if (y < pad) y = pad;
    if (x < pad) x = pad;
    tooltip.style.left = x + "px";
    tooltip.style.top = y + "px";
  }

  function hideTooltip() {
    tooltip.hidden = true;
  }

  function deltaText(direction) {
    return direction === "down" ? "下降" : direction === "up" ? "上升" : "";
  }

  /* =========================================================
     Chart helpers
     ========================================================= */
  function niceStep(maxValue, targetTicks = 4) {
    const raw = Math.max(maxValue, 1) / targetTicks;
    const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
    const normalized = raw / magnitude;
    let step;
    if (normalized <= 1) step = 1;
    else if (normalized <= 2) step = 2;
    else if (normalized <= 5) step = 5;
    else step = 10;
    return step * magnitude;
  }

  function formatTick(value) {
    if (Number.isInteger(value)) return String(value);
    if (Math.abs(value) < 10) return value.toFixed(1);
    return String(Math.round(value));
  }

  function pickTickIndices(length, maxTicks = 6) {
    if (length <= maxTicks) return Array.from({ length }, (_, i) => i);
    const set = new Set([0, length - 1]);
    for (let k = 1; k < maxTicks - 1; k += 1) {
      set.add(Math.round((k * (length - 1)) / (maxTicks - 1)));
    }
    return Array.from(set).sort((a, b) => a - b);
  }

  function smoothPath(points) {
    if (!points.length) return "";
    if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i += 1) {
      const p0 = points[i - 1] || points[i];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2] || p2;
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return d;
  }

  function renderLineChart(container, config) {
    if (!container) return;
    const labels = config.labels || [];
    const series = (config.series || []).filter((s) => s && Array.isArray(s.data) && s.data.length);
    if (!labels.length || !series.length) {
      container.innerHTML = '<div class="chart-empty">暂无数据</div>';
      return;
    }
    const width = 760;
    const height = config.height || 270;
    const pad = { l: 40, r: 16, t: 20, b: 28 };
    const plotW = width - pad.l - pad.r;
    const plotH = height - pad.t - pad.b;
    const allValues = series.flatMap((s) => s.data);
    const maxValue = Math.max.apply(null, allValues.concat([1]));
    const step = niceStep(maxValue, 4);
    const maxY = config.maxY || Math.max(step, Math.ceil(maxValue / step) * step);
    const ticks = [];
    for (let v = 0; v <= maxY + step * 0.001; v += step) ticks.push(v);
    const n = labels.length;
    const xFor = (index) => (n === 1 ? pad.l + plotW / 2 : pad.l + (index * plotW) / (n - 1));
    const yFor = (value) => pad.t + plotH - (Math.max(0, value) / maxY) * plotH;
    const gradientId = "chartArea" + (++chartSeq);
    const xTicks = pickTickIndices(n, n <= 7 ? n : 6);
    const unit = config.unit || "";

    const grid = ticks.map((tick) => {
      const y = yFor(tick);
      return `<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${width - pad.r}" y2="${y.toFixed(1)}" stroke="#e9eff6" stroke-width="1"/>` +
        `<text x="${pad.l - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="#94a3b5">${formatTick(tick)}</text>`;
    }).join("");

    const xLabels = xTicks.map((index) => {
      const anchor = index === 0 ? "start" : index === n - 1 ? "end" : "middle";
      return `<text x="${xFor(index).toFixed(1)}" y="${height - 8}" text-anchor="${anchor}" font-size="10" fill="#94a3b5">${esc(labels[index])}</text>`;
    }).join("");

    const seriesPoints = series.map((s) => s.data.map((value, index) => ({ x: xFor(index), y: yFor(value) })));
    const areaIndex = typeof config.areaFor === "number" ? config.areaFor : -1;
    let area = "";
    if (areaIndex >= 0 && series[areaIndex]) {
      const pts = seriesPoints[areaIndex];
      if (pts.length > 1) {
        area = `<path d="${smoothPath(pts)} L ${pts[pts.length - 1].x.toFixed(1)} ${(pad.t + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(pad.t + plotH).toFixed(1)} Z" fill="url(#${gradientId})"/>`;
      }
    }

    const gradients = series.map((s, index) => (
      index === areaIndex
        ? `<linearGradient id="${gradientId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity="0.2"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient>`
        : ""
    )).join("");

    const lines = series.map((s, index) => {
      const pts = seriesPoints[index];
      const last = pts[pts.length - 1];
      return `<path d="${smoothPath(pts)}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="3.4" fill="${s.color}" stroke="#fff" stroke-width="1.5"/>`;
    }).join("");

    const cursorDots = series.map((s, index) => `<circle data-series-index="${index}" r="4" fill="${s.color}" stroke="#fff" stroke-width="1.6"/>`).join("");
    const ariaLabel = config.ariaLabel || "趋势图";

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(ariaLabel)}">
        <defs>${gradients}</defs>
        ${grid}
        <line x1="${pad.l}" y1="${(pad.t + plotH).toFixed(1)}" x2="${width - pad.r}" y2="${(pad.t + plotH).toFixed(1)}" stroke="#dfe8f1" stroke-width="1"/>
        ${xLabels}
        ${area}
        ${lines}
        <g class="chart-cursor" opacity="0" pointer-events="none">
          <line x1="0" y1="${pad.t}" x2="0" y2="${(pad.t + plotH).toFixed(1)}" stroke="#b8c7d8" stroke-width="1" stroke-dasharray="4 4"/>
          ${cursorDots}
        </g>
      </svg>`;

    const svg = container.querySelector("svg");
    const cursor = container.querySelector(".chart-cursor");
    const cursorLine = cursor ? cursor.querySelector("line") : null;
    const cursorDotsEls = cursor ? Array.from(cursor.querySelectorAll("circle")) : [];

    svg.addEventListener("pointermove", (event) => {
      if (n === 0) return;
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return;
      const x = ((event.clientX - rect.left) / rect.width) * width;
      const ratio = n === 1 ? 0 : (x - pad.l) / plotW;
      const index = Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1))));
      if (cursor) {
        cursor.setAttribute("opacity", "1");
        if (cursorLine) {
          cursorLine.setAttribute("x1", xFor(index).toFixed(1));
          cursorLine.setAttribute("x2", xFor(index).toFixed(1));
        }
        cursorDotsEls.forEach((dot, dotIndex) => {
          const seriesIndex = Number(dot.getAttribute("data-series-index"));
          const data = series[seriesIndex] && series[seriesIndex].data;
          if (!data || data[index] === undefined) {
            dot.setAttribute("opacity", "0");
            return;
          }
          dot.setAttribute("opacity", "1");
          dot.setAttribute("cx", xFor(index).toFixed(1));
          dot.setAttribute("cy", yFor(data[index]).toFixed(1));
        });
      }
      const linesHtml = series.map((s) => (
        `<span style="color:${s.color}">●</span> ${esc(s.name)} <strong>${formatCellValue(s.data[index])}${esc(unit)}</strong>`
      )).join("<br>");
      showTooltip(`<strong>${esc(labels[index])}</strong><br>${linesHtml}`, event);
    });

    svg.addEventListener("pointerleave", () => {
      if (cursor) cursor.setAttribute("opacity", "0");
      hideTooltip();
    });
  }

  function renderBarChart(container, config) {
    if (!container) return;
    const labels = config.labels || [];
    const values = config.values || [];
    if (!labels.length || !values.length) {
      container.innerHTML = '<div class="chart-empty">暂无数据</div>';
      return;
    }
    const width = 760;
    const height = config.height || 270;
    const pad = { l: 42, r: 16, t: 28, b: 34 };
    const plotW = width - pad.l - pad.r;
    const plotH = height - pad.t - pad.b;
    const maxValue = Math.max.apply(null, values.concat([1]));
    const step = config.step || niceStep(maxValue * 1.08, 4);
    const maxY = Math.max(step, Math.ceil(maxValue / step) * step);
    const ticks = [];
    for (let v = 0; v <= maxY + step * 0.001; v += step) ticks.push(v);
    const n = labels.length;
    const band = plotW / n;
    const barW = Math.min(config.barMaxWidth || 38, band * 0.48);
    const yFor = (value) => pad.t + plotH - (Math.max(0, value) / maxY) * plotH;
    const baseY = pad.t + plotH;
    const color = config.color || "#2563eb";
    const colorEnd = config.colorEnd || "#7aa9f8";
    const gradientId = "chartBar" + (++chartSeq);
    const unit = config.unit || "";
    const tipLabel = config.tipLabel || "数值";
    const showValues = config.showValues !== false && n <= 16;

    const grid = ticks.map((tick) => {
      const y = yFor(tick);
      return `<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${width - pad.r}" y2="${y.toFixed(1)}" stroke="#e9eff6" stroke-width="1"/>` +
        `<text x="${pad.l - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="#94a3b5">${formatTick(tick)}</text>`;
    }).join("");

    const bars = values.map((value, index) => {
      const center = pad.l + band * index + band / 2;
      const x = center - barW / 2;
      const y = yFor(value);
      const h = Math.max(1, baseY - y);
      const label = showValues ? `<text x="${center.toFixed(1)}" y="${(y - 8).toFixed(1)}" text-anchor="middle" font-size="10" fill="#667a92" pointer-events="none">${formatCellValue(value)}</text>` : "";
      return `<rect class="chart-bar" data-index="${index}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="url(#${gradientId})"/>` +
        label +
        `<text x="${center.toFixed(1)}" y="${height - 11}" text-anchor="middle" font-size="10" fill="#94a3b5" pointer-events="none">${esc(labels[index])}</text>`;
    }).join("");

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(config.ariaLabel || "柱状图")}">
        <defs>
          <linearGradient id="${gradientId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="${color}"/>
            <stop offset="1" stop-color="${colorEnd}" stop-opacity="0.62"/>
          </linearGradient>
        </defs>
        ${grid}
        ${bars}
      </svg>`;

    const svg = container.querySelector("svg");
    const barEls = $$(".chart-bar", svg);
    const showBarTip = (event) => {
      const bar = event.currentTarget;
      const index = Number(bar.getAttribute("data-index"));
      showTooltip(`<strong>${esc(labels[index])}</strong><br><span style="color:${color}">●</span> ${esc(tipLabel)} <strong>${formatCellValue(values[index])}${esc(unit)}</strong>`, event);
    };
    barEls.forEach((bar) => {
      bar.addEventListener("pointerenter", showBarTip);
      bar.addEventListener("pointermove", showBarTip);
      bar.addEventListener("pointerleave", hideTooltip);
    });
    svg.addEventListener("pointerleave", hideTooltip);
  }

  function renderGroupedBarChart(container, config) {
    if (!container) return;
    const labels = config.labels || [];
    const series = (config.series || []).filter((s) => s && Array.isArray(s.data));
    if (!labels.length || !series.length) {
      container.innerHTML = '<div class="chart-empty">暂无数据</div>';
      return;
    }
    const width = 760;
    const height = config.height || 280;
    const pad = { l: 42, r: 16, t: 22, b: 34 };
    const plotW = width - pad.l - pad.r;
    const plotH = height - pad.t - pad.b;
    const allValues = series.flatMap((s) => s.data);
    const maxValue = Math.max.apply(null, allValues.concat([1]));
    const step = niceStep(maxValue * 1.05, 4);
    const maxY = Math.max(step, Math.ceil(maxValue / step) * step);
    const ticks = [];
    for (let v = 0; v <= maxY + step * 0.001; v += step) ticks.push(v);
    const n = labels.length;
    const band = plotW / n;
    const barW = Math.min(26, (band * 0.64) / series.length);
    const yFor = (value) => pad.t + plotH - (Math.max(0, value) / maxY) * plotH;
    const baseY = pad.t + plotH;
    const unit = config.unit || "";
    const offset = (band - barW * series.length) / 2;
    const gradientIds = series.map(() => "chartGroup" + (++chartSeq));

    const grid = ticks.map((tick) => {
      const y = yFor(tick);
      return `<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${width - pad.r}" y2="${y.toFixed(1)}" stroke="#e9eff6" stroke-width="1"/>` +
        `<text x="${pad.l - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="#94a3b5">${formatTick(tick)}</text>`;
    }).join("");

    const defs = series.map((s, index) => `
      <linearGradient id="${gradientIds[index]}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${s.color}"/>
        <stop offset="1" stop-color="${s.color}" stop-opacity="0.6"/>
      </linearGradient>`).join("");

    const bars = series.map((s, seriesIndex) => s.data.map((value, index) => {
      const x = pad.l + band * index + offset + seriesIndex * barW;
      const y = yFor(value);
      const h = Math.max(1, baseY - y);
      return `<rect class="chart-group-bar" data-series="${seriesIndex}" data-index="${index}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(barW - 3).toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="url(#${gradientIds[seriesIndex]})"/>`;
    }).join("")).join("");

    const xLabels = labels.map((label, index) => {
      const center = pad.l + band * index + band / 2;
      return `<text x="${center.toFixed(1)}" y="${height - 11}" text-anchor="middle" font-size="10" fill="#94a3b5" pointer-events="none">${esc(label)}</text>`;
    }).join("");

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(config.ariaLabel || "分组柱状图")}">
        <defs>${defs}</defs>
        ${grid}
        ${bars}
        ${xLabels}
      </svg>`;

    const svg = container.querySelector("svg");
    const barEls = $$(".chart-group-bar", svg);
    const showBarTip = (event) => {
      const bar = event.currentTarget;
      const index = Number(bar.getAttribute("data-index"));
      const lines = series.map((s) => `<span style="color:${s.color}">●</span> ${esc(s.name)} <strong>${formatCellValue(s.data[index])}${esc(unit)}</strong>`).join("<br>");
      showTooltip(`<strong>${esc(labels[index])}</strong><br>${lines}`, event);
    };
    barEls.forEach((bar) => {
      bar.addEventListener("pointerenter", showBarTip);
      bar.addEventListener("pointermove", showBarTip);
      bar.addEventListener("pointerleave", hideTooltip);
    });
    svg.addEventListener("pointerleave", hideTooltip);
  }

  function renderDonut(container, segments, options) {
    if (!container) return;
    const opts = options || {};
    const total = segments.reduce((sum, s) => sum + Number(s.value || 0), 0) || 1;
    const size = 160;
    const radius = 58;
    const circumference = 2 * Math.PI * radius;
    let acc = 0;
    const circles = segments.filter((s) => Number(s.value) > 0).map((segment) => {
      const fraction = Number(segment.value) / total;
      const length = Math.max(0.6, fraction * circumference - 2.2);
      const offset = -acc;
      acc += fraction * circumference;
      return `<circle class="donut-seg" cx="80" cy="80" r="${radius}" fill="none" stroke="${segment.color}" stroke-width="17" stroke-dasharray="${length.toFixed(2)} ${(circumference - length).toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" data-label="${esc(segment.label)}" data-value="${segment.value}" data-unit="${esc(opts.unit || "")}" pointer-events="stroke"/>`;
    }).join("");

    container.innerHTML = `
      <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(opts.ariaLabel || "占比图")}">
        <circle cx="80" cy="80" r="${radius}" fill="none" stroke="#eef2f7" stroke-width="17"/>
        ${circles}
      </svg>
      <div class="donut-center"><strong>${esc(opts.centerValue || total)}</strong><span>${esc(opts.centerLabel || "")}</span></div>`;

    const svg = container.querySelector("svg");
    $$(".donut-seg", svg).forEach((segment) => {
      const showSegTip = (event) => {
        const value = segment.getAttribute("data-value");
        const unit = segment.getAttribute("data-unit");
        const share = total ? (Number(value) / total) * 100 : 0;
        const valueText = unit && unit !== "%" ? `${value}${unit}` : unit === "%" ? `${value}%` : `${value}`;
        const shareText = unit === "%" ? "" : ` <strong>${share.toFixed(1)}%</strong>`;
        showTooltip(`<strong>${esc(segment.getAttribute("data-label"))}</strong><br><span style="color:${segment.getAttribute("stroke")}">●</span> ${esc(valueText)}${shareText}`, event);
      };
      segment.addEventListener("pointerenter", showSegTip);
      segment.addEventListener("pointermove", showSegTip);
      segment.addEventListener("pointerleave", hideTooltip);
    });
    svg.addEventListener("pointerleave", hideTooltip);
  }

  function renderDonutLegend(container, segments, total, options) {
    if (!container) return;
    const opts = options || {};
    const showShare = opts.showShare !== false;
    const suffix = opts.suffix || "";
    const sum = total || segments.reduce((acc, s) => acc + Number(s.value || 0), 0) || 1;
    container.innerHTML = segments.map((segment) => {
      const pct = (Number(segment.value) / sum) * 100;
      const share = showShare ? `<small>${pct.toFixed(1)}%</small>` : "";
      return `<div class="legend-item"><i class="legend-dot" style="background:${segment.color}"></i><span class="legend-label">${esc(segment.label)}</span><span><strong>${esc(segment.value)}${esc(suffix)}</strong>${share}</span></div>`;
    }).join("");
  }

  function renderHBarChart(container, items, config) {
    if (!container) return;
    const cfg = config || {};
    const max = cfg.max || Math.max.apply(null, items.map((it) => Number(it.value) || 0).concat([1]));
    container.innerHTML = items.map((item) => {
      const width = Math.min(100, (Number(item.value) / max) * 100);
      const color = item.color || cfg.color || "";
      const trackStyle = color ? `background:${color}` : "";
      const note = cfg.noteKey && item[cfg.noteKey] ? `<small>${esc(item[cfg.noteKey])}</small>` : "";
      const valueText = `${esc(item.value)}${esc(cfg.unit || "%")}`;
      return `<div class="hbar-row"><span class="hbar-label">${esc(item.label || item.name)}</span><div class="hbar-track"><i class="${item.tone || ""}" style="width:${width.toFixed(1)}%;${trackStyle}"></i></div><span class="hbar-value">${valueText}${note}</span></div>`;
    }).join("");
  }

  /* =========================================================
     Navigation, sidebar, overlays
     ========================================================= */
  function navigate(page, options) {
    const opts = options || {};
    if (!pageTitles[page]) page = "overview";
    if (opts.extTab) state.extTab = opts.extTab;
    closeOverlays();
    closeSidebar();
    closeNotify();
    showPage(page);
    if (opts.extTab) applyExtTab(opts.extTab);
    if (location.hash !== "#" + page) {
      try {
        history.pushState({ page }, "", "#" + page);
      } catch (error) {
        location.hash = page;
      }
    }
  }

  function showPage(page, options) {
    const opts = options || {};
    if (!pageTitles[page]) page = "overview";
    const changed = state.page !== page;
    state.page = page;
    $$(".page").forEach((section) => {
      const active = section.dataset.page === page;
      section.hidden = !active;
      section.classList.toggle("active", active);
    });
    $$(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.goto === page));
    const crumb = $("#crumbCurrent");
    if (crumb) crumb.textContent = pageTitles[page];
    document.title = pageTitles[page] + " · 资金业务交易员风险监测平台";
    if (changed || opts.initial) window.scrollTo({ top: 0, behavior: "auto" });
  }

  function syncFromLocation() {
    const key = location.hash.replace(/^#/, "");
    showPage(pageTitles[key] ? key : "overview");
  }

  function openSidebar() {
    const sidebar = $("#sidebar");
    const scrim = $("#sidebarScrim");
    sidebar.classList.add("open");
    scrim.hidden = false;
    const menuBtn = $("#menuBtn");
    if (menuBtn) menuBtn.setAttribute("aria-expanded", "true");
    syncBodyScroll();
  }

  function closeSidebar() {
    const sidebar = $("#sidebar");
    if (!sidebar) return;
    sidebar.classList.remove("open");
    const scrim = $("#sidebarScrim");
    if (scrim) scrim.hidden = true;
    const menuBtn = $("#menuBtn");
    if (menuBtn) menuBtn.setAttribute("aria-expanded", "false");
    syncBodyScroll();
  }

  function closeNotify() {
    const popover = $("#notifyPopover");
    const btn = $("#notifyBtn");
    if (popover) popover.hidden = true;
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  function toggleNotify() {
    const popover = $("#notifyPopover");
    const btn = $("#notifyBtn");
    if (!popover || !btn) return;
    const open = popover.hidden;
    popover.hidden = !open;
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  }

  function syncBodyScroll() {
    const hasOverlay = $("#drawerRoot").children.length > 0 || $("#modalRoot").children.length > 0;
    const navOpen = $("#sidebar").classList.contains("open");
    document.body.classList.toggle("no-scroll", hasOverlay || navOpen);
  }

  function focusOverlay(root) {
    if (!root) return;
    const target = root.querySelector("[data-autofocus]") || root.querySelector("button");
    if (target) {
      window.requestAnimationFrame(() => {
        try { target.focus({ preventScroll: true }); } catch (error) { target.focus(); }
      });
    }
  }

  function clearOverlayContent() {
    $("#drawerRoot").innerHTML = "";
    $("#modalRoot").innerHTML = "";
    activeOverlay = null;
  }

  function openDrawer(html) {
    const hadOverlay = $("#drawerRoot").children.length > 0 || $("#modalRoot").children.length > 0;
    if (!hadOverlay) lastFocused = document.activeElement;
    clearOverlayContent();
    $("#drawerRoot").innerHTML = html;
    activeOverlay = "drawer";
    hideTooltip();
    syncBodyScroll();
    focusOverlay($("#drawerRoot"));
  }

  function openModal(html) {
    const hadOverlay = $("#drawerRoot").children.length > 0 || $("#modalRoot").children.length > 0;
    if (!hadOverlay) lastFocused = document.activeElement;
    clearOverlayContent();
    $("#modalRoot").innerHTML = html;
    activeOverlay = "modal";
    hideTooltip();
    syncBodyScroll();
    focusOverlay($("#modalRoot"));
  }

  function closeOverlays() {
    const hadOverlay = $("#drawerRoot").children.length > 0 || $("#modalRoot").children.length > 0;
    clearOverlayContent();
    hideTooltip();
    syncBodyScroll();
    if (hadOverlay && lastFocused && document.contains(lastFocused)) {
      try { lastFocused.focus({ preventScroll: true }); } catch (error) { lastFocused.focus(); }
    }
    lastFocused = null;
  }

  function toast(message, tone) {
    const root = $("#toastRoot");
    if (!root) return;
    const el = document.createElement("div");
    el.className = "toast" + (tone ? " " + tone : "");
    const iconName = tone === "warn" ? "i-alert" : tone === "success" ? "i-check-circle" : "i-info";
    el.innerHTML = icon(iconName) + `<span>${esc(message)}</span>`;
    root.appendChild(el);
    window.setTimeout(() => {
      el.classList.add("out");
      window.setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  /* =========================================================
     Aggregates & global counters
     ========================================================= */
  function recomputeAggregates() {
    const counts = { all: D.signals.length, pending_review: 0, pending_assign: 0, processing: 0, pending_release: 0, closed: 0 };
    D.signals.forEach((signal) => {
      counts[D.statusOf(signal)] += 1;
    });
    D.statusCounts = counts;
    D.openSignals = counts.pending_review + counts.pending_assign + counts.processing + counts.pending_release;
    D.overdueSignals = D.signals.filter((signal) => signal.overdue).length;
  }

  function updateGlobalCounts() {
    const setText = (selector, text) => {
      const el = $(selector);
      if (el) el.textContent = String(text);
    };
    setText("#heroSignalCount", D.signals.length);
    setText("#kpiTodaySignals", D.signals.length);
    setText("#kpiOpenSignals", D.openSignals);
    setText("#overviewDonutTotal", D.signals.length);
    setText("#navSignalCount", D.openSignals);
    setText("#loopOpenCount", D.openSignals);
    setText("#loopClosedCount", D.statusCounts.closed);
    setText("#modelAvgHitValue", D.modelStats.avgHit.toFixed(1));
    const openValue = $("#kpiOpenSignals");
    if (openValue) {
      const kpi = openValue.closest(".kpi");
      const tag = kpi ? kpi.querySelector(".trend-tag") : null;
      if (tag) tag.textContent = "超时 " + D.overdueSignals + " 条";
    }
  }

  /* =========================================================
     Overview
     ========================================================= */
  function renderOverviewTrend() {
    const range = state.overviewRange;
    const labels = D.trend.labels.slice(-range);
    const series = [
      { name: "市场风险", color: "#2563eb", data: D.trend.market.slice(-range) },
      { name: "操作风险", color: "#d97706", data: D.trend.operation.slice(-range) },
      { name: "合规风险", color: "#0e9488", data: D.trend.compliance.slice(-range) }
    ];
    const legend = $("#overviewTrendLegend");
    if (legend) {
      legend.innerHTML = series.map((s) => (
        `<span><i class="legend-dot" style="background:${s.color}"></i>${esc(s.name)} <strong>${s.data[s.data.length - 1]}</strong> 条</span>`
      )).join("");
    }
    renderLineChart($("#overviewTrend"), {
      labels,
      series,
      height: 280,
      unit: " 条",
      areaFor: 0,
      ariaLabel: "近" + range + "日风险信号趋势"
    });
    $$("#overviewTrendRange button").forEach((button) => {
      button.classList.toggle("active", Number(button.dataset.range) === range);
    });
  }

  function renderOverviewDonut() {
    renderDonut($("#overviewDonut"), D.donutSegments, {
      unit: "条",
      centerValue: D.signals.length,
      centerLabel: "今日信号",
      ariaLabel: "今日信号按风险维度构成"
    });
    renderDonutLegend($("#overviewDonutLegend"), D.donutSegments, D.signals.length);
  }

  function miniMeter(value, tone) {
    const safe = Math.max(0, Math.min(100, Number(value) || 0));
    return `<div class="limit-cell"><div class="meter ${tone || ""}"><i style="width:${safe}%"></i></div><strong>${Math.round(safe)}%</strong></div>`;
  }

  function renderPenetration() {
    const wrap = $("#penetrationTable");
    if (!wrap) return;
    const level = state.penetrationLevel;
    $$("#penetrationTabs button").forEach((button) => {
      button.classList.toggle("active", button.dataset.level === level);
    });

    if (level === "province") {
      const counts = {};
      D.signals.forEach((signal) => {
        counts[signal.institution] = (counts[signal.institution] || 0) + 1;
      });
      const rows = D.institutions.map((inst) => ({
        ...inst,
        signals: counts[inst.name] || 0
      })).sort((a, b) => b.signals - a.signals).slice(0, 5);
      const totalSignals = D.signals.length;
      const provinceRow = `
        <tr>
          <td><span class="cell-strong">全省合计</span><span class="cell-sub">61 家法人机构 · 1,286 名交易员</span></td>
          <td class="num"><span class="cell-strong">${totalSignals}</span></td>
          <td><span class="cell-strong">92</span><span class="cell-sub">/ 100</span></td>
          <td>${miniMeter(74)}</td>
          <td><span class="badge badge-green">稳健</span></td>
        </tr>`;
      const body = rows.map((row) => {
        const stateTone = row.health < 86 ? "badge-red" : row.health < 89 ? "badge-amber" : "badge-green";
        const stateLabel = row.health < 86 ? "重点关注" : row.health < 89 ? "关注" : "稳健";
        const meterTone = row.limitUse >= 83 ? "warn" : "";
        return `<tr>
          <td><span class="cell-strong">${esc(row.name)}</span><span class="cell-sub">省行直管 · 法人行层</span></td>
          <td class="num"><span class="cell-strong">${row.signals}</span></td>
          <td><span class="cell-strong">${row.health}</span><span class="cell-sub">/ 100</span></td>
          <td>${miniMeter(row.limitUse, meterTone)}</td>
          <td><span class="badge ${stateTone}">${stateLabel}</span></td>
        </tr>`;
      }).join("");
      wrap.innerHTML = `<table class="data-table compact">
        <thead><tr><th>法人行</th><th class="num">今日信号</th><th>风险健康度</th><th>限额使用率</th><th>关注状态</th></tr></thead>
        <tbody>${provinceRow}${body}</tbody>
      </table>`;
      return;
    }

    if (level === "institution") {
      const rows = [
        { name: "自营债券组合", signals: 4, limit: 86, traders: "陈* · 罗*", status: "关注" },
        { name: "自营同业组合", signals: 2, limit: 72, traders: "林*", status: "正常" },
        { name: "代客理财组合", signals: 2, limit: 68, traders: "林*", status: "正常" },
        { name: "债券借贷组合", signals: 1, limit: 55, traders: "—", status: "正常" },
        { name: "其他交易台", signals: 1, limit: 61, traders: "—", status: "正常" }
      ];
      wrap.innerHTML = `<table class="data-table compact">
        <thead><tr><th>组合 / 交易台</th><th class="num">今日信号</th><th>限额使用率</th><th>交易员</th><th>关注状态</th></tr></thead>
        <tbody>${rows.map((row) => `<tr>
          <td><span class="cell-strong">${esc(row.name)}</span><span class="cell-sub">蜀州农商银行 · 组合层</span></td>
          <td class="num"><span class="cell-strong">${row.signals}</span></td>
          <td>${miniMeter(row.limit, row.limit >= 85 ? "warn" : "")}</td>
          <td>${esc(row.traders)}</td>
          <td><span class="badge ${row.status === "关注" ? "badge-amber" : "badge-green"}">${row.status}</span></td>
        </tr>`).join("")}</tbody>
      </table>`;
      return;
    }

    const traderRows = D.traders
      .slice()
      .sort((a, b) => a.weightedScore - b.weightedScore || b.signalsToday - a.signalsToday)
      .slice(0, 6);
    wrap.innerHTML = `<table class="data-table compact">
      <thead><tr><th>交易员</th><th class="num">画像分</th><th class="num">今日信号</th><th>限额使用率</th><th>关注状态</th></tr></thead>
      <tbody>${traderRows.map((t) => {
        const tone = t.riskLevel === "focus" ? "badge-red" : t.riskLevel === "watch" ? "badge-amber" : "badge-green";
        return `<tr class="row-clickable" data-trader-id="${esc(t.id)}" tabindex="0">
          <td><div class="cell-row"><span class="cell-avatar">${esc(t.name.charAt(0))}</span><div><span class="cell-strong">${esc(t.name)}</span><span class="cell-sub">${esc(t.institution)} · ${esc(t.type)}</span></div></div></td>
          <td class="num"><span class="cell-strong">${t.weightedScore}</span></td>
          <td class="num"><span class="cell-strong">${t.signalsToday}</span></td>
          <td>${miniMeter(t.limitUse, t.limitUse >= 82 ? "warn" : "")}</td>
          <td><span class="badge ${tone}">${esc(t.riskLabel)}</span></td>
        </tr>`;
      }).join("")}</tbody>
    </table>`;
  }

  function renderMiniSignals(container, list, limit) {
    if (!container) return;
    const items = limit ? list.slice(0, limit) : list;
    if (!items.length) {
      container.innerHTML = '<div class="empty-state"><strong>暂无符合条件的信号</strong><p>请调整筛选条件或稍后刷新。</p></div>';
      return;
    }
    container.innerHTML = `<table class="data-table compact">
      <thead><tr><th>等级</th><th>风险信号</th><th>交易员 / 机构</th><th>触发时间</th><th>状态</th></tr></thead>
      <tbody>${items.map((signal) => `<tr class="row-clickable" data-signal-id="${esc(signal.id)}" tabindex="0">
        <td>${severityBadge(signal.severity)}</td>
        <td><span class="cell-strong">${esc(signal.title)}</span><span class="cell-sub">${esc(signal.model)} · ${esc(signal.dimension)}</span></td>
        <td><span class="cell-strong">${signal.traderId ? esc(signal.traderName) : "机构级指标"}</span><span class="cell-sub">${esc(signal.institution)}</span></td>
        <td class="nowrap"><span class="cell-strong">${esc(signal.time)}</span><span class="cell-sub">12-15</span></td>
        <td>${statusBadge(signal)}${signal.overdue ? ' <span class="badge badge-red">超时</span>' : ""}</td>
      </tr>`).join("")}</tbody>
    </table>`;
  }

  function renderOverviewSignals() {
    renderMiniSignals($("#overviewSignalsWrap"), D.signals, 6);
  }

  /* =========================================================
     Market risk
     ========================================================= */
  function limitState(row) {
    const denominator = row.limit || row.warning;
    const usage = denominator ? (row.value / denominator) * 100 : 0;
    let label = "正常";
    let tone = "badge-green";
    let meterTone = "";
    if (row.limit && row.value >= row.limit) {
      label = "超限";
      tone = "badge-red";
      meterTone = "danger";
    } else if (row.tolerance && row.value >= row.tolerance) {
      label = "容忍";
      tone = "badge-amber";
      meterTone = "warn";
    } else if (row.warning && row.value >= row.warning) {
      label = "预警";
      tone = "badge-amber";
      meterTone = "warn";
    }
    return { usage, label, tone, meterTone };
  }

  function renderMarket() {
    renderBarChart($("#marketDv01Chart"), {
      labels: D.marketTenor.map((item) => item.label),
      values: D.marketTenor.map((item) => item.value),
      height: 280,
      unit: " 万元/BP",
      tipLabel: "关键期限 DV01",
      color: "#2563eb",
      colorEnd: "#8ab5fb",
      barMaxWidth: 52,
      ariaLabel: "关键期限 DV01 分布"
    });

    const stress = $("#marketStressList");
    if (stress) {
      stress.innerHTML = D.stressRows.map((row) => {
        const width = Math.min(100, (row.value / 1.2) * 100);
        const meterClass = row.value >= 1 ? "warn" : "";
        return `<div class="stress-row">
          <div class="stress-name">${esc(row.name)}<small>${esc(row.detail)}</small></div>
          <div class="stress-value">${row.value.toFixed(2)}%<small>占一级资本</small></div>
          <div class="meter ${meterClass}"><i style="width:${width.toFixed(1)}%"></i></div>
        </div>`;
      }).join("");
    }

    const limitTable = $("#marketLimitTable");
    if (limitTable) {
      const rows = D.limitsMarket.map((row) => {
        const result = limitState(row);
        const thresholds = [
          row.warning !== null ? `<span class="th-warn">预警 ${row.warning}${row.unit}</span>` : "",
          row.tolerance !== null ? `<span>容忍 ${row.tolerance}${row.unit}</span>` : "",
          row.limit !== null ? `<span class="th-limit">限额 ${row.limit}${row.unit}</span>` : ""
        ].filter(Boolean).join("");
        return `<tr>
          <td><span class="cell-strong">${esc(row.name)}</span><span class="cell-sub">${esc(row.level)} · ${esc(row.freq)}频</span></td>
          <td class="num"><span class="cell-strong">${row.value}${esc(row.unit)}</span></td>
          <td><div class="thresholds">${thresholds}</div></td>
          <td>${miniMeter(result.usage, result.meterTone)}</td>
          <td><span class="badge ${result.tone}">${result.label}</span></td>
        </tr>`;
      }).join("");
      limitTable.innerHTML = `<table class="data-table">
        <thead><tr><th>指标</th><th class="num">当前值</th><th>三档阈值</th><th>限额使用率</th><th>状态</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
    }

    const traderTable = $("#marketTraderTable");
    if (traderTable) {
      const rows = D.marketTraderRows.map((row) => {
        const tone = row.status === "预警" ? "badge-red" : row.status === "关注" ? "badge-amber" : "badge-green";
        const stopTone = row.stopUse >= 85 ? "warn" : "";
        return `<tr class="row-clickable" data-trader-id="${esc(row.traderId)}" tabindex="0">
          <td><div class="cell-row"><span class="cell-avatar">${esc(row.name.charAt(0))}</span><div><span class="cell-strong">${esc(row.name)}</span><span class="cell-sub">${esc(row.institution)}</span></div></div></td>
          <td class="num"><span class="cell-strong">${row.overnight}</span></td>
          <td class="num"><span class="cell-strong">${row.dv01}</span></td>
          <td class="num"><span class="cell-strong ${Number(row.pnl) < 0 ? "negative" : "positive"}">${row.pnl}</span></td>
          <td>${miniMeter(row.stopUse, stopTone)}</td>
          <td><span class="badge ${tone}">${esc(row.status)}</span></td>
        </tr>`;
      }).join("");
      traderTable.innerHTML = `<table class="data-table compact">
        <thead><tr><th>交易员</th><th class="num">隔夜头寸(亿元)</th><th class="num">10Y DV01(万元/BP)</th><th class="num">日损益(万元)</th><th>日止损使用率</th><th>状态</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
    }
  }

  /* =========================================================
     Operation risk
     ========================================================= */
  function renderOperation() {
    renderBarChart($("#opTrendChart"), {
      labels: D.operationTrend.labels,
      values: D.operationTrend.values,
      height: 280,
      unit: " 万元",
      tipLabel: "不利己偏离金额",
      color: "#d98b08",
      colorEnd: "#f5c771",
      barMaxWidth: 30,
      ariaLabel: "近14日不利己偏离金额"
    });

    renderDonut($("#opCounterpartyDonut"), D.counterpartyTypes, {
      unit: "%",
      centerValue: "46.2%",
      centerLabel: "银行类占比",
      ariaLabel: "交易对手类型集中度"
    });
    renderDonutLegend($("#opCounterpartyLegend"), D.counterpartyTypes, 100, { showShare: false, suffix: "%" });

    renderMiniSignals($("#opSignalTable"), D.signals.filter((s) => s.dimension === "操作风险"), 6);
  }

  /* =========================================================
     Compliance risk
     ========================================================= */
  function renderCompliance() {
    const grid = $("#complianceLimitGrid");
    if (grid) {
      grid.innerHTML = D.complianceCards.map((card) => (
        `<div class="compliance-card">
          <div class="comp-head"><span class="comp-title">${esc(card.title)}</span><span class="badge badge-green">达标</span></div>
          <div class="comp-main"><strong>${card.value}<small>%</small></strong><span>监管要求 ${esc(card.requirement)}</span></div>
          <div class="comp-meter"><div class="meter ${card.min ? "good" : ""}"><i style="width:${card.progress}%"></i></div><span>${esc(card.buffer)}</span></div>
        </div>`
      )).join("");
    }

    renderLineChart($("#acChart"), {
      labels: D.acTrend.labels,
      series: [{ name: "AC 类债券售出占比", color: "#0e9488", data: D.acTrend.values }],
      height: 230,
      unit: "%",
      areaFor: 0,
      ariaLabel: "AC 类债券售出占比趋势"
    });

    const table = $("#complianceTable");
    if (table) {
      const rows = D.complianceItems.map((item) => {
        let tone = "badge-green";
        if (item.status === "关注" || item.status === "预警" || item.status === "待完善") tone = "badge-amber";
        if (item.status === "落实中") tone = "badge-blue";
        if (item.status === "超限") tone = "badge-red";
        return `<tr>
          <td><span class="cell-strong">${esc(item.name)}</span></td>
          <td>${esc(item.requirement)}</td>
          <td><span class="cell-strong">${esc(item.value)}</span></td>
          <td><span class="badge badge-navy">${esc(item.type)}</span></td>
          <td><span class="badge ${tone}">${esc(item.status)}</span></td>
        </tr>`;
      }).join("");
      table.innerHTML = `<table class="data-table">
        <thead><tr><th>指标</th><th>监管 / 制度要求</th><th>当前值</th><th>类型</th><th>状态</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
    }

    renderMiniSignals($("#complianceSignalTable"), D.signals.filter((s) => s.dimension === "合规风险"), 5);
  }

  /* =========================================================
     Extension modules
     ========================================================= */
  function applyExtTab(tab, silent) {
    if (!["credit", "counterparty", "liquidity"].includes(tab)) tab = "credit";
    state.extTab = tab;
    $$(".ext-tab").forEach((button) => {
      const active = button.dataset.extTab === tab;
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    });
    $$(".ext-panel").forEach((panel) => {
      panel.hidden = panel.dataset.extPanel !== tab;
    });
    if (!silent) hideTooltip();
  }

  function renderEventList(container, items) {
    if (!container) return;
    container.innerHTML = items.map((item) => {
      const toneClass = item.tone === "red" ? "red" : item.tone === "blue" ? "blue" : item.tone === "green" ? "green" : "";
      const sevTone = item.severity === "高" ? "badge-red" : "badge-amber";
      return `<div class="event-row">
        <span class="event-ico ${toneClass}">${icon(item.icon)}</span>
        <div><strong>${esc(item.title)}</strong><small>${esc(item.sub)}</small></div>
        <span class="badge ${sevTone}">${esc(item.severity)}</span>
      </div>`;
    }).join("");
  }

  function renderExtension() {
    renderHBarChart($("#creditRatingChart"), D.creditRatings, { max: 40, unit: "%", noteKey: "amount" });
    renderEventList($("#creditEvents"), D.creditEvents);

    const watchTable = $("#creditWatchlistTable");
    if (watchTable) {
      const rows = D.creditWatchlist.map((row) => (
        `<tr>
          <td><span class="cell-strong">${esc(row.subject)}</span></td>
          <td><span class="badge badge-blue">${esc(row.rating)}</span></td>
          <td><span class="cell-strong">${esc(row.defaultRate)}</span></td>
          <td><span class="cell-strong">${esc(row.balance)}</span></td>
          <td><span class="badge ${row.list === "禁投名单" ? "badge-red" : "badge-amber"}">${esc(row.list)}</span></td>
          <td>${esc(row.trader)}</td>
          <td><span class="badge ${row.status === "限期处置" ? "badge-red" : "badge-amber"}">${esc(row.status)}</span></td>
        </tr>`
      )).join("");
      watchTable.innerHTML = `<table class="data-table">
        <thead><tr><th>持仓主体</th><th>隐含评级</th><th>隐含违约率</th><th>持仓余额</th><th>名单</th><th>交易员</th><th>状态</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
    }

    renderHBarChart($("#cpTypeChart"), D.counterpartyTypes, { max: 50, unit: "%" });
    renderEventList($("#cpIssueList"), D.cpIssueList);

    const cpTable = $("#cpTopTable");
    if (cpTable) {
      const rows = D.cpTop.map((row) => (
        `<tr>
          <td><span class="cell-strong">${esc(row.name)}</span></td>
          <td><span class="badge badge-navy">${esc(row.type)}</span></td>
          <td class="num"><span class="cell-strong">${esc(row.amount)}</span></td>
          <td class="num"><span class="cell-strong">${esc(row.share)}</span></td>
          <td><span class="cell-strong">${esc(row.exposure)}</span></td>
          <td><span class="badge ${row.status === "关注" ? "badge-amber" : "badge-green"}">${esc(row.status)}</span></td>
        </tr>`
      )).join("");
      cpTable.innerHTML = `<table class="data-table">
        <thead><tr><th>交易对手</th><th>机构类型</th><th class="num">成交金额(亿元)</th><th class="num">成交占比</th><th>敞口余额</th><th>状态</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
    }

    renderGroupedBarChart($("#maturityChart"), {
      labels: D.maturityLadder.map((item) => item.window),
      series: [
        { name: "到期资产", color: "#2563eb", data: D.maturityLadder.map((item) => item.assets) },
        { name: "到期负债", color: "#cbd5e1", data: D.maturityLadder.map((item) => item.liabilities) }
      ],
      height: 280,
      unit: " 亿元",
      ariaLabel: "到期资产与负债分布"
    });

    const maturityTable = $("#maturityTable");
    if (maturityTable) {
      const rows = D.maturityLadder.map((row) => {
        const gapTone = row.gap < 0 ? "negative" : "positive";
        const gapText = row.gap > 0 ? "+" + row.gap.toFixed(1) : "−" + Math.abs(row.gap).toFixed(1);
        const tone = riskTone[row.status] || "badge-green";
        return `<tr>
          <td><span class="cell-strong">${esc(row.window)}</span></td>
          <td class="num"><span class="cell-strong">${row.assets.toFixed(1)}</span></td>
          <td class="num"><span class="cell-strong">${row.liabilities.toFixed(1)}</span></td>
          <td class="num"><span class="cell-strong ${gapTone}">${gapText}</span></td>
          <td><span class="cell-strong">${esc(row.ratio)}</span></td>
          <td><span class="badge ${tone}">${esc(row.status)}</span></td>
        </tr>`;
      }).join("");
      maturityTable.innerHTML = `<table class="data-table">
        <thead><tr><th>期限窗口</th><th class="num">到期资产(亿元)</th><th class="num">到期负债(亿元)</th><th class="num">净现金流缺口(亿元)</th><th>占优质流动性资产</th><th>状态</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
    }
  }

  /* =========================================================
     Traders
     ========================================================= */
  function getFilteredTraders() {
    const f = state.traderFilters;
    const q = f.q.trim().toLowerCase();
    return D.traders
      .filter((trader) => {
        if (f.institution !== "all" && trader.institution !== f.institution) return false;
        if (f.type !== "all" && trader.type !== f.type) return false;
        if (f.risk !== "all" && trader.riskLevel !== f.risk) return false;
        if (q && ![trader.name, trader.id, trader.institution].some((text) => text.toLowerCase().includes(q))) return false;
        return true;
      })
      .sort((a, b) => a.weightedScore - b.weightedScore || b.signalsToday - a.signalsToday);
  }

  function riskRingColor(level) {
    if (level === "focus") return "#d9585c";
    if (level === "watch") return "#d99519";
    return "#0f9d70";
  }

  function renderTraders() {
    const grid = $("#traderGrid");
    const empty = $("#traderEmpty");
    const count = $("#traderCount");
    if (!grid) return;
    const list = getFilteredTraders();
    if (count) count.textContent = `共 ${list.length} 名演示样本`;
    if (empty) empty.hidden = list.length > 0;
    if (count) count.style.display = list.length === 0 ? "none" : "";

    const dimDefs = [
      { key: "market", label: "市场风控", weight: "35%" },
      { key: "execution", label: "交易执行", weight: "25%" },
      { key: "behavior", label: "行为合规", weight: "25%" },
      { key: "concentration", label: "集中度名单", weight: "15%" }
    ];

    grid.innerHTML = list.map((trader) => {
      const levelTone = trader.riskLevel === "focus" ? "badge-red" : trader.riskLevel === "watch" ? "badge-amber" : "badge-green";
      const tags = trader.tags.map((tag) => `<span class="tag ${tag.tone}">${esc(tag.text)}</span>`).join("");
      const dims = dimDefs.map((dim) => {
        const value = trader.dims[dim.key];
        const tone = value < 65 ? "dim-danger" : value < 80 ? "dim-warn" : "";
        return `<div class="dim-line ${tone}" title="${esc(dim.label)}权重 ${dim.weight}">
          <span>${esc(dim.label)}</span>
          <div class="mini-track"><i style="width:${value}%"></i></div>
          <strong>${value}</strong>
        </div>`;
      }).join("");
      return `<article class="trader-card" role="button" tabindex="0" data-trader-id="${esc(trader.id)}" aria-label="查看${esc(trader.name)}的风险画像">
        <div class="trader-top">
          <span class="trader-avatar ${esc(trader.avatarClass)}">${esc(trader.name.charAt(0))}</span>
          <div class="trader-identity"><strong>${esc(trader.name)}</strong><small>${esc(trader.type)}交易员 · ${esc(trader.id)}</small></div>
          <span class="badge ${levelTone}">${esc(trader.riskLabel)}</span>
        </div>
        <div class="trader-inst">${icon("i-layers")} ${esc(trader.institution)}</div>
        <div class="trader-body">
          <div class="score-ring" style="--score:${trader.weightedScore};--ring:${riskRingColor(trader.riskLevel)}">
            <div><strong>${trader.weightedScore}</strong><span>画像分</span></div>
          </div>
          <div class="trader-dims">${dims}</div>
        </div>
        <div class="trader-tags">${tags}</div>
        <div class="trader-foot">
          <span>今日信号 <strong>${trader.signalsToday}</strong> 条</span>
          <span>查看画像 ${icon("i-chevron-right")}</span>
        </div>
      </article>`;
    }).join("");
  }

  /* =========================================================
     Signals
     ========================================================= */
  const signalStepLabels = ["信号发起", "审核", "分配", "风险排查", "处置反馈", "反馈审核", "解除审核", "归档"];
  const signalAdvanceLabels = {
    0: "审核通过",
    1: "完成分配",
    2: "提交排查结论",
    3: "提交处置反馈",
    4: "通过反馈审核",
    5: "解除审核通过",
    6: "归档并闭环"
  };

  function getFilteredSignals() {
    const f = state.signalFilters;
    const q = f.q.trim().toLowerCase();
    return D.signals.filter((signal) => {
      if (f.status !== "all" && D.statusOf(signal) !== f.status) return false;
      if (f.dimension !== "all" && signal.dimension !== f.dimension) return false;
      if (f.severity !== "all" && signal.severity !== f.severity) return false;
      if (f.overdue && !signal.overdue) return false;
      if (q) {
        const haystack = [signal.id, signal.model, signal.title, signal.traderName || "", signal.institution, signal.dimension].join(" ").toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }

  function renderSignalSummary() {
    const container = $("#signalSummary");
    if (!container) return;
    const counts = D.statusCounts;
    const items = [
      { key: "all", label: "全部信号", value: counts.all, sub: D.overdueSignals ? `含超时 ${D.overdueSignals} 条` : "今日全量" },
      { key: "pending_review", label: "待审核", value: counts.pending_review, sub: "审核时限 1 个工作日" },
      { key: "pending_assign", label: "待分配", value: counts.pending_assign, sub: "待接收与分配" },
      { key: "processing", label: "处理中", value: counts.processing, sub: "排查与处置中" },
      { key: "pending_release", label: "待解除/归档", value: counts.pending_release, sub: "解除须人工审核" },
      { key: "closed", label: "已闭环", value: counts.closed, sub: "已归档并留痕" }
    ];
    container.innerHTML = items.map((item) => `<button type="button" class="summary-card ${state.signalFilters.status === item.key ? "active" : ""} ${item.key === "all" && D.overdueSignals ? "is-alert" : ""}" data-status="${item.key}">
      <span class="summary-label">${item.label}</span>
      <strong>${item.value}<small>条</small></strong>
      <span class="summary-sub">${esc(item.sub)}</span>
    </button>`).join("");
  }

  function renderPager(container, total, page, pageSize, target) {
    if (!container) return;
    if (!total) {
      container.innerHTML = "";
      return;
    }
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const candidates = new Set([1, totalPages, page, page - 1, page + 1]);
    if (page > 3) candidates.add(2);
    if (page < totalPages - 2) candidates.add(totalPages - 1);
    const numbers = Array.from(candidates).filter((n) => n >= 1 && n <= totalPages).sort((a, b) => a - b);
    let last = 0;
    let pageBtns = "";
    numbers.forEach((num) => {
      if (num - last > 1) pageBtns += '<span class="page-ellipsis">…</span>';
      pageBtns += `<button type="button" data-page-target="${target}" data-page-num="${num}" class="${num === page ? "active" : ""}" ${num === page ? 'aria-current="page"' : ""} aria-label="第 ${num} 页">${num}</button>`;
      last = num;
    });
    container.innerHTML = `<span>共 ${total} 条 · 第 ${page} / ${totalPages} 页</span>
      <div class="page-btns">
        <button type="button" data-page-target="${target}" data-page-num="${page - 1}" ${page <= 1 ? "disabled" : ""} aria-label="上一页">‹</button>
        ${pageBtns}
        <button type="button" data-page-target="${target}" data-page-num="${page + 1}" ${page >= totalPages ? "disabled" : ""} aria-label="下一页">›</button>
      </div>`;
  }

  function renderSignals() {
    renderSignalSummary();
    const list = getFilteredSignals();
    const pageSize = state.signalFilters.pageSize;
    const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
    const page = Math.min(Math.max(1, state.signalFilters.page), totalPages);
    state.signalFilters.page = page;
    const pageItems = list.slice((page - 1) * pageSize, page * pageSize);
    const count = $("#signalCount");
    if (count) count.textContent = `共 ${list.length} 条`;
    const wrap = $("#signalTableWrap");
    if (!wrap) return;
    if (!list.length) {
      wrap.innerHTML = `<div class="empty-state"><span class="empty-ico">${icon("i-search")}</span><strong>没有符合条件的风险信号</strong><p>请调整筛选条件或点击“重置”后再试。</p></div>`;
    } else {
      const rows = pageItems.map((signal) => `<tr class="row-clickable" data-signal-id="${esc(signal.id)}" tabindex="0">
        <td><span class="cell-strong">${esc(signal.id)}</span><span class="cell-sub">演示批次</span></td>
        <td><span class="cell-strong">${esc(signal.title)}</span><span class="cell-sub">${esc(signal.model)}</span></td>
        <td>${dimBadge(signal.dimension)}</td>
        <td><span class="cell-strong">${signal.traderId ? esc(signal.traderName) : "机构级指标"}</span><span class="cell-sub">${esc(signal.institution)}</span></td>
        <td>${severityBadge(signal.severity)}</td>
        <td class="nowrap"><span class="cell-strong">12-15 ${esc(signal.time)}</span></td>
        <td>${statusBadge(signal)}${signal.overdue ? ' <span class="badge badge-red">超时</span>' : ""}</td>
        <td><span class="text-link">查看 ${icon("i-chevron-right")}</span></td>
      </tr>`).join("");
      wrap.innerHTML = `<table class="data-table wide">
        <thead><tr><th>信号编号</th><th>风险信号</th><th>维度</th><th>交易员 / 机构</th><th>等级</th><th>触发时间</th><th>状态</th><th>操作</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
    }
    renderPager($("#signalPagination"), list.length, page, pageSize, "signals");
  }

  function buildAiInsight(signal) {
    const trader = signal.traderId ? D.traderById[signal.traderId] : null;
    const sameDimension = D.signals.filter((item) => item.dimension === signal.dimension).length;
    const sameModel = D.signals.filter((item) => item.model === signal.model).length;
    const currentStep = signal.stage >= 7 ? "已归档" : signalStepLabels[signal.stage + 1];
    const actionMap = {
      "市场风险": "建议优先核实头寸归属与敏感度计量口径，评估压降或对冲空间；若逼近止损限额，同步提示交易主管。",
      "操作风险": "建议核查定价依据、询价充分性与对手方情况；对一二级联动类信号，优先排查是否存在约定安排或利益让渡。",
      "合规风险": "建议逐项核实监管口径与制度要求，确认是否存在超限、科目使用或程序履行不到位情形，并留存证据。",
      "信用风险": "建议复核主体评级、隐含违约率与名单状态，评估持仓退出或限期处置安排。",
      "交易对手风险": "建议核实名单有效期与实际交易匹配情况，跟踪押品补仓与授信额度变化。",
      "流动性风险": "建议提前安排融资续作与资产变现，评估缺口对流动性监管指标的影响。"
    };
    let text = `本信号由规则 ${signal.model} 触发，当前值 ${signal.actual}${signal.unit || ""}。`;
    if (signal.overdue) text += " 当前已超时，建议优先处置。";
    else text += ` 当前处于“${currentStep}”环节。`;
    if (trader) {
      text += ` 关联交易员${trader.name}画像评分 ${trader.weightedScore} 分（${trader.riskLabel}），今日关联信号 ${trader.signalsToday} 条。`;
    } else {
      text += " 该信号为机构级指标，建议结合机构层限额与组合结构综合研判。";
    }
    text += ` 今日同维度信号 ${sameDimension} 条，同模型信号 ${sameModel} 条。`;
    text += ` ${actionMap[signal.dimension] || "建议按制度完成排查并留存证据。"}`;
    return text;
  }

  function openSignalDrawer(signalId) {
    const signal = D.signals.find((item) => item.id === signalId);
    if (!signal) return;
    const currentStep = signal.stage >= 7 ? "已归档" : signalStepLabels[signal.stage + 1];
    const timeline = signalStepLabels.map((label, index) => {
      const cls = index <= signal.stage ? "done" : index === signal.stage + 1 ? "current" : "pending";
      const text = cls === "done" ? "已完成" : cls === "current" ? "当前环节" : "待开始";
      return `<li class="${cls}">
        <span class="timeline-dot">${cls === "done" ? "✓" : index + 1}</span>
        <div><strong>${esc(label)}</strong><small>${text}</small></div>
      </li>`;
    }).join("");

    const evidence = (signal.evidence || []).map((item) => `<li>${icon("i-check-circle")}<span>${esc(item)}</span></li>`).join("");
    const thresholdText = signal.limitText || (signal.limit !== null ? `${signal.limit}${signal.unit || ""}` : "—");
    const advanceLabel = signalAdvanceLabels[signal.stage];
    const conclusion = signal.conclusion
      ? `<div class="callout callout-green">${icon("i-check-circle")}<p>排查结论：<strong>${esc(signal.conclusion)}</strong>。信号已归档，全过程留痕可供审计查询。</p></div>`
      : "";
    const actionButtons = [
      signal.stage < 7 ? `<button class="btn btn-ghost" type="button" data-signal-transfer="${esc(signal.id)}">转交</button>` : "",
      advanceLabel
        ? `<button class="btn btn-primary" type="button" data-signal-advance="${esc(signal.id)}" data-autofocus>${esc(advanceLabel)} ${icon("i-arrow-right")}</button>`
        : `<button class="btn btn-ghost" type="button" disabled>${icon("i-check-circle")}已归档</button>`
    ].filter(Boolean).join("");

    openDrawer(`<div class="drawer-overlay" data-overlay="drawer">
      <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="signalDrawerTitle">
        <header class="drawer-head">
          <div>
            <span class="drawer-kicker">风险信号 · 闭环详情</span>
            <h2 id="signalDrawerTitle">${esc(signal.title)}</h2>
            <span class="signal-id">${esc(signal.id)} · 触发时间 12-15 ${esc(signal.time)}</span>
          </div>
          <button class="icon-btn" type="button" data-close-overlay aria-label="关闭详情">${icon("i-x")}</button>
        </header>
        <div class="drawer-body">
          <div class="trader-tags">${dimBadge(signal.dimension)} ${severityBadge(signal.severity)} ${statusBadge(signal)}${signal.overdue ? ' <span class="badge badge-red">超时升级</span>' : ""}</div>
          ${conclusion}
          <div class="meta-grid">
            <div class="meta-item"><span>当前环节</span><strong>${esc(currentStep)}</strong></div>
            <div class="meta-item"><span>模型编号</span><strong>${esc(signal.model)}</strong></div>
            <div class="meta-item"><span>交易员</span><strong>${signal.traderId ? esc(signal.traderName) : "—（机构级指标）"}</strong></div>
            <div class="meta-item"><span>所属机构</span><strong>${esc(signal.institution)}</strong></div>
            <div class="meta-item"><span>业务类型</span><strong>${esc(signal.businessType)}</strong></div>
            <div class="meta-item"><span>严重等级</span><strong>${esc(signal.severity)}</strong></div>
          </div>
          <div>
            <h3 class="drawer-section-title">风险事实</h3>
            <div class="fact-box"><strong>触发详情</strong>${esc(signal.detail)}</div>
          </div>
          <div class="threshold-pair">
            <div class="threshold-box alert"><span>当前值</span><strong>${esc(signal.actual)}${esc(signal.unit || "")}</strong></div>
            <div class="threshold-box"><span>触发阈值</span><strong>${esc(thresholdText)}</strong></div>
          </div>
          <div>
            <h3 class="drawer-section-title">AI 智能研判 <span class="badge badge-ai">${icon("i-spark")} AI 辅助</span></h3>
            <div class="callout callout-ai">${icon("i-spark")}<p>${esc(buildAiInsight(signal))}</p></div>
            <p class="ai-disclaimer">由规则命中特征自动生成，仅供核查参考，不替代人工判断；正式环境应对生成内容与依据留痕。</p>
          </div>
          <div>
            <h3 class="drawer-section-title">处置建议</h3>
            <div class="callout callout-blue">${icon("i-info")}<p>${esc(signal.suggestion)}</p></div>
          </div>
          <div>
            <h3 class="drawer-section-title">证据清单</h3>
            <ul class="evidence-list">${evidence}</ul>
          </div>
          <div>
            <h3 class="drawer-section-title">闭环进度 <span class="badge badge-navy">八环节 · 全程留痕</span></h3>
            <ol class="timeline">${timeline}</ol>
            <div class="callout callout-blue">${icon("i-info")}<p>完整流程支持九步闭环及转交、接收、过程记录分支；解除必须人工审核，不得自动解除。</p></div>
          </div>
        </div>
        <footer class="drawer-foot">
          <span class="foot-note">演示原型：可点击“推进闭环”模拟流程，正式环境写入审计日志。</span>
          <div class="drawer-actions">${actionButtons}</div>
        </footer>
      </aside>
    </div>`);
  }

  function openTraderDrawer(traderId) {
    const trader = D.traderById[traderId];
    if (!trader) return;
    const dimDefs = [
      { key: "market", label: "市场风险控制", weight: "35%" },
      { key: "execution", label: "交易执行质量", weight: "25%" },
      { key: "behavior", label: "行为合规", weight: "25%" },
      { key: "concentration", label: "集中度与名单", weight: "15%" }
    ];
    const scoreRows = dimDefs.map((dim) => {
      const value = trader.dims[dim.key];
      const tone = value < 65 ? "danger" : value < 80 ? "warn" : "good";
      return `<div class="score-bar-row">
        <span>${esc(dim.label)} <small>${dim.weight}</small></span>
        <div class="meter ${tone}"><i style="width:${value}%"></i></div>
        <strong>${value}</strong>
      </div>`;
    }).join("");
    const pnlTone = Number(trader.dailyPnl) < 0 ? "negative" : "positive";
    const metricCells = [
      ["隔夜头寸", `${trader.overnight} 亿元`],
      ["10Y DV01", `${trader.dv01} 万元/BP`],
      ["当日损益", `${trader.dailyPnl} 万元`, pnlTone],
      ["年累计止损", `${trader.ytdLoss} 万元`],
      ["日止损使用率", `${trader.stopUse}%`],
      ["限额使用率", `${trader.limitUse}%`],
      ["不利己偏离", `${trader.deviationCount} 笔 / ${trader.deviationAmount} 万元`],
      ["一二级联动亏损", `${trader.linkageLoss} 笔`],
      ["今日关联信号", `${trader.signalsToday} 条`]
    ];
    const metrics = metricCells.map((cell) => `<div class="metric-cell"><span>${cell[0]}</span><strong class="${cell[2] || ""}">${esc(cell[1])}</strong></div>`).join("");
    const linked = D.signals.filter((signal) => signal.traderId === trader.id).slice(0, 4);
    const linkedHtml = linked.length
      ? `<div class="event-list">${linked.map((signal) => `<div class="event-row">
          <span class="event-ico ${signal.severity === "高" ? "red" : ""}">${icon("i-bell")}</span>
          <div><strong>${esc(signal.title)}</strong><small>${esc(signal.model)} · ${esc(signal.time)} · ${D.statusLabel(signal)}</small></div>
          ${severityBadge(signal.severity)}
        </div>`).join("")}</div>`
      : `<div class="callout callout-green">${icon("i-check-circle")}<p>今日暂无直接归因至该交易员的风险信号。</p></div>`;

    openDrawer(`<div class="drawer-overlay" data-overlay="drawer">
      <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="traderDrawerTitle">
        <header class="drawer-head">
          <div>
            <span class="drawer-kicker">交易员画像 · 仅限授权管理岗位</span>
            <h2 id="traderDrawerTitle">${esc(trader.name)} 的风险画像</h2>
            <span class="signal-id">${esc(trader.institution)} · ${esc(trader.type)}交易员 · ${esc(trader.id)}</span>
          </div>
          <button class="icon-btn" type="button" data-close-overlay aria-label="关闭画像">${icon("i-x")}</button>
        </header>
        <div class="drawer-body">
          <div class="profile-head">
            <span class="profile-avatar">${esc(trader.name.charAt(0))}</span>
            <div>
              <strong>${esc(trader.name)}</strong>
              <small>${esc(trader.institution)} · ${esc(trader.riskLabel)} · 本月画像</small>
              <div class="trader-tags" style="margin-top:6px">${trader.tags.map((tag) => `<span class="tag ${tag.tone}">${esc(tag.text)}</span>`).join("")}</div>
            </div>
            <div class="profile-score"><strong>${trader.weightedScore}</strong><span>综合评分 / 100</span></div>
          </div>
          <div class="callout callout-blue">${icon("i-info")}<p>${esc(trader.summary)}</p></div>
          <div>
            <h3 class="drawer-section-title">评分维度 <span class="badge badge-navy">固定权重</span></h3>
            <div class="score-bars">${scoreRows}</div>
          </div>
          <div>
            <h3 class="drawer-section-title">关键指标</h3>
            <div class="metric-grid">${metrics}</div>
          </div>
          <div>
            <h3 class="drawer-section-title">今日关联信号</h3>
            ${linkedHtml}
          </div>
          <div class="callout callout-blue">${icon("i-lock")}<p>画像与评分仅用于风险管理，不作为公开排名，不与薪酬简单挂钩；访问、导出全程留痕，交易员可通过正式渠道提出异议并申请复核。</p></div>
        </div>
        <footer class="drawer-foot">
          <span class="foot-note">当前为演示样本，评分与指标均为模拟生成。</span>
          <div class="drawer-actions">
            <button class="btn btn-primary" type="button" data-trader-signals="${esc(trader.id)}" data-autofocus>查看该交易员信号 ${icon("i-arrow-right")}</button>
          </div>
        </footer>
      </aside>
    </div>`);
  }

  /* =========================================================
     Models
     ========================================================= */
  const modelDims = [
    { key: "all", label: "全部" },
    { key: "市场风险", label: "市场" },
    { key: "操作风险", label: "操作" },
    { key: "合规风险", label: "合规" },
    { key: "信用风险", label: "信用" },
    { key: "交易对手风险", label: "交易对手" },
    { key: "流动性风险", label: "流动性" }
  ];

  function getFilteredModels() {
    const f = state.modelFilters;
    const q = f.q.trim().toLowerCase();
    return D.models.filter((model) => {
      if (f.dimension !== "all" && model.dimension !== f.dimension) return false;
      if (q && ![model.id, model.name, model.threshold, model.dimension].join(" ").toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function renderModelFilters() {
    const container = $("#modelFilters");
    if (!container) return;
    const counts = {};
    D.models.forEach((model) => {
      counts[model.dimension] = (counts[model.dimension] || 0) + 1;
    });
    container.innerHTML = modelDims.map((dim) => {
      const count = dim.key === "all" ? D.models.length : counts[dim.key] || 0;
      const active = state.modelFilters.dimension === dim.key;
      return `<button type="button" class="pill ${active ? "active" : ""}" data-model-filter="${esc(dim.key)}">${esc(dim.label)}<span>${count}</span></button>`;
    }).join("");
  }

  function renderModels() {
    renderModelFilters();
    const list = getFilteredModels();
    const pageSize = state.modelFilters.pageSize;
    const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
    const page = Math.min(Math.max(1, state.modelFilters.page), totalPages);
    state.modelFilters.page = page;
    const pageItems = list.slice((page - 1) * pageSize, page * pageSize);
    const wrap = $("#modelTableWrap");
    if (!wrap) return;
    if (!list.length) {
      wrap.innerHTML = `<div class="empty-state"><span class="empty-ico">${icon("i-search")}</span><strong>没有符合条件的模型</strong><p>请调整筛选条件或搜索关键词。</p></div>`;
    } else {
      const rows = pageItems.map((model) => {
        const meta = D.dimensionMeta[model.dimension] || { short: model.dimension, color: "#64748b", soft: "#eef2f7" };
        const statusTone = model.status === "影子运行" ? "badge-amber" : "badge-green";
        return `<tr class="row-clickable" data-model-id="${esc(model.id)}" tabindex="0">
          <td><span class="cell-strong">${esc(model.id)} · ${esc(model.name)}</span><span class="cell-sub">${esc(model.priority)}</span></td>
          <td><span class="badge" style="background:${meta.soft};color:${meta.color}">${esc(meta.short)}</span></td>
          <td>${esc(model.level)}</td>
          <td><span class="badge badge-navy">${esc(model.freq)}</span></td>
          <td><span class="cell-clamp" title="${esc(model.threshold)}">${esc(model.threshold)}</span></td>
          <td class="num"><span class="cell-strong">${model.hitRate.toFixed(1)}%</span></td>
          <td><span class="badge ${statusTone}">${esc(model.status)}</span></td>
          <td><span class="text-link">登记卡 ${icon("i-chevron-right")}</span></td>
        </tr>`;
      }).join("");
      wrap.innerHTML = `<table class="data-table wide">
        <thead><tr><th>模型编号 / 名称</th><th>维度</th><th>层级</th><th>频率</th><th>当前阈值</th><th class="num">命中率</th><th>状态</th><th>操作</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
    }
    renderPager($("#modelPagination"), list.length, page, pageSize, "models");
  }

  function openModelModal(modelId) {
    const model = D.models.find((item) => item.id === modelId);
    if (!model) return;
    const relatedSignals = D.signals.filter((signal) => signal.model === model.id).length;
    const meta = D.dimensionMeta[model.dimension] || { short: model.dimension };
    const statusTone = model.status === "影子运行" ? "badge-amber" : "badge-green";
    const items = [
      ["模型编号", model.id],
      ["风险维度", model.dimension],
      ["监测层级", model.level],
      ["运行频率", model.freq],
      ["当前状态", model.status],
      ["阈值设定方法", model.method],
      ["当前阈值", model.threshold, true],
      ["数据来源", model.source],
      ["责任岗位", model.owner],
      ["上线日期", model.goLive],
      ["当前版本", model.version],
      ["近30日命中率 / 准确率", `${model.hitRate.toFixed(1)}% / ${model.accuracy.toFixed(1)}%`, true],
      ["规则说明", model.rule, true],
      ["变更记录", "V2026.12 · 阈值复核通过；V2026.09 · 完成回溯检验；所有变更均已留痕（演示数据）。", true]
    ];
    const registry = items.map((item) => `<div class="registry-item ${item[2] ? "span-2" : ""}"><span>${esc(item[0])}</span><strong>${esc(item[1])}</strong></div>`).join("");
    openModal(`<div class="modal-overlay" data-overlay="modal">
      <section class="modal" role="dialog" aria-modal="true" aria-labelledby="modelModalTitle">
        <header class="modal-head">
          <div>
            <span class="drawer-kicker">模型登记卡 · ${esc(meta.short)}</span>
            <h2 id="modelModalTitle">${esc(model.id)} · ${esc(model.name)}</h2>
            <p>${esc(model.dimension)} · ${esc(model.level)} · ${esc(model.freq)}频</p>
          </div>
          <button class="icon-btn" type="button" data-close-overlay aria-label="关闭模型登记卡">${icon("i-x")}</button>
        </header>
        <div class="modal-body">
          <div class="trader-tags" style="margin-bottom:11px">${badge(model.priority, "badge-blue")} <span class="badge ${statusTone}">${esc(model.status)}</span> ${badge("命中率 " + model.hitRate.toFixed(1) + "%", "badge-navy")}</div>
          <div class="registry-grid">${registry}</div>
        </div>
        <footer class="modal-foot">
          <button class="btn btn-ghost" type="button" data-close-overlay>关闭</button>
          ${relatedSignals > 0 ? `<button class="btn btn-primary" type="button" data-model-signals="${esc(model.id)}">查看关联信号（${relatedSignals}）${icon("i-arrow-right")}</button>` : '<button class="btn btn-ghost" type="button" disabled>暂无关联信号</button>'}
        </footer>
      </section>
    </div>`);
  }

  /* =========================================================
     Reports
     ========================================================= */
  function reportStatusTone(status) {
    return status === "已生成" ? "badge-green" : status === "待审阅" ? "badge-amber" : status === "待触发" ? "badge-red" : "badge-blue";
  }

  function renderReports() {
    const grid = $("#reportGrid");
    if (!grid) return;
    grid.innerHTML = D.reports.map((report) => {
      const isConditional = report.id === "major" || report.id === "special";
      const actions = isConditional
        ? `<button class="btn btn-soft btn-sm" type="button" data-report-preview="${report.id}">查看触发条件 ${icon("i-arrow-right")}</button>`
        : `<button class="btn btn-soft btn-sm" type="button" data-report-preview="${report.id}">预览 ${icon("i-arrow-right")}</button>
           <button class="btn btn-ghost btn-sm" type="button" data-report-export="${report.id}">${icon("i-download")}导出</button>`;
      return `<article class="report-card">
        <div class="report-top">
          <span class="report-icon ${["amber", "navy", "green"].includes(report.tone) ? report.tone : ""}">${icon(report.icon)}</span>
          <span class="badge ${reportStatusTone(report.status)}">${esc(report.status)}</span>
        </div>
        <div class="trader-tags"><span class="tag">${esc(report.freq)}报</span><span class="tag">${esc(report.recipient.split("、")[0])}</span></div>
        <h3>${esc(report.title)}</h3>
        <p>${esc(report.desc)}</p>
        <div class="report-meta"><span>最新：${esc(report.latest)}</span><span>${esc(report.freq)}</span></div>
        <div class="report-actions">${actions}</div>
      </article>`;
    }).join("");
  }

  function buildReportPreview(report) {
    if (report.id === "major") {
      return `<h4>触发情形</h4><ul>
          <li>严重超限或重大亏损，可能对资本、流动性或声誉造成重大影响；</li>
          <li>市场剧烈波动对头寸估值或压力测试结果产生重大影响；</li>
          <li>业务经营违法行为、重大操作风险事件或管理制度重大调整；</li>
          <li>其他按规定需要即时报告的事项。</li>
        </ul>
        <h4>报送要求</h4><ul>
          <li>触发后即时生成报告草稿，由风险主管岗复核，经授权后报送；</li>
          <li>同步风险与合规部，不得延报、瞒报；</li>
          <li>报告应包含事件经过、影响测算、已采取措施与后续安排。</li>
        </ul>
        <p>当前未触发重大事项，系统保持待命。演示环境中不生成真实报告。</p>`;
    }
    if (report.id === "special") {
      return `<p>专题报告支持围绕特定产品、特定市场、特定风险类别或特定风险事件按需生成，用于管理层专题研判。</p>
        <h4>可选专题方向</h4><ul>
          <li>重点交易员行为分析与画像变化；</li>
          <li>交易对手集中度与融资渠道结构专项分析；</li>
          <li>一级市场申购与二级市场卖出联动专项分析；</li>
          <li>到期资产与负债的期限错配专项分析。</li>
        </ul>
        <h4>演示生成方式</h4><p>点击页面右上角“生成专题报告”或本对话框外的生成按钮，将模拟生成《重点交易员行为分析》专题草稿。</p>`;
    }
    const intros = {
      daily: "今日全辖共触发风险信号 " + D.signals.length + " 条，待处置 " + D.openSignals + " 条，其中超时 " + D.overdueSignals + " 条。操作风险信号占比最高，主要集中于不利己偏离与交易对手集中度；交易员维度已实现全量归因。",
      weekly: "本周全辖风险信号较上周下降 6.4%，信号闭环率保持在 95% 以上。交易台层面重点关注现券不利己偏离、一二级联动亏损与交易对手类型集中度，处置进展总体符合时限要求。",
      instMonthly: "本月机构层限额执行总体平稳，量化监管指标全部达标；类交易性债券占比处于预警区间，已要求相关机构审慎新增并跟踪压降。交易员画像覆盖全部在岗交易员。",
      provinceMonthly: "全省 61 家法人机构监测运行正常，三维监测与延伸监测实现全覆盖。建议重点关注限额使用率偏高、画像评分持续下降的机构与人员，并将模型命中率变化纳入下月校准。",
      quarterly: "本季度市场风险、操作风险、合规风险总体可控，压力测试通过。信用风险独立模块与到期资产监测插件已完成试运行，交易员维度覆盖率持续提升，资本约束已开始向组合与个人传导。"
    };
    const kpiSets = {
      daily: [["今日信号", D.signals.length + " 条"], ["待处置", D.openSignals + " 条"], ["超时升级", D.overdueSignals + " 条"], ["近30日闭环率", "96.4%"]],
      weekly: [["本周信号", "612 条"], ["周环比", "−6.4%"], ["平均闭环时长", "3.6 天"], ["重点交易员", "18 人"]],
      instMonthly: [["量化指标达标", "6 / 6"], ["AC 售出占比", "4.1%"], ["制度执行", "3 / 4"], ["整改完成率", "92%"]],
      provinceMonthly: [["覆盖机构", "61 家"], ["纳入交易员", "1,286 人"], ["风险信号", D.signals.length + " 条"], ["风险健康度", "92"]],
      quarterly: [["压力测试", "通过"], ["重度预期损失", "1.02%"], ["市场风险资本占比", "2.84%"], ["资本分摊组合", "4 类"]]
    };
    const kpis = (kpiSets[report.id] || kpiSets.daily).map((item) => `<div class="report-kpi"><span>${esc(item[0])}</span><strong>${esc(item[1])}</strong></div>`).join("");
    const topSignals = D.signals.slice(0, 3).map((signal) => `<li>${esc(signal.title)} — ${esc(signal.institution)}${signal.traderName ? " · " + esc(signal.traderName) : " · 机构级"}（${D.statusLabel(signal)}）</li>`).join("");
    return `<p>${intros[report.id] || intros.daily}</p>
      <div class="report-kpis">${kpis}</div>
      <h4>一、重点信号</h4><ul>${topSignals}</ul>
      <h4>二、风险关注</h4><ul>
        <li>关注不利己偏离金额较大、偏离方向高度一致的交易员，核查定价依据与对手方情况；</li>
        <li>关注交易对手类型集中度、单一对手方集中度与同业业务敞口的变化；</li>
        <li>信用风险模块持续跟踪观察名单与禁投名单命中情况，按持仓余额分级推送。</li>
      </ul>
      <h4>三、下一步安排</h4><ul>
        <li>对待审核、待分配信号按时限完成流转，对超时信号自动升级并纳入月度通报；</li>
        <li>对画像评分持续下降的交易员开展谈话提醒，必要时限制权限；</li>
        <li>结合模型命中率与阈值回溯检验结果，持续校准规则与阈值。</li>
      </ul>
      <p style="margin-top:12px;color:#8a99ac">本报告由演示原型生成，数据均为模拟，不作为正式报送文件。</p>`;
  }

  function openReportModal(reportId) {
    const report = D.reports.find((item) => item.id === reportId);
    if (!report) return;
    const conditional = report.id === "major" || report.id === "special";
    openModal(`<div class="modal-overlay" data-overlay="modal">
      <section class="modal" role="dialog" aria-modal="true" aria-labelledby="reportModalTitle">
        <header class="modal-head">
          <div>
            <span class="drawer-kicker">报告预览 · 演示</span>
            <h2 id="reportModalTitle">${esc(report.title)}</h2>
            <p>${esc(report.latest)} · 报送对象：${esc(report.recipient)}</p>
          </div>
          <button class="icon-btn" type="button" data-close-overlay aria-label="关闭报告预览">${icon("i-x")}</button>
        </header>
        <div class="modal-body">
          <div class="report-preview">${buildReportPreview(report)}</div>
        </div>
        <footer class="modal-foot">
          <button class="btn btn-ghost" type="button" data-close-overlay>关闭</button>
          ${conditional ? "" : `<button class="btn btn-primary" type="button" data-report-export="${esc(report.id)}" data-autofocus>${icon("i-download")}导出演示文本</button>`}
        </footer>
      </section>
    </div>`);
  }

  /* =========================================================
     State changes
     ========================================================= */
  function refreshSignalViews() {
    recomputeAggregates();
    updateGlobalCounts();
    renderSignalSummary();
    renderSignals();
    renderOverviewSignals();
    renderMiniSignals($("#opSignalTable"), D.signals.filter((signal) => signal.dimension === "操作风险"), 6);
    renderMiniSignals($("#complianceSignalTable"), D.signals.filter((signal) => signal.dimension === "合规风险"), 5);
  }

  function advanceSignal(signalId) {
    const signal = D.signals.find((item) => item.id === signalId);
    if (!signal || signal.stage >= 7) return;
    signal.stage += 1;
    if (signal.stage >= 7) {
      signal.overdue = false;
      if (!signal.conclusion) signal.conclusion = "操作不规范";
    }
    refreshSignalViews();
    openSignalDrawer(signal.id);
    toast("信号 " + signal.id + " 已推进至「" + D.statusLabel(signal) + "」（演示）", "success");
  }

  function syncSignalControls() {
    const search = $("#signalSearch");
    const dimension = $("#signalDimension");
    const severity = $("#signalSeverity");
    const overdue = $("#signalOverdue");
    if (search) search.value = state.signalFilters.q;
    if (dimension) dimension.value = state.signalFilters.dimension;
    if (severity) severity.value = state.signalFilters.severity;
    if (overdue) overdue.checked = state.signalFilters.overdue;
  }

  function initTraderFilterOptions() {
    const select = $("#traderInstitution");
    if (!select) return;
    const institutions = Array.from(new Set(D.traders.map((trader) => trader.institution)));
    select.innerHTML = '<option value="all">全部机构</option>' + institutions.map((name) => `<option value="${esc(name)}">${esc(name)}</option>`).join("");
  }

  function updateCalculator() {
    const capitalInput = $("#calcCapital");
    const alphaInput = $("#calcAlpha");
    const shockInput = $("#calcShock");
    if (!capitalInput || !alphaInput || !shockInput) return;
    const capital = Number(capitalInput.value);
    const alpha = Number(alphaInput.value);
    const shock = Number(shockInput.value);
    const limit = (alpha / 100) * capital * 10000 / shock;
    const rounded = Math.round(limit * 10) / 10;
    const display = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
    const setText = (selector, text) => {
      const el = $(selector);
      if (el) el.textContent = text;
    };
    setText("#calcCapitalView", capital + " 亿元");
    setText("#calcAlphaView", alpha.toFixed(1) + "%");
    setText("#calcShockView", shock + " BP");
    setText("#calcFormula", "(" + alpha.toFixed(1) + "% × " + capital + " 亿元) ÷ " + shock + "BP");
    setText("#calcLimit", display);
  }

  /* =========================================================
     Export helpers
     ========================================================= */
  function downloadBlob(filename, content, mime) {
    const blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function csvEscape(value) {
    const text = String(value == null ? "" : value);
    return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }

  function exportRows(filename, rows) {
    const csv = "\uFEFF" + rows.map((row) => row.map(csvEscape).join(",")).join("\r\n");
    downloadBlob(filename, csv, "text/csv;charset=utf-8");
  }

  function signalCsvRows(list) {
    return [["信号编号", "风险信号", "模型", "风险维度", "交易员", "机构", "严重等级", "触发时间", "状态", "当前值", "触发阈值"]].concat(
      list.map((signal) => [
        signal.id,
        signal.title,
        signal.model,
        signal.dimension,
        signal.traderId ? signal.traderName : "机构级指标",
        signal.institution,
        signal.severity,
        "2026-12-15 " + signal.time,
        D.statusLabel(signal),
        signal.actual + (signal.unit || ""),
        signal.limitText || (signal.limit !== null ? signal.limit + (signal.unit || "") : "")
      ])
    );
  }

  function exportSignals(list, filename) {
    exportRows(filename, signalCsvRows(list));
    toast("已导出 " + list.length + " 条信号（演示）", "success");
  }

  function exportMarket() {
    const rows = [["指标", "当前值", "单位", "预警值", "容忍值", "限额值", "频率", "层级", "状态"]].concat(
      D.limitsMarket.map((row) => {
        const status = limitState(row);
        return [row.name, row.value, row.unit, row.warning, row.tolerance == null ? "—" : row.tolerance, row.limit == null ? "—" : row.limit, row.freq, row.level, status.label];
      })
    );
    exportRows("市场风险限额指标_20261215.csv", rows);
    toast("市场风险指标已导出（演示）", "success");
  }

  function exportCompliance() {
    const rows = [["指标", "监管/制度要求", "当前值", "类型", "状态"]].concat(
      D.complianceItems.map((item) => [item.name, item.requirement, item.value, item.type, item.status])
    );
    exportRows("合规指标清单_20261215.csv", rows);
    toast("合规清单已导出（演示）", "success");
  }

  function exportTraders() {
    const list = getFilteredTraders();
    const rows = [["姓名", "工号", "机构", "业务类型", "综合评分", "关注状态", "市场风控", "交易执行", "行为合规", "集中度与名单", "隔夜头寸(亿元)", "10Y DV01(万元/BP)", "日损益(万元)", "日止损使用率(%)", "今日信号"]].concat(
      list.map((trader) => [
        trader.name, trader.id, trader.institution, trader.type, trader.weightedScore, trader.riskLabel,
        trader.dims.market, trader.dims.execution, trader.dims.behavior, trader.dims.concentration,
        trader.overnight, trader.dv01, trader.dailyPnl, trader.stopUse, trader.signalsToday
      ])
    );
    exportRows("交易员画像_演示样本_20261215.csv", rows);
    toast("交易员画像已导出（演示）", "success");
  }

  function exportModels() {
    const list = getFilteredModels();
    const rows = [["模型编号", "模型名称", "风险维度", "监测层级", "频率", "当前阈值", "命中率(%)", "准确率(%)", "状态", "阈值设定方法"]].concat(
      list.map((model) => [model.id, model.name, model.dimension, model.level, model.freq, model.threshold, model.hitRate, model.accuracy, model.status, model.method])
    );
    exportRows("模型登记清单_20261215.csv", rows);
    toast("模型清单已导出（演示）", "success");
  }

  function exportReport(reportId) {
    const report = D.reports.find((item) => item.id === reportId);
    if (!report) return;
    if (report.id === "major" || report.id === "special") {
      toast("该报告为条件触发或按需生成，不提供固定版本导出（演示）", "warn");
      return;
    }
    const holder = document.createElement("div");
    holder.innerHTML = buildReportPreview(report);
    const text = report.title + "\n" +
      "最新版本：" + report.latest + "\n" +
      "报送对象：" + report.recipient + "\n\n" +
      holder.textContent.trim() + "\n";
    downloadBlob(report.title + "_演示文本_20261215.txt", text, "text/plain;charset=utf-8");
    toast("报告演示文本已导出", "success");
  }

  /* =========================================================
     Event wiring
     ========================================================= */
  function installGlobalHandlers() {
    document.addEventListener("click", (event) => {
      const closeBtn = event.target.closest("[data-close-overlay]");
      if (closeBtn) {
        closeOverlays();
        return;
      }
      const overlay = event.target.closest(".drawer-overlay, .modal-overlay");
      if (overlay && event.target === overlay) {
        closeOverlays();
        return;
      }
      const goto = event.target.closest("[data-goto]");
      if (goto) {
        event.preventDefault();
        closeNotify();
        navigate(goto.dataset.goto, { extTab: goto.dataset.extTab });
        return;
      }
      const extTabBtn = event.target.closest("#extTabs [data-ext-tab]");
      if (extTabBtn) {
        applyExtTab(extTabBtn.dataset.extTab);
        return;
      }
      const advance = event.target.closest("[data-signal-advance]");
      if (advance) {
        advanceSignal(advance.dataset.signalAdvance);
        return;
      }
      const transfer = event.target.closest("[data-signal-transfer]");
      if (transfer) {
        toast("演示：已模拟转交至风险主管岗，正式环境将记录转交原因与接收确认。", "success");
        return;
      }
      const traderSignals = event.target.closest("[data-trader-signals]");
      if (traderSignals) {
        const trader = D.traderById[traderSignals.dataset.traderSignals];
        state.signalFilters = { status: "all", dimension: "all", severity: "all", q: trader ? trader.name : "", overdue: false, page: 1, pageSize: 9 };
        syncSignalControls();
        closeOverlays();
        navigate("signals");
        renderSignals();
        toast("已按交易员" + (trader ? " " + trader.name : "") + "筛选信号（演示）", "success");
        return;
      }
      const modelSignals = event.target.closest("[data-model-signals]");
      if (modelSignals) {
        state.signalFilters = { status: "all", dimension: "all", severity: "all", q: modelSignals.dataset.modelSignals, overdue: false, page: 1, pageSize: 9 };
        syncSignalControls();
        closeOverlays();
        navigate("signals");
        renderSignals();
        toast("已筛选模型 " + modelSignals.dataset.modelSignals + " 的关联信号（演示）", "success");
        return;
      }
      const pageBtn = event.target.closest("[data-page-target]");
      if (pageBtn) {
        if (pageBtn.disabled || pageBtn.classList.contains("active")) return;
        const target = pageBtn.dataset.pageTarget;
        const num = Number(pageBtn.dataset.pageNum);
        if (target === "signals") {
          state.signalFilters.page = num;
          renderSignals();
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else if (target === "models") {
          state.modelFilters.page = num;
          renderModels();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        return;
      }
      const statusBtn = event.target.closest("#signalSummary [data-status]");
      if (statusBtn) {
        state.signalFilters.status = statusBtn.dataset.status;
        state.signalFilters.page = 1;
        renderSignals();
        return;
      }
      const modelFilter = event.target.closest("#modelFilters [data-model-filter]");
      if (modelFilter) {
        state.modelFilters.dimension = modelFilter.dataset.modelFilter;
        state.modelFilters.page = 1;
        renderModels();
        return;
      }
      const signalEl = event.target.closest("[data-signal-id]");
      if (signalEl) {
        openSignalDrawer(signalEl.dataset.signalId);
        return;
      }
      const traderEl = event.target.closest("[data-trader-id]");
      if (traderEl) {
        openTraderDrawer(traderEl.dataset.traderId);
        return;
      }
      const modelEl = event.target.closest("[data-model-id]");
      if (modelEl) {
        openModelModal(modelEl.dataset.modelId);
        return;
      }
      const preview = event.target.closest("[data-report-preview]");
      if (preview) {
        openReportModal(preview.dataset.reportPreview);
        return;
      }
      const reportExport = event.target.closest("[data-report-export]");
      if (reportExport) {
        exportReport(reportExport.dataset.reportExport);
        return;
      }
    });

    document.addEventListener("click", (event) => {
      if (!event.target.closest(".popover-wrap")) closeNotify();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if ($("#drawerRoot").children.length || $("#modalRoot").children.length) closeOverlays();
        else if ($("#sidebar").classList.contains("open")) closeSidebar();
        else if (!$("#notifyPopover").hidden) closeNotify();
        else hideTooltip();
        return;
      }
      if (event.key === "Tab" && activeOverlay) {
        const root = activeOverlay === "drawer" ? $("#drawerRoot") : $("#modalRoot");
        const focusables = $$('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', root)
          .filter((el) => el.offsetParent !== null);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && (document.activeElement === first || !root.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !root.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        const clickable = event.target.closest ? event.target.closest("tr[data-signal-id], tr[data-model-id], tr[data-trader-id], article[data-trader-id]") : null;
        if (clickable && event.target === clickable) {
          event.preventDefault();
          clickable.click();
        }
      }
    });
  }

  function initListeners() {
    installGlobalHandlers();

    const menuBtn = $("#menuBtn");
    if (menuBtn) {
      menuBtn.setAttribute("aria-expanded", "false");
      menuBtn.addEventListener("click", () => {
        if ($("#sidebar").classList.contains("open")) closeSidebar();
        else openSidebar();
      });
    }
    const scrim = $("#sidebarScrim");
    if (scrim) scrim.addEventListener("click", closeSidebar);

    const notifyBtn = $("#notifyBtn");
    if (notifyBtn) notifyBtn.addEventListener("click", toggleNotify);

    const refreshBtn = $("#refreshBtn");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", () => {
        refreshBtn.classList.add("spinning");
        window.setTimeout(() => refreshBtn.classList.remove("spinning"), 420);
        toast("数据已刷新（演示）· 当前批次 06:30 已完成，页面展示为模拟数据。", "success");
      });
    }

    const scopeSelect = $("#scopeSelect");
    if (scopeSelect) {
      scopeSelect.addEventListener("change", () => {
        const label = scopeSelect.options[scopeSelect.selectedIndex].textContent;
        toast("已切换至「" + label + "」视角（演示环境数据口径不变）。", "success");
      });
    }

    const trendRange = $("#overviewTrendRange");
    if (trendRange) {
      trendRange.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-range]");
        if (!button) return;
        state.overviewRange = Number(button.dataset.range);
        renderOverviewTrend();
      });
    }

    const penetrationTabs = $("#penetrationTabs");
    if (penetrationTabs) {
      penetrationTabs.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-level]");
        if (!button) return;
        state.penetrationLevel = button.dataset.level;
        renderPenetration();
      });
    }

    const traderSearch = $("#traderSearch");
    if (traderSearch) {
      traderSearch.addEventListener("input", () => {
        state.traderFilters.q = traderSearch.value;
        renderTraders();
      });
    }
    const traderInstitution = $("#traderInstitution");
    if (traderInstitution) {
      traderInstitution.addEventListener("change", () => {
        state.traderFilters.institution = traderInstitution.value;
        renderTraders();
      });
    }
    const traderType = $("#traderType");
    if (traderType) {
      traderType.addEventListener("change", () => {
        state.traderFilters.type = traderType.value;
        renderTraders();
      });
    }
    const traderRisk = $("#traderRisk");
    if (traderRisk) {
      traderRisk.addEventListener("change", () => {
        state.traderFilters.risk = traderRisk.value;
        renderTraders();
      });
    }

    const signalSearch = $("#signalSearch");
    if (signalSearch) {
      signalSearch.addEventListener("input", () => {
        state.signalFilters.q = signalSearch.value;
        state.signalFilters.page = 1;
        renderSignals();
      });
    }
    const signalDimension = $("#signalDimension");
    if (signalDimension) {
      signalDimension.addEventListener("change", () => {
        state.signalFilters.dimension = signalDimension.value;
        state.signalFilters.page = 1;
        renderSignals();
      });
    }
    const signalSeverity = $("#signalSeverity");
    if (signalSeverity) {
      signalSeverity.addEventListener("change", () => {
        state.signalFilters.severity = signalSeverity.value;
        state.signalFilters.page = 1;
        renderSignals();
      });
    }
    const signalOverdue = $("#signalOverdue");
    if (signalOverdue) {
      signalOverdue.addEventListener("change", () => {
        state.signalFilters.overdue = signalOverdue.checked;
        state.signalFilters.page = 1;
        renderSignals();
      });
    }
    const signalReset = $("#signalResetBtn");
    if (signalReset) {
      signalReset.addEventListener("click", () => {
        state.signalFilters = { status: "all", dimension: "all", severity: "all", q: "", overdue: false, page: 1, pageSize: 9 };
        syncSignalControls();
        renderSignals();
      });
    }

    const modelSearch = $("#modelSearch");
    if (modelSearch) {
      modelSearch.addEventListener("input", () => {
        state.modelFilters.q = modelSearch.value;
        state.modelFilters.page = 1;
        renderModels();
      });
    }

    ["calcCapital", "calcAlpha", "calcShock"].forEach((id) => {
      const input = $("#" + id);
      if (input) input.addEventListener("input", updateCalculator);
    });

    const exportOverview = $("#exportOverviewSignals");
    if (exportOverview) exportOverview.addEventListener("click", () => exportSignals(D.signals, "风险信号_全量_20261215.csv"));
    const exportMarketBtn = $("#exportMarketBtn");
    if (exportMarketBtn) exportMarketBtn.addEventListener("click", exportMarket);
    const exportOperationBtn = $("#exportOperationBtn");
    if (exportOperationBtn) exportOperationBtn.addEventListener("click", () => exportSignals(D.signals.filter((signal) => signal.dimension === "操作风险"), "操作风险信号_20261215.csv"));
    const exportComplianceBtn = $("#exportComplianceBtn");
    if (exportComplianceBtn) exportComplianceBtn.addEventListener("click", exportCompliance);
    const exportTradersBtn = $("#exportTradersBtn");
    if (exportTradersBtn) exportTradersBtn.addEventListener("click", exportTraders);
    const exportSignalsBtn = $("#exportSignalsBtn");
    if (exportSignalsBtn) exportSignalsBtn.addEventListener("click", () => exportSignals(getFilteredSignals(), "风险信号_筛选结果_20261215.csv"));
    const exportModelsBtn = $("#exportModelsBtn");
    if (exportModelsBtn) exportModelsBtn.addEventListener("click", exportModels);
    const newReportBtn = $("#newReportBtn");
    if (newReportBtn) {
      newReportBtn.addEventListener("click", () => {
        openReportModal("special");
        toast("已进入专题报告配置（演示）· 可选择专题方向后生成草稿。", "success");
      });
    }
  }

  /* =========================================================
     Init
     ========================================================= */
  function init() {
    recomputeAggregates();
    updateGlobalCounts();
    initTraderFilterOptions();

    renderOverviewTrend();
    renderOverviewDonut();
    renderPenetration();
    renderOverviewSignals();
    renderMarket();
    renderOperation();
    renderCompliance();
    applyExtTab("credit", true);
    renderExtension();
    renderTraders();
    renderSignals();
    renderModels();
    renderReports();
    updateCalculator();
    syncSignalControls();
    initListeners();

    const hash = location.hash.replace(/^#/, "");
    const initialPage = pageTitles[hash] ? hash : "overview";
    showPage(initialPage, { initial: true });
    window.addEventListener("hashchange", syncFromLocation);
    window.addEventListener("popstate", syncFromLocation);
    window.addEventListener("scroll", hideTooltip, { passive: true });
    window.addEventListener("resize", hideTooltip, { passive: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
