// Acceso al repo privado de datos con un token de grano fino (solo ese repo).
import { CONFIG } from "./config.js";

const API = "https://api.github.com";

export class GitHubError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function b64encode(text) {
  const bytes = new TextEncoder().encode(text);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const b64decode = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, "")), (c) => c.charCodeAt(0)));

export class GitHub {
  constructor(token, owner = CONFIG.owner, repo = CONFIG.dataRepo) {
    this.token = token;
    this.base = `${API}/repos/${owner}/${repo}`;
  }

  async request(path, { method = "GET", accept = "application/vnd.github+json", body } = {}) {
    const res = await fetch(`${this.base}${path}`, {
      method,
      cache: "no-store",
      headers: {
        Accept: accept,
        Authorization: `Bearer ${this.token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      let msg = res.statusText;
      try {
        msg = (await res.json()).message || msg;
      } catch {}
      throw new GitHubError(res.status, explain(res.status, msg));
    }
    return res;
  }

  async verify() {
    const res = await this.request("");
    return res.json();
  }

  // Devuelve el texto del archivo o null si no existe.
  async getRaw(path, ref) {
    try {
      const res = await this.request(`/contents/${path}?ref=${encodeURIComponent(ref)}`, { accept: "application/vnd.github.raw+json" });
      return await res.text();
    } catch (e) {
      if (e.status === 404) return null;
      throw e;
    }
  }

  // Devuelve { text, sha } o null si no existe (archivos pequeños).
  async getFile(path, ref) {
    try {
      const res = await this.request(`/contents/${path}?ref=${encodeURIComponent(ref)}`);
      const json = await res.json();
      return { text: b64decode(json.content || ""), sha: json.sha };
    } catch (e) {
      if (e.status === 404) return null;
      throw e;
    }
  }

  async putFile(path, ref, text, sha, message) {
    const res = await this.request(`/contents/${path}`, {
      method: "PUT",
      body: { message, content: b64encode(text), branch: ref, ...(sha ? { sha } : {}) },
    });
    const json = await res.json();
    return json.content?.sha;
  }

  async branchExists(ref) {
    try {
      await this.request(`/branches/${encodeURIComponent(ref)}`);
      return true;
    } catch (e) {
      if (e.status === 404) return false;
      throw e;
    }
  }

  async dispatch(inputs = {}) {
    await this.request(`/actions/workflows/${CONFIG.workflow}/dispatches`, { method: "POST", body: { ref: "main", inputs } });
  }

  async latestRun() {
    const res = await this.request(`/actions/workflows/${CONFIG.workflow}/runs?per_page=1`);
    const json = await res.json();
    return json.workflow_runs?.[0] || null;
  }
}

function explain(status, msg) {
  if (status === 401) return "El token no es válido o ya venció.";
  if (status === 403) return "El token no tiene permiso para esto. Revisa Contents y Actions en lectura y escritura.";
  if (status === 404) return "No encuentro el repo o el archivo. Revisa que el token tenga acceso a radar-datos.";
  if (status === 409 || status === 422) return "El archivo cambió en otro dispositivo.";
  return `GitHub respondió ${status}: ${msg}`;
}
