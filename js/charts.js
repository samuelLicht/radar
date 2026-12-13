// Gráficas en SVG sin librerías: minigráfica y gráfica de área con dos series y tooltip.
import { h, svg } from "./dom.js";

let gid = 0;

function smoothPath(points) {
  if (points.length < 2) return "";
  let d = `M${points[0][0].toFixed(1)},${points[0][1].toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

function gradient(id, color) {
  return svg(
    "linearGradient",
    { id, x1: "0", y1: "0", x2: "0", y2: "1" },
    svg("stop", { offset: "0%", "stop-color": color, "stop-opacity": "0.45" }),
    svg("stop", { offset: "100%", "stop-color": color, "stop-opacity": "0" }),
  );
}

export function sparkline(values, color = "#5b8cff") {
  const w = 96;
  const hgt = 36;
  const max = Math.max(1, ...values);
  const step = w / Math.max(1, values.length - 1);
  const pts = values.map((v, i) => [i * step, hgt - 4 - (v / max) * (hgt - 8)]);
  const id = `sg${++gid}`;
  const line = smoothPath(pts);
  return svg(
    "svg",
    { viewBox: `0 0 ${w} ${hgt}`, class: "spark", "aria-hidden": "true" },
    svg("defs", {}, gradient(id, color)),
    svg("path", { d: `${line} L${w},${hgt} L0,${hgt} Z`, fill: `url(#${id})` }),
    svg("path", { d: line, fill: "none", stroke: color, "stroke-width": "2", "stroke-linecap": "round", class: "spark-line" }),
  );
}

// series: [{ name, color, values }], labels: ["2026-12-01", ...]
export function areaChart(series, labels) {
  const W = 720;
  const H = 240;
  const pad = { l: 34, r: 12, t: 14, b: 26 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const max = Math.max(4, ...series.flatMap((s) => s.values));
  const nice = Math.ceil(max / 4) * 4;
  const x = (i) => pad.l + (labels.length > 1 ? (i / (labels.length - 1)) * iw : iw / 2);
  const y = (v) => pad.t + ih - (v / nice) * ih;

  const grid = [0, 1, 2, 3, 4].map((k) => {
    const v = (nice / 4) * k;
    const t = svg("text", { x: pad.l - 8, y: y(v) + 4, "text-anchor": "end", class: "axis" });
    t.textContent = String(v);
    return svg("g", {}, svg("line", { x1: pad.l, x2: W - pad.r, y1: y(v), y2: y(v), class: "grid" }), t);
  });
  const every = Math.ceil(labels.length / 8);
  const xLabels = labels.map((l, i) => {
    if (i % every && i !== labels.length - 1) return null;
    const t = svg("text", { x: x(i), y: H - 6, "text-anchor": "middle", class: "axis" });
    const d = new Date(`${l}T12:00:00`);
    t.textContent = d.toLocaleDateString("es-CO", { day: "numeric", month: "short" }).replace(".", "");
    return t;
  });

  const defs = svg("defs");
  const layers = series.map((s) => {
    const id = `ag${++gid}`;
    defs.append(gradient(id, s.color));
    const pts = s.values.map((v, i) => [x(i), y(v)]);
    const line = smoothPath(pts);
    return svg(
      "g",
      { class: "area-series" },
      svg("path", { d: `${line} L${x(labels.length - 1)},${y(0)} L${x(0)},${y(0)} Z`, fill: `url(#${id})`, class: "area-fill" }),
      svg("path", { d: line, fill: "none", stroke: s.color, "stroke-width": "2.5", "stroke-linecap": "round", class: "area-line", pathLength: "1" }),
    );
  });

  const cursor = svg("line", { x1: 0, x2: 0, y1: pad.t, y2: pad.t + ih, class: "cursor" });
  const dots = series.map((s) => svg("circle", { r: 5, cx: 0, cy: 0, fill: s.color, class: "cursor-dot" }));
  const hit = svg("rect", { x: pad.l, y: pad.t, width: iw, height: ih, fill: "transparent" });
  const chart = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "area", role: "img", "aria-label": series.map((s) => `${s.name}: ${s.values.reduce((a, b) => a + b, 0)}`).join(", ") }, defs, grid, xLabels, layers, cursor, dots, hit);

  const tipDate = h("strong");
  const tipRows = series.map((s) => {
    const val = h("b");
    return [val, h("div", { class: "tip-row" }, h("span", { class: "tip-dot", style: { "--c": s.color } }), h("span", {}, s.name), val)];
  });
  const tip = h("div", { class: "tip", hidden: true }, tipDate, tipRows.map((r) => r[1]));
  const wrap = h("div", { class: "area-wrap" }, chart, tip);

  const show = (clientX) => {
    const r = chart.getBoundingClientRect();
    const px = ((clientX - r.left) / r.width) * W;
    const i = Math.max(0, Math.min(labels.length - 1, Math.round(((px - pad.l) / iw) * (labels.length - 1))));
    cursor.setAttribute("x1", x(i));
    cursor.setAttribute("x2", x(i));
    series.forEach((s, k) => {
      dots[k].setAttribute("cx", x(i));
      dots[k].setAttribute("cy", y(s.values[i]));
      tipRows[k][0].textContent = String(s.values[i]);
    });
    tipDate.textContent = new Date(`${labels[i]}T12:00:00`).toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short" });
    wrap.classList.add("hover");
    tip.hidden = false;
    const left = (x(i) / W) * r.width;
    tip.style.setProperty("--x", `${Math.min(r.width - 150, Math.max(0, left - 70))}px`);
  };
  hit.addEventListener("pointermove", (e) => show(e.clientX));
  hit.addEventListener("pointerdown", (e) => show(e.clientX));
  wrap.addEventListener("pointerleave", () => {
    wrap.classList.remove("hover");
    tip.hidden = true;
  });
  return wrap;
}
