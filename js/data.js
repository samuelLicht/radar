// Carga las ofertas, guarda marcas/notas y el perfil, y resuelve choques entre dispositivos.
import { CONFIG } from "./config.js";
import { decryptJson, encryptJson } from "./crypto.js";
import { mergeStates } from "./filters.js";
import { session } from "./session.js";
import { kv } from "./db.js";
import { DEFAULT_PROFILE, mergeProfile } from "./profile-defaults.js";

const listeners = new Set();
export const store = {
  jobs: [],
  byId: new Map(),
  meta: null,
  health: null,
  state: { v: 1, jobs: {} },
  stateSha: null,
  profile: structuredClone(DEFAULT_PROFILE),
  profileSha: null,
  loaded: false,
  saving: false,
  error: null,
  lastVisit: null,
  sig: null,
};

export const onChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));
const emit = (what) => listeners.forEach((fn) => fn(what));

function setJobs(payload) {
  store.meta = payload ? { generated_at: payload.generated_at, count: payload.count, sources: payload.sources || {} } : null;
  store.jobs = payload?.jobs || [];
  store.byId = new Map(store.jobs.map((j) => [j.id, j]));
}

export async function loadCache() {
  const cached = await kv.get("jobsCache");
  if (!cached || !session.key) return false;
  try {
    setJobs(await decryptJson(cached, session.key));
    const st = await kv.get("stateCache");
    if (st) store.state = await decryptJson(st, session.key);
    const pf = await kv.get("profileCache");
    if (pf) store.profile = mergeProfile(await decryptJson(pf, session.key));
    store.sig = [cached, st || "", pf || ""].join("|");
    store.lastVisit = (await kv.get("lastVisit")) || null;
    store.loaded = true;
    emit("jobs");
    return true;
  } catch {
    return false;
  }
}

// Devuelve true si llegó algo distinto a lo que ya estaba en pantalla.
export async function refresh() {
  const { gh, key } = session;
  store.error = null;
  const before = store.sig;
  try {
    const [jobsText, healthText, stateFile, profileFile] = await Promise.all([
      gh.getRaw("jobs.json.enc", CONFIG.dataBranch),
      gh.getRaw("health.json", CONFIG.dataBranch),
      gh.getFile("state.json.enc", CONFIG.stateBranch),
      gh.getFile("profile.json.enc", CONFIG.stateBranch),
    ]);
    if (jobsText) {
      setJobs(await decryptJson(jobsText, key));
      kv.set("jobsCache", jobsText);
    }
    store.health = healthText ? JSON.parse(healthText) : null;
    if (stateFile) {
      store.state = mergeStates(await decryptJson(stateFile.text, key), pendingState());
      store.stateSha = stateFile.sha;
      kv.set("stateCache", stateFile.text);
    }
    if (profileFile) {
      store.profile = mergeProfile(await decryptJson(profileFile.text, key));
      store.profileSha = profileFile.sha;
      kv.set("profileCache", profileFile.text);
    }
    store.sig = [jobsText || "", stateFile?.text || "", profileFile?.text || ""].join("|");
    const prev = (await kv.get("lastVisit")) || null;
    store.lastVisit = prev;
    if (store.meta?.generated_at && store.meta.generated_at !== prev) kv.set("lastVisit", store.meta.generated_at);
  } catch (e) {
    store.error = e.message;
  }
  store.loaded = true;
  emit("jobs");
  return store.sig !== before;
}

// --- Marcas y notas -------------------------------------------------------
let dirty = null;
let timer = null;
const pendingState = () => dirty || { v: 1, jobs: {} };

export function mark(id) {
  return store.state.jobs[id] || {};
}

export function setMark(id, patch) {
  const next = { ...mark(id), ...patch, updatedAt: Date.now() };
  store.state.jobs[id] = next;
  dirty ??= { v: 1, jobs: {} };
  dirty.jobs[id] = next;
  emit("state");
  clearTimeout(timer);
  timer = setTimeout(saveState, 1200);
}

export async function saveState(attempt = 0) {
  if (!dirty || !session.gh) return;
  const changes = dirty;
  store.saving = true;
  emit("saving");
  try {
    const text = await encryptJson(store.state, session.key);
    store.stateSha = await session.gh.putFile("state.json.enc", CONFIG.stateBranch, text, store.stateSha, "Actualiza marcas");
    kv.set("stateCache", text);
    if (dirty === changes) dirty = null;
    store.error = null;
  } catch (e) {
    if ((e.status === 409 || e.status === 422) && attempt < 3) {
      const remote = await session.gh.getFile("state.json.enc", CONFIG.stateBranch);
      if (remote) {
        store.state = mergeStates(await decryptJson(remote.text, session.key), changes);
        store.stateSha = remote.sha;
      } else {
        store.stateSha = null;
      }
      return saveState(attempt + 1);
    }
    store.error = e.status === 404 ? "Aún no existe la rama state. Ejecuta “Revisar ofertas” una vez." : e.message;
  } finally {
    store.saving = false;
    emit("saving");
  }
}

// --- Perfil -----------------------------------------------------------------
export async function saveProfile(profile) {
  const text = await encryptJson(profile, session.key);
  try {
    store.profileSha = await session.gh.putFile("profile.json.enc", CONFIG.stateBranch, text, store.profileSha, "Actualiza perfil");
  } catch (e) {
    if (e.status !== 409 && e.status !== 422) throw e;
    const remote = await session.gh.getFile("profile.json.enc", CONFIG.stateBranch);
    store.profileSha = await session.gh.putFile("profile.json.enc", CONFIG.stateBranch, text, remote?.sha, "Actualiza perfil");
  }
  store.profile = mergeProfile(profile);
  emit("profile");
}

window.addEventListener("pagehide", () => {
  if (dirty) saveState();
});
