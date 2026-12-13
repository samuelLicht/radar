// Cifrado compatible con el recolector: PBKDF2-SHA256 + AES-256-GCM + gzip.
const enc = new TextEncoder();
const dec = new TextDecoder();

const b64 = {
  to(bytes) {
    let s = "";
    const arr = new Uint8Array(bytes);
    for (let i = 0; i < arr.length; i += 0x8000) s += String.fromCharCode(...arr.subarray(i, i + 0x8000));
    return btoa(s);
  },
  from(str) {
    const bin = atob(str);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  },
};

export async function saltFor(repo) {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(`radar-vacantes:${repo.toLowerCase()}`));
  return new Uint8Array(digest).slice(0, 16);
}

export async function deriveKey(passphrase, repo, iterations = 600000) {
  if (!passphrase || passphrase.length < 12) throw new Error("La frase debe tener al menos 12 caracteres.");
  const base = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: await saltFor(repo), iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

async function pipe(bytes, stream) {
  const res = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

export async function decryptJson(envelopeText, key) {
  const env = JSON.parse(envelopeText);
  if (env.v !== 1) throw new Error("Versión de archivo no soportada.");
  let plain;
  try {
    plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64.from(env.iv) }, key, b64.from(env.ct)));
  } catch {
    throw new Error("No se pudo descifrar: la frase no coincide.");
  }
  if (env.gz) plain = await pipe(plain, new DecompressionStream("gzip"));
  return JSON.parse(dec.decode(plain));
}

export async function encryptJson(obj, key, iterations = 600000) {
  const gz = await pipe(enc.encode(JSON.stringify(obj)), new CompressionStream("gzip"));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, gz);
  return JSON.stringify({ v: 1, alg: "A256GCM", kdf: "PBKDF2-SHA256", iter: iterations, gz: true, iv: b64.to(iv), ct: b64.to(ct) });
}

// Para guardar el token en el dispositivo, cifrado con la misma clave.
export async function encryptText(text, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(text));
  return JSON.stringify({ iv: b64.to(iv), ct: b64.to(ct) });
}

export async function decryptText(payload, key) {
  const { iv, ct } = JSON.parse(payload);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64.from(iv) }, key, b64.from(ct));
  return dec.decode(plain);
}
