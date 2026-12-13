// Filtros y orden de la lista. Funciones puras (se prueban en Node).
export const DEFAULT_FILTERS = {
  q: "",
  levels: [],
  modalities: [],
  scopes: [],
  minSalary: 0,
  techs: [],
  langs: [],
  status: "activas", // activas | nuevas | guardada | aplicada | descartada | todas
  minScore: 0,
  sort: "score", // score | recent | salary
};

const norm = (s) => (s || "").toString().normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const NOT_SKILL = /^✓ (Práctica|Trainee|Junior|Semi|Remoto|Híbrido|Presencial|Salario)/;

export function techsOf(job) {
  return (job.reasons || [])
    .filter((r) => r.startsWith("✓ ") && !NOT_SKILL.test(r))
    .flatMap((r) => r.slice(2).split(",").map((s) => s.trim()))
    .filter(Boolean);
}

export function statusOf(job, state) {
  return (state?.jobs?.[job.id] || {}).status || null;
}

export function isNew(job, state, sinceIso) {
  return !statusOf(job, state) && (!sinceIso || (job.first_seen || "") >= sinceIso);
}

export function applyFilters(jobs, f, state) {
  const q = norm(f.q).trim();
  const out = jobs.filter((job) => {
    const status = statusOf(job, state);
    if (f.status === "activas" && (status === "descartada" || job.closed)) return false;
    if (f.status === "nuevas" && status) return false;
    if (["guardada", "aplicada", "descartada"].includes(f.status) && status !== f.status) return false;
    if (f.levels.length && !f.levels.includes(job.level || "sin")) return false;
    if (f.modalities.length && !f.modalities.includes(job.modality || "remote")) return false;
    if (f.scopes.length && !f.scopes.includes(job.remote_scope || "unknown")) return false;
    if (f.minSalary && !((job.salary?.cop_month_max || 0) >= f.minSalary)) return false;
    if (f.langs.length && !f.langs.includes(job.lang)) return false;
    if (f.minScore && (job.score || 0) < f.minScore) return false;
    if (f.techs.length) {
      const hay = norm(`${job.title} ${(job.tags || []).join(" ")} ${(job.reasons || []).join(" ")} ${job.description || ""}`);
      if (!f.techs.every((t) => hay.includes(norm(t)))) return false;
    }
    if (q) {
      const hay = norm(`${job.title} ${job.company} ${job.location || ""} ${(job.tags || []).join(" ")}`);
      if (!q.split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  });
  const by = {
    score: (a, b) => (b.score || 0) - (a.score || 0) || (b.first_seen || "").localeCompare(a.first_seen || ""),
    recent: (a, b) => (b.published || b.first_seen || "").localeCompare(a.published || a.first_seen || ""),
    salary: (a, b) => (b.salary?.cop_month_max || 0) - (a.salary?.cop_month_max || 0) || (b.score || 0) - (a.score || 0),
  }[f.sort] || ((a, b) => (b.score || 0) - (a.score || 0));
  return out.sort(by);
}

export function countBy(jobs, fn) {
  const out = {};
  for (const j of jobs) {
    const k = fn(j);
    if (k) out[k] = (out[k] || 0) + 1;
  }
  return out;
}

// Une dos estados (celular y PC): por oferta gana el cambio más reciente.
export function mergeStates(a, b) {
  const jobs = { ...(a?.jobs || {}) };
  for (const [id, mark] of Object.entries(b?.jobs || {})) {
    if (!jobs[id] || (mark.updatedAt || 0) > (jobs[id].updatedAt || 0)) jobs[id] = mark;
  }
  return { v: 1, jobs };
}

export function perDay(jobs, days = 14, now = new Date()) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86_400_000);
    out.push({ key: d.toLocaleDateString("en-CA", { timeZone: "America/Bogota" }), count: 0 });
  }
  const index = Object.fromEntries(out.map((d, i) => [d.key, i]));
  for (const j of jobs) {
    if (!j.first_seen) continue;
    const k = new Date(j.first_seen).toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
    if (k in index) out[index[k]].count++;
  }
  return out;
}

// Serie diaria a partir de una lista de fechas ISO (o null).
export function seriesFromDates(dates, days = 14, now = new Date()) {
  return perDay(dates.filter(Boolean).map((d) => ({ first_seen: d })), days, now).map((d) => d.count);
}

// Cambio de los últimos 7 días frente a los 7 anteriores, en porcentaje entero (null si no hay base).
export function weekDelta(series) {
  const last = series.slice(-7).reduce((a, b) => a + b, 0);
  const prev = series.slice(-14, -7).reduce((a, b) => a + b, 0);
  if (!prev) return last ? null : 0;
  return Math.round(((last - prev) / prev) * 100);
}
