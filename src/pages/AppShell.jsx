import { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { NavLink, Navigate, Outlet, useNavigate } from "react-router-dom";
import { LayoutDashboard, KanbanSquare, CalendarDays, MessagesSquare, Target, Grid2x2, UsersRound, Settings, BellRing, CheckCheck } from "lucide-react";
import { AppDataProvider, useApp } from "../lib/store";
import { getSession } from "../lib/api";
import { ensureSubscribed } from "../lib/push";
import { Avatar, Logo, SyncBadge, Toaster, Empty } from "../components/ui";
import { SCHOOL } from "../config";
import { timeAgo } from "../lib/util";

export default function AppShell() {
  if (!getSession()?.token) return <Navigate to="/" replace />;
  return (
    <AppDataProvider>
      <Shell />
    </AppDataProvider>
  );
}

const NAV = [
  { to: "/app", end: true, icon: LayoutDashboard, label: "Inicio" },
  { to: "/app/tareas", icon: KanbanSquare, label: "Tareas" },
  { to: "/app/cronograma", icon: CalendarDays, label: "Cronograma" },
  { to: "/app/mensajes", icon: MessagesSquare, label: "Mensajes", badge: "msgs" },
  { to: "/app/phva", icon: Target, label: "PHVA" },
  { to: "/app/dofa", icon: Grid2x2, label: "DOFA" },
  { to: "/app/equipo", icon: UsersRound, label: "Equipo" },
  { to: "/app/ajustes", icon: Settings, label: "Ajustes" },
];

function Shell() {
  const { me, unread, data, error, loading } = useApp();
  const nav = useNavigate();
  const [bell, setBell] = useState(false);
  const unreadMsgs = useMemo(() => Object.values(unread).reduce((a, b) => a + b, 0), [unread]);
  const unreadNotifs = (data?.notificaciones || []).filter((n) => !n.Leida).length;

  useEffect(() => { ensureSubscribed().catch(() => {}); }, []);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMsg = (e) => { if (e.data?.type === "navigate" && e.data.url) nav(e.data.url.replace(location.origin, "")); };
    navigator.serviceWorker.addEventListener("message", onMsg);
    return () => navigator.serviceWorker.removeEventListener("message", onMsg);
  }, [nav]);
  useEffect(() => { document.title = unreadMsgs ? `(${unreadMsgs}) CREAR PHVA` : "CREAR PHVA · " + SCHOOL; }, [unreadMsgs]);

  const ctx = { openBell: () => setBell((b) => !b), unreadNotifs };

  return (
    <>
      <div className="aurora"><i /><i /><i /><i /></div>
      <div className="shell">
        <aside className="side">
          <div className="side-in">
            <div className="side-grid" aria-hidden="true" />
            <div className="brand">
              <span className="brand-logo"><Logo size={40} /></span>
              <div className="brand-txt"><strong>CREAR PHVA</strong><small>{SCHOOL}</small></div>
            </div>
            <nav className="nav">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.end} title={n.label}>
                  <n.icon size={19} /><span>{n.label}</span>
                  {n.badge === "msgs" && unreadMsgs > 0 && <b className="count">{unreadMsgs > 99 ? "99+" : unreadMsgs}</b>}
                </NavLink>
              ))}
            </nav>
            <div className="side-foot">
              <SyncBadge />
              <NavLink to="/app/ajustes" className="me-chip">
                <Avatar user={me} size={34} />
                <div><strong>{me?.Nombre}</strong><small>{me?.Cargo || me?.Rol}</small></div>
              </NavLink>
            </div>
          </div>
        </aside>

        <main className="main">
          {loading && !data ? (
            <div className="page" style={{ paddingTop: 70 }}>
              <div className="skeleton" style={{ height: 140 }} />
              <div className="grid g3"><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div>
            </div>
          ) : !data ? (
            <div className="card" style={{ marginTop: 80 }}>
              <Empty icon={<BellRing />} title="No pudimos cargar los datos" text={error || "Revisa tu conexión."} action={<button className="btn primary" onClick={() => location.reload()}>Reintentar</button>} />
            </div>
          ) : (
            <Outlet context={ctx} />
          )}
        </main>
      </div>

      <nav className="tabs">
        {NAV.slice(0, 5).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}>
            <n.icon size={20} /><span>{n.label}</span>
            {n.badge === "msgs" && unreadMsgs > 0 && <b className="count">{unreadMsgs}</b>}
          </NavLink>
        ))}
      </nav>

      {bell && <NotifPanel onClose={() => setBell(false)} />}
      <Toaster />
    </>
  );
}

function NotifPanel({ onClose }) {
  const { data, readNotifs } = useApp();
  const nav = useNavigate();
  const items = [...(data?.notificaciones || [])].sort((a, b) => new Date(b.Creado) - new Date(a.Creado));
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <>
      <div style={{ position: "fixed", inset: 0, zIndex: 89 }} onClick={onClose} />
      <div className="notif-panel glass-strong">
        <header>
          <h4>Notificaciones</h4>
          <button className="btn ghost sm" onClick={() => readNotifs("all")}><CheckCheck size={15} /> Marcar todas</button>
        </header>
        <div className="notif-list">
          {!items.length && <Empty icon={<BellRing />} title="Todo al día" text="Aquí verás tareas asignadas, actividades nuevas y evaluaciones de tu PHVA." />}
          {items.map((n) => (
            <button key={n.Id} className={`notif ${n.Leida ? "" : "new"}`} onClick={() => { if (!n.Leida) readNotifs([n.Id]); onClose(); if (n.Url) nav(n.Url); }}>
              {!n.Leida ? <i className="notif-dot" /> : <i style={{ width: 8 }} />}
              <div className="grow"><strong>{n.Titulo}</strong><p>{n.Cuerpo}</p><small>{timeAgo(n.Creado)}</small></div>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
NotifPanel.propTypes = { onClose: PropTypes.func };
