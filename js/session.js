// Desbloqueo: deriva la clave de la frase y guarda el token cifrado en el dispositivo.
import { CONFIG, repoFull } from "./config.js";
import { deriveKey, decryptJson, encryptText, decryptText } from "./crypto.js";
import { GitHub } from "./github.js";
import { kv } from "./db.js";

export const session = { key: null, gh: null };

export async function restore() {
  const [key, token] = await Promise.all([kv.get("key"), kv.get("token")]);
  if (!key || !token) return false;
  try {
    session.key = key;
    session.gh = new GitHub(await decryptText(token, key));
    return true;
  } catch {
    await forget();
    return false;
  }
}

export async function unlock(passphrase, token, remember) {
  token = token.trim();
  if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(token)) throw new Error("Ese no parece un token de GitHub.");
  const key = await deriveKey(passphrase, repoFull(), CONFIG.iterations);
  const gh = new GitHub(token);
  await gh.verify();
  // Si ya hay datos, comprobamos que la frase sea la misma que usa el recolector.
  const sample = await gh.getRaw("jobs.json.enc", CONFIG.dataBranch);
  if (sample) await decryptJson(sample, key);
  session.key = key;
  session.gh = gh;
  if (remember) {
    await kv.set("key", key);
    await kv.set("token", await encryptText(token, key));
  }
  return { hasData: Boolean(sample) };
}

export async function updateToken(token) {
  const gh = new GitHub(token.trim());
  await gh.verify();
  session.gh = gh;
  if (await kv.get("key")) await kv.set("token", await encryptText(token.trim(), session.key));
}

export function lock() {
  session.key = null;
  session.gh = null;
}

export async function forget() {
  lock();
  await kv.clear();
}
