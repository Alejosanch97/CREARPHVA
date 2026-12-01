# CREAR PHVA · Colegio Bilingüe Integral CREAR

Plataforma administrativa del colegio: **tareas Scrum** (tableros tipo Monday con sprints),
**cronograma** grupal y personal, **mensajería** con grupos y chats privados + **notificaciones push**,
y la sección grande de **PHVA** con metas, indicadores numéricos, acciones por fase y evaluación
personal, grupal e institucional.

- Frontend: React 18 + Vite (glassmorfismo, responsive para Mac, iPad y iPhone)
- Backend: Google Apps Script + Google Sheets (`apps-script/Code.gs`)
- Push: Vercel Function `api/push.js` con `web-push` (VAPID)
- Optimistic first: todo se ve al instante, se guarda en segundo plano y el **badge de sincronización** muestra el estado (guardando, sin señal, en cola, sincronizado).

👉 Pasos completos de instalación en **[GUIA.md](./GUIA.md)**.

```bash
npm install
cp .env.example .env   # pon VITE_SCRIPT_URL y VITE_VAPID_PUBLIC_KEY
npm run dev
```
