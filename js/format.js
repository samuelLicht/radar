// Formatos y etiquetas en español. Funciones puras (se prueban en Node).
export const LEVELS = { practica: "Práctica", trainee: "Trainee", junior: "Junior", semi: "Semi senior", senior: "Senior", lead: "Lead" };
export const MODALITY = { remote: "Remoto", hybrid: "Híbrido", onsite: "Presencial" };
export const SCOPE = { colombia: "Colombia", latam: "LatAm", americas: "Américas", worldwide: "Mundial", unknown: "Sin confirmar" };
export const STATUS = { vista: "Vista", guardada: "Guardada", aplicada: "Aplicada", descartada: "Descartada" };

export function cop(value) {
  if (!value) return null;
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1).replace(".0", "").replace(".", ",")} M`;
  return `$${Math.round(value / 1000)} mil`;
}

export function salaryText(salary) {
  if (!salary) return null;
  const lo = cop(salary.cop_month_min);
  const hi = cop(salary.cop_month_max);
  if (!lo && !hi) return salary.text || null;
  return lo === hi || !hi ? `${lo} /mes` : `${lo} – ${hi} /mes`;
}

export function ago(iso, now = Date.now()) {
  if (!iso) return "";
  const diff = Math.max(0, now - new Date(iso).getTime());
  const h = Math.floor(diff / 3_600_000);
  if (h < 1) return "hace un momento";
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  if (d === 1) return "ayer";
  if (d < 30) return `hace ${d} días`;
  return new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "short" });
}

export function placeText(job) {
  const mod = MODALITY[job.modality];
  if (job.modality === "hybrid" || job.modality === "onsite") return [mod, job.location].filter(Boolean).join(" · ");
  const scope = SCOPE[job.remote_scope];
  if (job.modality === "remote") return `Remoto${scope && job.remote_scope !== "unknown" ? ` · ${scope}` : ""}`;
  return job.location || scope || "";
}

export function scoreTone(score) {
  if (score >= 80) return "top";
  if (score >= 65) return "good";
  if (score >= 45) return "ok";
  return "low";
}

export function todayKey(date = new Date()) {
  return date.toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
}
