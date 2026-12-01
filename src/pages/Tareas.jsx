import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { useSearchParams } from "react-router-dom";
import { Plus, ArrowLeft, KanbanSquare, Table2, Rocket, Flag, Pencil, Trash2, Search, ListChecks, MessageSquare, CalendarClock, Send, X, Users, Lock, Globe2, CircleCheckBig } from "lucide-react";
import PageHead from "../components/PageHead";
import { useApp, userById, isAdmin } from "../lib/store";
import { Avatar, AvatarStack, Bar, Empty, Field, PeoplePicker, Seg, Sheet, Swatches, toast } from "../components/ui";
import { today, fmtDay, diffDays, list, norm, uid, timeAgo, addDays } from "../lib/util";
import { SWATCHES } from "../config";

export const STATUS = [
  { id: "backlog", label: "Backlog", color: "#8a8fa3" },
  { id: "todo", label: "Por hacer", color: "#3b5ba5" },
  { id: "doing", label: "En curso", color: "#d0683f" },
  { id: "review", label: "Revisión", color: "#9b59b6" },
  { id: "done", label: "Hecho", color: "#24875a" },
];
export const PRIORITY = [
  { id: "baja", label: "Baja", color: "#5d6380", bg: "rgba(93,99,128,.1)" },
  { id: "media", label: "Media", color: "#2f5596", bg: "rgba(59,91,165,.12)" },
  { id: "alta", label: "Alta", color: "#a54d2a", bg: "rgba(208,104,63,.15)" },
  { id: "critica", label: "Crítica", color: "#fff", bg: "#c2413b" },
];
const POINTS = [1, 2, 3, 5, 8, 13];
const st = (id) => STATUS.find((s) => s.id === id) || STATUS[1];

export default function Tareas() {
  const { data, me } = useApp();
  const [sp, setSp] = useSearchParams();
  const pid = sp.get("p");
  const tid = sp.get("t");
  const proj = data.proyectos.find((p) => p.Id === pid);
  const [projSheet, setProjSheet] = useState(null);
  const openTask = (id) => { const n = new URLSearchParams(sp); if (id) n.set("t", id); else n.delete("t"); setSp(n, { replace: !id }); };
  const task = tid ? data.tareas.find((x) => x.Id === tid) : null;

  return (
    <div className="page">
      {proj ? (
        <Board proj={proj} onBack={() => setSp({})} onEdit={() => setProjSheet(proj)} openTask={openTask} />
      ) : (
        <Projects onNew={() => setProjSheet({})} openProj={(id) => setSp({ p: id })} mine={sp.get("mine") === "1"} openTask={(t) => setSp({ p: t.Proyecto_Id, t: t.Id })} />
      )}
      {projSheet && <ProjectSheet proj={projSheet} onClose={() => setProjSheet(null)} onCreated={(id) => setSp({ p: id })} />}
      {task && <TaskSheet task={task} proj={proj} me={me} onClose={() => openTask(null)} />}
    </div>
  );
}

