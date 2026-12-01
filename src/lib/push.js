/* =====================================================================
   NOTIFICACIONES PUSH (mismo patrón de Stars Fashion)
   - La llave pública la entrega /api/push (el mismo servidor que firma)
   - La suscripción de cada equipo se guarda en la hoja Push_Subs
   - iPhone/iPad: solo funciona si la app se agrega a la pantalla de inicio (iOS/iPadOS 16.4+)
   ===================================================================== */
import { VAPID_PUBLIC_KEY } from "../config";
import { apiPost } from "./api";

export const pushSupported = () => typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator;
export const permission = () => (pushSupported() ? Notification.permission : "unsupported");
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const isStandalone = () => window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
export const device = () => {
  const ua = navigator.userAgent;
  if (/ipad/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "iPad";
  if (/iphone/i.test(ua)) return "iPhone";
  if (/android/i.test(ua)) return "Android";
  if (/mac/i.test(ua)) return "Mac";
  return "Computador";
};

let regPromise = null;
export function registerSW() {
  if (!("serviceWorker" in navigator)) return Promise.resolve(null);
  if (!regPromise) regPromise = navigator.serviceWorker.register("/sw.js").catch(() => null);
  return regPromise;
}

function b64ToUint8(b64) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

let keyCache = null;
async function serverKey() {
  if (keyCache) return keyCache;
  try {
    const r = await fetch("/api/push", { cache: "no-store" });
    const j = await r.json();
    if (j.publicKey) return (keyCache = j.publicKey);
  } catch { /* en local (npm run dev) no hay función: usamos la del .env */ }
  return VAPID_PUBLIC_KEY || "";
}
const sameKey = (sub, key) => {
  try {
    const a = new Uint8Array(sub.options?.applicationServerKey || []), b = b64ToUint8(key);
    return a.length === 0 || (a.length === b.length && a.every((x, i) => x === b[i]));
  } catch { return true; }
};

export async function enableNotifications() {
  if (!pushSupported()) return { ok: false, reason: isIOS() && !isStandalone() ? "En iPad/iPhone primero: Compartir → Agregar a inicio, y abre la app desde ese ícono." : "Este navegador no soporta notificaciones." };
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return { ok: false, reason: "Bloqueaste las notificaciones. Actívalas en Ajustes del sistema → Notificaciones." };
  const sub = await ensureSubscribed({ force: true });
  localNotify("¡Listo! ✦", sub.ok ? "Te avisaremos de mensajes, tareas y actividades." : "Avisos activos solo con la app abierta.");
  return sub;
}

export async function ensureSubscribed({ force = false } = {}) {
  if (permission() !== "granted") return { ok: false, reason: "Falta dar permiso de notificaciones." };
  if (!("PushManager" in window)) return { ok: false, reason: isIOS() ? "Abre la app desde el ícono de inicio." : "Este navegador no soporta push." };
  const key = await serverKey();
  if (!key) return { ok: false, reason: "El servidor no tiene llave pública (VITE_VAPID_PUBLIC_KEY en Vercel)." };
  let sub, renewed = false;
  try {
    const reg = await registerSW();
    await navigator.serviceWorker.ready;
    sub = await reg.pushManager.getSubscription();
    if (sub && !sameKey(sub, key)) { await sub.unsubscribe(); sub = null; renewed = true; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(key) });
  } catch (e) {
    return { ok: false, reason: "El equipo no aceptó la suscripción: " + (e?.message || e) };
  }
  const sig = sub.endpoint.slice(-40) + key.slice(0, 8);
  if (!force && !renewed && localStorage.getItem("cp_pushsig") === sig) return { ok: true, reason: "Notificaciones conectadas ✓", sub };
  try {
    await apiPost("push_subscribe", { subscription: sub.toJSON(), device: device() });
    localStorage.setItem("cp_pushsig", sig);
    return { ok: true, reason: renewed ? "Notificaciones renovadas ✓" : "Notificaciones conectadas ✓", sub };
  } catch (e) {
    return { ok: false, reason: "La hoja no guardó la suscripción: " + e.message };
  }
}

export async function testSelf(onSending) {
  const r = await ensureSubscribed();
  if (!r.ok) return r;
  onSending?.();
  try {
    const res = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ test: true, subscription: r.sub.toJSON(), url: "/app" }) });
    const j = await res.json();
    return j.ok ? { ok: true, reason: "Prueba enviada ✓ (llega en ~4 s)" } : { ok: false, reason: "Vercel no pudo enviar: " + (j.error || res.status) };
  } catch (e) {
    return { ok: false, reason: "No se pudo llamar a /api/push: " + e.message };
  }
}

export async function localNotify(title, body, url = "/app", tag) {
  if (permission() !== "granted") return false;
  const reg = await registerSW();
  const opts = { body, icon: "/icon-192.png", badge: "/icon-192.png", data: { url }, tag };
  try {
    if (reg?.showNotification) await reg.showNotification(title, opts);
    else new Notification(title, opts);
    return true;
  } catch { return false; }
}
