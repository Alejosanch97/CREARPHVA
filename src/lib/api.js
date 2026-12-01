/* =====================================================================
   CLIENTE DE LA API (Apps Script, sin CORS)
   - GET con ?action=…&token=…   · POST con body en texto plano (sin preflight)
   ===================================================================== */
import { SCRIPT_URL } from "../config";

export const NOT_CONFIGURED = !SCRIPT_URL;
const SESSION_KEY = "cp_session_v1";

export const getSession = () => { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch { return null; } };
export const setSession = (s) => localStorage.setItem(SESSION_KEY, JSON.stringify(s));
export const clearSession = () => {
  Object.keys(localStorage).filter((k) => k.startsWith("cp_")).forEach((k) => localStorage.removeItem(k));
};

let expired = false;
function onExpired() {
  if (expired) return;
  expired = true;
  clearSession();
  window.location.assign("/?expired=1");
}

export class ApiError extends Error {
  constructor(msg, extra = {}) { super(msg); Object.assign(this, extra); }
}

async function request(method, action, payload = {}, { timeoutMs = 30000 } = {}) {
  if (NOT_CONFIGURED) throw new ApiError("Falta conectar el backend: pon VITE_SCRIPT_URL en .env y reinicia (npm run dev).");
  const token = payload.token ?? getSession()?.token;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    if (method === "GET") {
      const qs = new URLSearchParams({ action, ...(token ? { token } : {}), ...clean(payload) });
      res = await fetch(`${SCRIPT_URL}?${qs}`, { signal: ctrl.signal });
    } else {
      res = await fetch(SCRIPT_URL, {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action, ...payload, token }),
      });
    }
  } catch (e) {
    clearTimeout(timer);
    throw new ApiError(navigator.onLine ? "No pudimos conectar con el servidor." : "Sin conexión a internet.", { network: true, cause: e });
  }
  clearTimeout(timer);
  let data = null;
  try { data = await res.json(); } catch { /* HTML de error de Google */ }
  if (!data) throw new ApiError(`Error del servidor (${res.status}).`, { network: true });
  if (data.status === "error") {
    if (data.code === "auth" && action !== "login") onExpired();
    throw new ApiError(data.message || "Error", { code: data.code });
  }
  return data;
}

function clean(o) {
  const x = {};
  Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== null && k !== "token") x[k] = String(v); });
  return x;
}

export const apiGet = (action, params, opts) => request("GET", action, params, opts);
export const apiPost = (action, body, opts) => request("POST", action, body, opts);
