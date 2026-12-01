import { useMemo } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { KanbanSquare, CalendarDays, MessagesSquare, Target, ArrowRight, Flame } from "lucide-react";
import PageHead from "../components/PageHead";
import { useApp, userById } from "../lib/store";
import { Avatar, Bar, Empty, Ring, Semaforo } from "../components/ui";
import { greet, firstName, today, addDays, fmtDay, parseYmd, h12, list, timeAgo, truthy } from "../lib/util";
import { planStats, semaforo, SEMAFORO, pctTxt } from "../lib/phva";
import { gestion, SCHOOL } from "../config";
import { STATUS, PRIORITY } from "./Tareas";

export default function Home() {
  const { data, me, msgs, unread } = useApp();
  const t = today();
  const myId = me?.User_Id;

  const myTasks = useMemo(() => (data.tareas || []).filter((x) => list(x.Responsables).includes(myId) && x.Estado !== "done")
    .sort((a, b) => (a.Fecha_Limite || "9999").localeCompare(b.Fecha_Limite || "9999")), [data.tareas, myId]);
  const late = myTasks.filter((x) => x.Fecha_Limite && x.Fecha_Limite < t).length;

  const week = useMemo(() => (data.actividades || []).filter((a) => a.Fecha >= t && a.Fecha <= addDays(t, 7) && !truthy(a.Hecha))
    .sort((a, b) => `${a.Fecha}${a.Hora_Inicio || ""}`.localeCompare(`${b.Fecha}${b.Hora_Inicio || ""}`)), [data.actividades, t]);
  const todayCount = week.filter((a) => a.Fecha === t).length;

  const myPlans = useMemo(() => (data.planes || []).filter((p) => p.Owner_Id === myId).map((p) => ({ p, s: planStats(p, data) })), [data, myId]);
  const idx = myPlans.filter((x) => x.s.indice != null);
  const myIndex = idx.length ? idx.reduce((a, x) => a + x.s.indice, 0) / idx.length : null;

  const unreadTotal = Object.values(unread).reduce((a, b) => a + b, 0);
  const lastChats = useMemo(() => {
    const m = new Map();
    msgs.forEach((x) => m.set(x.Chat_Id, x));
    return [...m.values()].sort((a, b) => new Date(b.Creado) - new Date(a.Creado)).slice(0, 4);
  }, [msgs]);
  const chatName = (c) => {
    if (c.startsWith("g:")) return data.grupos.find((g) => `g:${g.Id}` === c)?.Nombre || "Grupo";
    const other = c.slice(2).split("|").find((x) => x !== myId);
    return userById(data, other)?.Nombre || "Chat";
  };
  const k = semaforo(myIndex);

  return (
    <div className="page">
      <PageHead eyebrow={SCHOOL} title="Inicio" />

      <section className="hero ink">
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-main">
          <span className="mono-tag"><i />{new Date().toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase())}</span>
          <h2>{greet()}, {firstName(me?.Nombre)} ✦</h2>
          <p>
            {myTasks.length ? `Tienes ${myTasks.length} tarea${myTasks.length > 1 ? "s" : ""} abierta${myTasks.length > 1 ? "s" : ""}` : "No tienes tareas pendientes"}
            {late ? `, ${late} vencida${late > 1 ? "s" : ""}` : ""} · {todayCount ? `${todayCount} actividad${todayCount > 1 ? "es" : ""} hoy` : "agenda libre hoy"}.
          </p>
          <div className="row wrap" style={{ marginTop: 14 }}>
            <Link to="/app/tareas" className="btn accent"><KanbanSquare size={16} /> Ir a mis tableros</Link>
            <Link to="/app/phva" className="btn glass-dark"><Target size={16} /> Mi PHVA</Link>
          </div>
        </div>
        <div className="hero-ring"><Ring pct={myIndex} size={136} stroke={10} color={myIndex == null ? "rgba(255,255,255,.35)" : SEMAFORO[k].color} sub="Índice PHVA" /></div>
      </section>

      <div className="grid g4">
        <Kpi tone="var(--terra)" icon={<KanbanSquare />} label="Tareas abiertas" value={myTasks.length} foot={late ? <span style={{ color: "var(--bad)" }}><Flame size={12} /> {late} vencidas</span> : "Ninguna vencida"} />
        <Kpi tone="var(--plum)" icon={<CalendarDays />} label="Próximos 7 días" value={week.length} foot={`${todayCount} hoy`} />
        <Kpi tone="var(--sea)" icon={<MessagesSquare />} label="Mensajes sin leer" value={unreadTotal} foot={`${Object.keys(unread).length} chats`} />
        <Kpi tone="var(--indigo)" icon={<Target />} label="Mis planes PHVA" value={myPlans.length} foot={myIndex == null ? "Sin mediciones aún" : `Índice ${pctTxt(myIndex)}`} />
      </div>

      <div className="grid g2">
        <section className="card">
          <div className="card-head"><h3>Mis tareas</h3><Link to="/app/tareas?mine=1" className="btn ghost sm">Ver todo <ArrowRight size={14} /></Link></div>
          {!myTasks.length ? <Empty icon={<KanbanSquare />} title="Nada pendiente" text="Cuando te asignen tareas aparecerán aquí." /> : (
            <div className="list">
              {myTasks.slice(0, 6).map((x) => {
                const st = STATUS.find((s) => s.id === x.Estado) || STATUS[0];
                const pr = PRIORITY.find((p) => p.id === x.Prioridad);
                const proj = data.proyectos.find((p) => p.Id === x.Proyecto_Id);
                return (
                  <Link key={x.Id} to={`/app/tareas?p=${x.Proyecto_Id}&t=${x.Id}`} className="list-item">
                    <span className="chip" style={{ background: st.color, color: "#fff" }}>{st.label}</span>
                    <div className="grow"><div className="strong ellipsis">{x.Titulo}</div><div className="muted small ellipsis">{proj?.Nombre}</div></div>
                    {pr && <span className="prio" style={{ background: pr.bg, color: pr.color }}>{pr.label}</span>}
                    {x.Fecha_Limite && <span className={`small ${x.Fecha_Limite < t ? "due late" : "muted"}`}>{fmtDay(x.Fecha_Limite)}</span>}
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-head"><h3>Esta semana</h3><Link to="/app/cronograma" className="btn ghost sm">Cronograma <ArrowRight size={14} /></Link></div>
          {!week.length ? <Empty icon={<CalendarDays />} title="Semana despejada" text="No hay actividades en los próximos 7 días." /> : (
            <div className="list">
              {week.slice(0, 6).map((a) => {
                const d = parseYmd(a.Fecha);
                return (
                  <Link key={a.Id} to={`/app/cronograma?d=${a.Fecha}`} className="list-item">
                    <div className="date-tile"><b>{d.getDate()}</b><small>{["dom", "lun", "mar", "mié", "jue", "vie", "sáb"][d.getDay()]}</small></div>
                    <div className="grow"><div className="strong ellipsis">{a.Titulo}</div><div className="muted small">{a.Hora_Inicio ? h12(a.Hora_Inicio) : "Todo el día"}{a.Lugar ? ` · ${a.Lugar}` : ""}</div></div>
                    <span className="chip">{a.Tipo === "grupal" ? "Grupal" : "Personal"}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-head"><h3>Mi PHVA</h3><Link to="/app/phva" className="btn ghost sm">Abrir <ArrowRight size={14} /></Link></div>
          {!myPlans.length ? <Empty icon={<Target />} title="Crea tu primer plan" text="Define tus metas, indicadores y acciones por fase." action={<Link className="btn primary sm" to="/app/phva">Crear plan</Link>} /> : (
            <div className="stack">
              {myPlans.map(({ p, s }) => (
                <Link key={p.Id} to={`/app/phva/${p.Id}`} className="stack" style={{ gap: 6 }}>
                  <div className="row between"><span className="strong ellipsis">{p.Titulo}</span><Semaforo pct={s.indice} /></div>
                  <Bar pct={s.indice} color={gestion(p.Gestion).color} />
                  <div className="muted tiny">{gestion(p.Gestion).label} · {s.metasCount} metas · {s.accDone}/{s.acciones.length} acciones</div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-head"><h3>Conversaciones</h3><Link to="/app/mensajes" className="btn ghost sm">Mensajes <ArrowRight size={14} /></Link></div>
          {!lastChats.length ? <Empty icon={<MessagesSquare />} title="Sin mensajes" text="Escríbele a tu equipo sin salir de la plataforma." /> : (
            <div className="list">
              {lastChats.map((m) => (
                <Link key={m.Chat_Id} to={`/app/mensajes?c=${encodeURIComponent(m.Chat_Id)}`} className="list-item">
                  <Avatar user={userById(data, m.De_Id)} size={34} />
                  <div className="grow"><div className="strong ellipsis">{chatName(m.Chat_Id)}</div><div className="muted small ellipsis">{m.Texto}</div></div>
                  <div className="stack" style={{ alignItems: "flex-end", gap: 4 }}>
                    <span className="muted tiny">{timeAgo(m.Creado)}</span>
                    {unread[m.Chat_Id] > 0 && <span className="unread">{unread[m.Chat_Id]}</span>}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Kpi({ icon, label, value, foot, tone }) {
  return (
    <div className="kpi glass" style={{ "--tone": tone }}>
      <div className="label"><span className="kpi-ic">{icon}</span>{label}</div>
      <div className="value mono">{value}</div>
      <div className="foot">{foot}</div>
    </div>
  );
}
Kpi.propTypes = { tone: PropTypes.string, icon: PropTypes.node, label: PropTypes.node, value: PropTypes.node, foot: PropTypes.node };
