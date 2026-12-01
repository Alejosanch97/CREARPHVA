/* =====================================================================
   CREAR PHVA · CONFIGURACIÓN DEL FRONT
   - VITE_SCRIPT_URL  → URL /exec de Apps Script (.env y Vercel)
   - VITE_VAPID_PUBLIC_KEY → llave pública de push (respaldo; la real la da /api/push)
   ===================================================================== */
export const SCRIPT_URL = (import.meta.env.VITE_SCRIPT_URL || "").trim();
export const VAPID_PUBLIC_KEY = (import.meta.env.VITE_VAPID_PUBLIC_KEY || "").trim();

export const SCHOOL = "Colegio Bilingüe Integral CREAR";
export const APP_NAME = "CREAR PHVA";

/* Logo: guarda la imagen en public/logo.png (recomendado).
   Si no existe, se usa la URL de Pinterest como respaldo. */
export const LOGO_LOCAL = "/logo.png";
export const LOGO_REMOTE = "https://i.pinimg.com/736x/db/1e/03/db1e03964f0c50df7b69c3aa10bba738.jpg";

/* Gestiones de la Guía 34 (MEN) — colores validados para daltonismo, orden fijo */
export const GESTIONES = [
  { id: "directiva", label: "Directiva", color: "#3b5ba5" },
  { id: "academica", label: "Académica", color: "#d0683f" },
  { id: "administrativa", label: "Administrativa y financiera", color: "#0f9483" },
  { id: "comunidad", label: "Comunidad", color: "#9b59b6" },
];
export const gestion = (id) => GESTIONES.find((g) => g.id === id) || { id: "", label: "Sin gestión", color: "#8a8fa3" };

/* paleta para personas, grupos y tableros */
export const SWATCHES = ["#3b5ba5", "#d0683f", "#0f9483", "#9b59b6", "#c28a1e", "#2f6f9f", "#b5476b", "#5b6b2f"];