/* =================== galería de tableros =================== */
function Projects({ onNew, openProj, mine, openTask }) {
  const { data, me } = useApp();
  const [view, setView] = useState(mine ? "mine" : "boards");
  const myTasks = data.tareas.filter((t) => list(t.Responsables).includes(me.User_Id));
  return (
    <>
      <PageHead eyebrow="Scrum · tableros compartidos" title="Tareas" actions={<button className="btn primary" onClick={onNew}><Plus size={16} /> <span>Nuevo tablero</span></button>} />
      <Seg value={view} onChange={setView} options={[{ id: "boards", label: "Tableros", count: data.proyectos.length }, { id: "mine", label: "Mis tareas", count: myTasks.filter((t) => t.Estado !== "done").length }]} />
      {view === "boards" ? (
        !data.proyectos.length ? (
          <div className="card"><Empty icon={<KanbanSquare />} title="Crea el primer tablero" text="Un tablero reúne un objetivo, sus sprints y las tareas del equipo. Ej.: «Matrículas 2027», «Semana institucional»." action={<button className="btn primary" onClick={onNew}><Plus size={16} /> Nuevo tablero</button>} /></div>
        ) : (
          <div className="proj-grid">
            {data.proyectos.map((p) => {
              const tasks = data.tareas.filter((t) => t.Proyecto_Id === p.Id);
              const done = tasks.filter((t) => t.Estado === "done").length;
              const pct = tasks.length ? (done / tasks.length) * 100 : 0;
              const active = data.sprints.find((s) => s.Proyecto_Id === p.Id && s.Estado === "activo");
              const members = list(p.Miembros).map((id) => userById(data, id));
              const grupo = data.grupos.find((g) => g.Id === p.Grupo_Id);
              return (
                <button key={p.Id} className="proj-card glass" onClick={() => openProj(p.Id)}>
                  <span className="stripe" style={{ background: p.Color || "var(--indigo)" }} />
                  <div className="row between">
                    <span className="chip">{grupo ? <><Users size={12} /> {grupo.Nombre}</> : members.length ? <><Lock size={12} /> Privado</> : <><Globe2 size={12} /> Todo el equipo</>}</span>
                    {active && <span className="chip" style={{ color: "var(--terra)" }}><Rocket size={12} /> {active.Nombre}</span>}
                  </div>
                  <div><h4>{p.Nombre}</h4><p className="muted small" style={{ marginTop: 4 }}>{p.Objetivo || p.Descripcion || "Sin objetivo definido"}</p></div>
                  <div className="stack" style={{ gap: 6 }}>
                    <div className="row between small"><span className="muted">{done}/{tasks.length} tareas</span><span className="strong mono">{Math.round(pct)}%</span></div>
                    <Bar pct={pct} color={p.Color || "var(--indigo)"} h={6} />
                  </div>
                  <AvatarStack users={members.length ? members : [userById(data, p.Owner_Id)]} />
                </button>
              );
            })}
          </div>
        )
      ) : (
        <div className="card"><TaskTable tasks={myTasks} openTask={openTask} showProject /></div>
      )}
    </>
  );
}
Projects.propTypes = { onNew: PropTypes.func, openProj: PropTypes.func, mine: PropTypes.bool, openTask: PropTypes.func };

