// Debe coincidir con DEFAULT_PROFILE del recolector (una prueba lo verifica).
export const DEFAULT_PROFILE = {
  home_country: "Colombia",
  cities: ["tunja", "bogota"],
  levels_ok: ["practica", "trainee", "junior"],
  levels_maybe: ["semi"],
  max_years: 2,
  salary_min_cop: 2000000,
  show_without_salary: true,
  accept: { remote_worldwide: true, remote_latam: true, remote_colombia: true, hybrid_colombia: true, onsite_colombia: true },
  languages: { es: 1.0, en: 0.6 },
  skills: {
    java: 3, spring: 3, "spring boot": 3, javascript: 3, python: 3, html: 2, css: 2,
    typescript: 2, nodejs: 2, node: 2, flutter: 2, dart: 1, mongodb: 2, sql: 2, mysql: 2,
    postgresql: 1, react: 1, git: 1, rest: 1, api: 1, docker: 1, aws: 1, django: 1,
    fastapi: 1, express: 1,
  },
  notify_threshold: 70,
  show_threshold: 30,
  max_notifications_per_run: 8,
  companies: { greenhouse: [], lever: [], ashby: [] },
};

export function mergeProfile(override) {
  const clean = Object.fromEntries(Object.entries(override || {}).filter(([, v]) => v !== null && v !== undefined));
  const profile = { ...structuredClone(DEFAULT_PROFILE), ...clean };
  profile.accept = { ...DEFAULT_PROFILE.accept, ...(override?.accept || {}) };
  return profile;
}