/* =================== tablero de un proyecto =================== */
function Board({ proj, onBack, onEdit, openTask }) {
  const { data, me, save } = useApp();
  const sprints = data.sprints.filter((s) => s.Proyecto_Id === proj.Id).sort((a, b) => String(a.Inicio).localeCompare(String(b.Inicio)));
  const active = sprints.find((s) => s.Estado === "activo");
  const [scope, setScope] = useState(active ? active.Id : "all");
  const [view, setView] = useState("board");
  const [who, setWho] = useState("all");
  const [q, setQ] = useState("");
  const [sprintSheet, setSprintSheet] = useState(null);
  const [dragId, setDragId] = useState(null);
  const [over, setOver] = useState(null);

  useEffect(() => { if (scope !== "all" && scope !== "backlog" && !sprints.some((s) => s.Id === scope)) setScope(active ? active.Id : "all"); }, [sprints, scope, active]);

  const all = data.tareas.filter((t) => t.Proyecto_Id === proj.Id);
  const tasks = all.filter((t) => {
    if (scope === "backlog" && t.Sprint_Id) return false;
    if (scope !== "all" && scope !== "backlog" && t.Sprint_Id !== scope) return false;
    if (who === "mine" && !list(t.Responsables).includes(me.User_Id)) return false;
    if (q && !norm(`${t.Titulo} ${t.Etiquetas}`).includes(norm(q))) return false;
    return true;
  }).sort((a, b) => (Number(a.Orden) || 0) - (Number(b.Orden) || 0));

  const sprint = sprints.find((s) => s.Id === scope);
  const cols = sprint ? STATUS.slice(1) : STATUS;
  const colOf = (t) => (sprint && t.Estado === "backlog" ? "todo" : t.Estado || "backlog");
  const pts = (arr) => arr.reduce((s, t) => s + (Number(t.Puntos) || 0), 0);
  const sprintTasks = sprint ? all.filter((t) => t.Sprint_Id === sprint.Id) : [];
  const spDone = pts(sprintTasks.filter((t) => t.Estado === "done")), spTotal = pts(sprintTasks);
  const daysLeft = sprint?.Fin ? diffDays(sprint.Fin, today()) : null;
  const members = list(proj.Miembros).map((id) => userById(data, id)).filter(Boolean);

  const move = (id, estado) => {
    const t = data.tareas.find((x) => x.Id === id);
    if (!t || colOf(t) === estado) return;
    const max = Math.max(0, ...all.filter((x) => x.Estado === estado).map((x) => Number(x.Orden) || 0));
    save("Tareas", { ...t, Estado: estado, Orden: max + 1 });
  };

  const newTask = (estado) => {
    const id = uid("T");
    const sid = sprint ? sprint.Id : "";
    save("Tareas", { Id: id, Proyecto_Id: proj.Id, Sprint_Id: sid, Titulo: "Nueva tarea", Estado: estado || (sid ? "todo" : "backlog"), Prioridad: "media", Puntos: 1, Responsables: [me.User_Id], Checklist_JSON: [], Orden: Date.now() % 1e7 });
    openTask(id);
  };

  const closeSprint = () => {
    if (!sprint) return;
    const pending = sprintTasks.filter((t) => t.Estado !== "done");
    if (!window.confirm(`¿Cerrar «${sprint.Nombre}»? ${pending.length} tarea(s) sin terminar volverán al backlog.`)) return;
    save("Sprints", { ...sprint, Estado: "cerrado" });
    pending.forEach((t) => save("Tareas", { ...t, Sprint_Id: "", Estado: "backlog" }));
    toast(`Sprint cerrado · ${spDone}/${spTotal} puntos completados`, "gold");
    setScope("all");
  };
  const startSprint = () => {
    if (!sprint) return;
    sprints.filter((s) => s.Estado === "activo" && s.Id !== sprint.Id).forEach((s) => save("Sprints", { ...s, Estado: "cerrado" }));
    save("Sprints", { ...sprint, Estado: "activo", Inicio: sprint.Inicio || today() }, { okMsg: "¡Sprint en marcha! 🚀" });
  };

  return (
    <>
      <PageHead eyebrow={<button className="row" style={{ gap: 4 }} onClick={onBack}><ArrowLeft size={13} /> Tableros</button>} title={proj.Nombre}
        actions={<><span className="hide-sm"><AvatarStack users={members} /></span><button className="icon-btn solid" onClick={onEdit} aria-label="Editar tablero"><Pencil size={16} /></button><button className="btn primary" onClick={() => newTask()}><Plus size={16} /> Tarea</button></>} />

      {(proj.Objetivo || proj.Descripcion) && <p className="muted" style={{ marginTop: -8 }}>🎯 {proj.Objetivo || proj.Descripcion}</p>}

      <div className="board-head glass">
        <select className="input" style={{ width: "auto", minWidth: 190 }} value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="all">Todo el tablero</option>
          <option value="backlog">Backlog ({all.filter((t) => !t.Sprint_Id).length})</option>
          {sprints.map((s) => <option key={s.Id} value={s.Id}>{s.Estado === "activo" ? "🚀 " : s.Estado === "cerrado" ? "✓ " : ""}{s.Nombre}</option>)}
        </select>
        <button className="btn soft sm" onClick={() => setSprintSheet({ Proyecto_Id: proj.Id, Nombre: `Sprint ${sprints.length + 1}`, Inicio: today(), Fin: addDays(today(), 13), Estado: "planeado" })}><Flag size={14} /> Nuevo sprint</button>
        <div className="grow" />
        <label className="search-mini" style={{ width: 200 }}><Search size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar tarea…" /></label>
        <Seg small value={who} onChange={setWho} options={[{ id: "all", label: "Todos" }, { id: "mine", label: "Mías" }]} />
        <Seg small value={view} onChange={setView} options={[{ id: "board", label: "", icon: <KanbanSquare size={15} /> }, { id: "table", label: "", icon: <Table2 size={15} /> }]} />
      </div>

      {sprint && (
        <div className="sprint-bar glass">
          <div>
            <div className="row"><strong className="display" style={{ fontSize: 18 }}>{sprint.Nombre}</strong><span className="chip">{sprint.Estado}</span></div>
            <div className="muted small">{fmtDay(sprint.Inicio)} → {fmtDay(sprint.Fin)}{daysLeft != null && sprint.Estado === "activo" ? ` · ${daysLeft >= 0 ? `${daysLeft} días restantes` : "vencido"}` : ""}</div>
          </div>
          <div className="stack" style={{ gap: 6 }}>
            <div className="row between small"><span className="muted">🎯 {sprint.Meta || "Sin meta del sprint"}</span><span className="strong mono">{spDone}/{spTotal} pts</span></div>
            <Bar pct={spTotal ? (spDone / spTotal) * 100 : 0} color="var(--sea)" />
          </div>
          <div className="row">
            <button className="icon-btn" onClick={() => setSprintSheet(sprint)} aria-label="Editar sprint"><Pencil size={15} /></button>
            {sprint.Estado === "planeado" && <button className="btn accent sm" onClick={startSprint}><Rocket size={14} /> Iniciar</button>}
            {sprint.Estado === "activo" && <button className="btn soft sm" onClick={closeSprint}><CircleCheckBig size={14} /> Cerrar sprint</button>}
          </div>
        </div>
      )}

      {view === "board" ? (
        <div className="board">
          {cols.map((c) => {
            const items = tasks.filter((t) => colOf(t) === c.id);
            return (
              <div key={c.id} className={`col ${over === c.id ? "over" : ""}`}
                onDragOver={(e) => { e.preventDefault(); setOver(c.id); }} onDragLeave={() => setOver(null)}
                onDrop={(e) => { e.preventDefault(); setOver(null); move(e.dataTransfer.getData("text/plain") || dragId, c.id); setDragId(null); }}>
                <div className="col-head"><i style={{ background: c.color }} />{c.label}<span className="n">{items.length}</span><span className="pts">{pts(items)} pts</span></div>
                <div className="col-list">
                  {items.map((t) => <TaskCard key={t.Id} t={t} onOpen={() => openTask(t.Id)} dragging={dragId === t.Id} onDrag={setDragId} />)}
                  <button className="add-inline" onClick={() => newTask(c.id)}><Plus size={14} /> Agregar</button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card"><TaskTable tasks={tasks} openTask={(t) => openTask(t.Id)} /></div>
      )}

      {sprintSheet && <SprintSheet sprint={sprintSheet} onClose={() => setSprintSheet(null)} onSaved={(id) => setScope(id)} />}
    </>
  );
}
Board.propTypes = { proj: PropTypes.object, onBack: PropTypes.func, onEdit: PropTypes.func, openTask: PropTypes.func };

function TaskCard({ t, onOpen, dragging, onDrag }) {
  const { data } = useApp();
  const pr = PRIORITY.find((p) => p.id === t.Prioridad);
  const check = t.Checklist_JSON || [];
  const late = t.Fecha_Limite && t.Fecha_Limite < today() && t.Estado !== "done";
  return (
    <button className={`tcard ${dragging ? "dragging" : ""}`} draggable onClick={onOpen}
      onDragStart={(e) => { e.dataTransfer.setData("text/plain", t.Id); e.dataTransfer.effectAllowed = "move"; onDrag(t.Id); }} onDragEnd={() => onDrag(null)}>
      <span className="t">{t.Titulo}</span>
      <div className="meta">
        {pr && <span className="prio" style={{ background: pr.bg, color: pr.color }}>{pr.label}</span>}
        {Number(t.Puntos) > 0 && <span className="pts-pill">{t.Puntos}</span>}
        {check.length > 0 && <span className="row" style={{ gap: 3 }}><ListChecks size={13} /> {check.filter((c) => c.done).length}/{check.length}</span>}
        {(t.Comentarios_JSON || []).length > 0 && <span className="row" style={{ gap: 3 }}><MessageSquare size={13} /> {t.Comentarios_JSON.length}</span>}
        {t.Fecha_Limite && <span className={`row due ${late ? "late" : ""}`} style={{ gap: 3 }}><CalendarClock size={13} /> {fmtDay(t.Fecha_Limite)}</span>}
        <span className="grow" />
        <AvatarStack users={list(t.Responsables).map((id) => userById(data, id))} size={22} max={3} />
      </div>
    </button>
  );
}
TaskCard.propTypes = { t: PropTypes.object, onOpen: PropTypes.func, dragging: PropTypes.bool, onDrag: PropTypes.func };

/* tabla tipo Monday agrupada por estado */
function TaskTable({ tasks, openTask, showProject = false }) {
  const { data, save } = useApp();
  if (!tasks.length) return <Empty icon={<Table2 />} title="Sin tareas aquí" text="Cambia el filtro o crea una tarea nueva." />;
  return (
    <div className="mtable-wrap">
      <table className="mtable">
        <thead><tr><th>Tarea</th>{showProject && <th>Tablero</th>}<th>Responsables</th><th>Estado</th><th>Prioridad</th><th>Pts</th><th>Fecha límite</th></tr></thead>
        <tbody>
          {STATUS.map((s) => {
            const items = tasks.filter((t) => (t.Estado || "backlog") === s.id);
            if (!items.length) return null;
            return [
              <tr key={s.id} className="grp"><td colSpan={showProject ? 7 : 6}><span className="grp-mark" style={{ background: s.color }} />{s.label} <span className="muted small">· {items.length}</span></td></tr>,
              ...items.map((t) => {
                const pr = PRIORITY.find((p) => p.id === t.Prioridad);
                const late = t.Fecha_Limite && t.Fecha_Limite < today() && t.Estado !== "done";
                return (
                  <tr key={t.Id} className="item" onClick={() => openTask(t)}>
                    <td style={{ borderLeft: `3px solid ${s.color}` }}><span className="strong">{t.Titulo}</span></td>
                    {showProject && <td className="muted small">{data.proyectos.find((p) => p.Id === t.Proyecto_Id)?.Nombre}</td>}
                    <td><AvatarStack users={list(t.Responsables).map((id) => userById(data, id))} size={24} /></td>
                    <td className="status-cell" onClick={(e) => e.stopPropagation()}>
                      <select value={t.Estado || "backlog"} style={{ background: st(t.Estado || "backlog").color }} onChange={(e) => save("Tareas", { ...t, Estado: e.target.value })}>
                        {STATUS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                      </select>
                    </td>
                    <td>{pr && <span className="prio" style={{ background: pr.bg, color: pr.color }}>{pr.label}</span>}</td>
                    <td className="mono">{t.Puntos || "—"}</td>
                    <td className={late ? "due late" : "muted"}>{t.Fecha_Limite ? fmtDay(t.Fecha_Limite) : "—"}</td>
                  </tr>
                );
              }),
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}
TaskTable.propTypes = { tasks: PropTypes.array, openTask: PropTypes.func, showProject: PropTypes.bool };

/* =================== hoja de tarea =================== */
function TaskSheet({ task, onClose, me }) {
  const { data, save, remove, comment } = useApp();
  const [d, setD] = useState(() => ({ ...task, Checklist_JSON: task?.Checklist_JSON || [], Responsables: list(task?.Responsables) }));
  const [newItem, setNewItem] = useState("");
  const [txt, setTxt] = useState("");
  const [people, setPeople] = useState(false);
  if (!task) return null;
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const sprints = data.sprints.filter((s) => s.Proyecto_Id === task.Proyecto_Id && s.Estado !== "cerrado");
  const proj = data.proyectos.find((p) => p.Id === task.Proyecto_Id);
  const canDelete = isAdmin(me) || task.Creador_Id === me.User_Id || proj?.Owner_Id === me.User_Id;

  const commit = (close = true) => {
    if (!d.Titulo?.trim()) return toast("Escribe el título de la tarea.", "error");
    save("Tareas", { ...d, Titulo: d.Titulo.trim() });
    if (close) onClose();
  };
  const setCheck = (arr) => { set("Checklist_JSON", arr); save("Tareas", { ...d, Checklist_JSON: arr }); };
  const sendComment = () => { if (!txt.trim()) return; comment(task.Id, txt.trim()); setTxt(""); };

  return (
    <Sheet open onClose={() => commit(true)} wide title={<input className="input" style={{ fontFamily: "var(--display)", fontSize: 21, fontWeight: 600, border: 0, background: "transparent", padding: 0, minHeight: 0 }} value={d.Titulo || ""} onChange={(e) => set("Titulo", e.target.value)} onFocus={(e) => d.Titulo === "Nueva tarea" && e.target.select()} autoFocus={d.Titulo === "Nueva tarea"} />}
      subtitle={`${proj?.Nombre || ""} · creada por ${userById(data, task.Creador_Id)?.Nombre || "—"}`}
      footer={<>{canDelete && <button className="btn danger left" onClick={() => { if (window.confirm("¿Borrar esta tarea?")) { remove("Tareas", task.Id, { okMsg: "Tarea borrada" }); onClose(); } }}><Trash2 size={15} /> Borrar</button>}<button className="btn primary" onClick={() => commit(true)}>Guardar</button></>}>
      <div className="stack" style={{ gap: 14 }}>
        <Seg value={d.Estado || "backlog"} onChange={(v) => set("Estado", v)} options={STATUS.map((s) => ({ id: s.id, label: s.label }))} />
        <div className="form">
          <Field label="Responsables" full>
            <div className="row wrap">
              {d.Responsables.map((id) => <span key={id} className="person-chip on"><Avatar user={userById(data, id)} size={22} />{userById(data, id)?.Nombre}</span>)}
              <button type="button" className="btn soft sm" onClick={() => setPeople((p) => !p)}><Users size={14} /> {people ? "Listo" : "Asignar"}</button>
            </div>
            {people && <PeoplePicker users={data.users} value={d.Responsables} onChange={(v) => set("Responsables", v)} />}
          </Field>
          <Field label="Prioridad">
            <select value={d.Prioridad || "media"} onChange={(e) => set("Prioridad", e.target.value)}>{PRIORITY.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
          </Field>
          <Field label="Puntos de historia" hint="Esfuerzo relativo (Fibonacci)">
            <Seg small value={String(d.Puntos || 1)} onChange={(v) => set("Puntos", Number(v))} options={POINTS.map((p) => ({ id: String(p), label: String(p) }))} />
          </Field>
          <Field label="Fecha límite"><input type="date" value={d.Fecha_Limite || ""} onChange={(e) => set("Fecha_Limite", e.target.value)} /></Field>
          <Field label="Sprint">
            <select value={d.Sprint_Id || ""} onChange={(e) => setD((x) => ({ ...x, Sprint_Id: e.target.value, Estado: e.target.value && x.Estado === "backlog" ? "todo" : !e.target.value ? "backlog" : x.Estado }))}>
              <option value="">Backlog (sin sprint)</option>
              {sprints.map((s) => <option key={s.Id} value={s.Id}>{s.Nombre}</option>)}
            </select>
          </Field>
          <Field label="Descripción" full><textarea value={d.Descripcion || ""} onChange={(e) => set("Descripcion", e.target.value)} placeholder="Criterios de aceptación, contexto, enlaces…" /></Field>
          <Field label="Etiquetas" full hint="Separadas por coma"><input value={d.Etiquetas || ""} onChange={(e) => set("Etiquetas", e.target.value)} placeholder="matrículas, rectoría" /></Field>
        </div>

        <div>
          <div className="section-title"><ListChecks size={14} /> Checklist {d.Checklist_JSON.length > 0 && `· ${d.Checklist_JSON.filter((c) => c.done).length}/${d.Checklist_JSON.length}`}</div>
          {d.Checklist_JSON.length > 0 && <Bar pct={(d.Checklist_JSON.filter((c) => c.done).length / d.Checklist_JSON.length) * 100} color="var(--sea)" h={5} />}
          <div className="checklist" style={{ marginTop: 6 }}>
            {d.Checklist_JSON.map((c) => (
              <label key={c.id} className={`check-item ${c.done ? "done" : ""}`}>
                <input type="checkbox" checked={!!c.done} onChange={() => setCheck(d.Checklist_JSON.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)))} />
                <span>{c.txt}</span>
                <button type="button" className="icon-btn" onClick={(e) => { e.preventDefault(); setCheck(d.Checklist_JSON.filter((x) => x.id !== c.id)); }}><X size={14} /></button>
              </label>
            ))}
            <form className="row" onSubmit={(e) => { e.preventDefault(); if (!newItem.trim()) return; setCheck([...d.Checklist_JSON, { id: uid("c"), txt: newItem.trim(), done: false }]); setNewItem(""); }}>
              <input className="input" value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="Agregar paso…" />
              <button className="btn soft sm"><Plus size={14} /></button>
            </form>
          </div>
        </div>

        <div>
          <div className="section-title"><MessageSquare size={14} /> Comentarios</div>
          <div className="comments">
            {(task.Comentarios_JSON || []).map((c) => (
              <div key={c.id} className="comment">
                <Avatar user={userById(data, c.de)} size={30} />
                <div className="body"><small><b>{userById(data, c.de)?.Nombre}</b> · {timeAgo(c.at)}</small>{c.txt}</div>
              </div>
            ))}
            <div className="row">
              <input className="input" value={txt} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendComment()} placeholder="Escribe un comentario… (avisamos a los responsables)" />
              <button className="send-btn" onClick={sendComment} disabled={!txt.trim()}><Send size={16} /></button>
            </div>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
TaskSheet.propTypes = { task: PropTypes.object, onClose: PropTypes.func, me: PropTypes.object };

/* =================== hojas de proyecto y sprint =================== */
function ProjectSheet({ proj, onClose, onCreated }) {
  const { data, save, remove, me } = useApp();
  const isNew = !proj.Id;
  const [d, setD] = useState({ Color: SWATCHES[0], Estado: "activo", ...proj, Miembros: list(proj.Miembros) });
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const submit = () => {
    if (!d.Nombre?.trim()) return toast("Ponle nombre al tablero.", "error");
    const id = save("Proyectos", { ...d, Nombre: d.Nombre.trim() }, { okMsg: isNew ? "Tablero creado ✦" : "Guardado" });
    onClose();
    if (isNew) onCreated(id);
  };
  const canDelete = !isNew && (isAdmin(me) || proj.Owner_Id === me.User_Id);
  return (
    <Sheet open onClose={onClose} title={isNew ? "Nuevo tablero" : "Editar tablero"} subtitle="Un objetivo, sus sprints y las tareas del equipo."
      footer={<>{canDelete && <button className="btn danger left" onClick={() => { if (window.confirm("¿Borrar el tablero con TODAS sus tareas y sprints?")) { remove("Proyectos", proj.Id, { okMsg: "Tablero borrado" }); onClose(); } }}><Trash2 size={15} /> Borrar</button>}<button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={submit}>{isNew ? "Crear" : "Guardar"}</button></>}>
      <div className="form">
        <Field label="Nombre" full><input value={d.Nombre || ""} onChange={(e) => set("Nombre", e.target.value)} placeholder="Ej. Matrículas 2027" autoFocus /></Field>
        <Field label="Objetivo (resultado esperado)" full><textarea value={d.Objetivo || ""} onChange={(e) => set("Objetivo", e.target.value)} placeholder="¿Qué logramos cuando este tablero termine?" /></Field>
        <Field label="Grupo (opcional)" hint="Todo el grupo verá el tablero">
          <select value={d.Grupo_Id || ""} onChange={(e) => set("Grupo_Id", e.target.value)}>
            <option value="">Sin grupo</option>
            {data.grupos.map((g) => <option key={g.Id} value={g.Id}>{g.Emoji} {g.Nombre}</option>)}
          </select>
        </Field>
        <Field label="Color"><Swatches colors={SWATCHES} value={d.Color} onChange={(c) => set("Color", c)} /></Field>
        <Field label="Miembros" full hint="Sin grupo ni miembros = visible para todo el equipo administrativo.">
          <PeoplePicker users={data.users} value={d.Miembros} onChange={(v) => set("Miembros", v)} />
        </Field>
      </div>
    </Sheet>
  );
}
ProjectSheet.propTypes = { proj: PropTypes.object, onClose: PropTypes.func, onCreated: PropTypes.func };

function SprintSheet({ sprint, onClose, onSaved }) {
  const { save, remove } = useApp();
  const [d, setD] = useState(sprint);
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const isNew = !sprint.Id;
  const submit = () => {
    if (!d.Nombre?.trim()) return toast("Ponle nombre al sprint.", "error");
    if (d.Fin && d.Inicio && d.Fin < d.Inicio) return toast("La fecha final va después del inicio.", "error");
    const id = save("Sprints", d, { okMsg: isNew ? "Sprint creado" : "Sprint guardado" });
    onSaved(id); onClose();
  };
  return (
    <Sheet open onClose={onClose} title={isNew ? "Nuevo sprint" : "Editar sprint"} subtitle="Bloques cortos (1–3 semanas) con una meta clara."
      footer={<>{!isNew && <button className="btn danger left" onClick={() => { if (window.confirm("¿Borrar el sprint? Sus tareas vuelven al backlog.")) { remove("Sprints", sprint.Id); onClose(); } }}><Trash2 size={15} /> Borrar</button>}<button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={submit}>Guardar</button></>}>
      <div className="form">
        <Field label="Nombre"><input value={d.Nombre || ""} onChange={(e) => set("Nombre", e.target.value)} /></Field>
        <Field label="Estado">
          <select value={d.Estado} onChange={(e) => set("Estado", e.target.value)}>
            <option value="planeado">Planeado</option><option value="activo">Activo</option><option value="cerrado">Cerrado</option>
          </select>
        </Field>
        <Field label="Inicio"><input type="date" value={d.Inicio || ""} onChange={(e) => set("Inicio", e.target.value)} /></Field>
        <Field label="Fin"><input type="date" value={d.Fin || ""} onChange={(e) => set("Fin", e.target.value)} /></Field>
        <Field label="Meta del sprint" full><textarea value={d.Meta || ""} onChange={(e) => set("Meta", e.target.value)} placeholder="Al terminar este sprint habremos…" /></Field>
      </div>
    </Sheet>
  );
}
SprintSheet.propTypes = { sprint: PropTypes.object, onClose: PropTypes.func, onSaved: PropTypes.func };
