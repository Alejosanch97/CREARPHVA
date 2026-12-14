import { useMemo, useState } from "react";
import PropTypes from "prop-types";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Plus, CalendarDays, Trash2, MapPin, Clock, Globe2, Lock, Users, CheckCircle2, Target } from "lucide-react";
import PageHead from "../components/PageHead";
import { useApp, userById, isAdmin } from "../lib/store";
import { AvatarStack, Empty, Field, PeoplePicker, Seg, Sheet, toast } from "../components/ui";
import { fechasDe, toggleVez } from "../lib/phva";
import AutoText from "../components/AutoText";
import { today, ymd, parseYmd, MESES, fmtLong, h12, list, truthy, addDays, fmtDay } from "../lib/util";

export const CATEGORIAS = [
  { id: "institucional", label: "Institucional", color: "#3b5ba5" },
  { id: "academica", label: "Académica", color: "#d0683f" },
  { id: "reunion", label: "Reunión", color: "#0f9483" },
  { id: "evento", label: "Evento", color: "#9b59b6" },
  { id: "administrativa", label: "Administrativa", color: "#c28a1e" },
  { id: "personal", label: "Personal", color: "#5d6380" },
  { id: "phva", label: "PHVA · Hacer", color: "#b4475e" },
];
const CAT_FORM = CATEGORIAS.filter((c) => c.id !== "phva"); // la categoría PHVA la pone la app sola

/* acciones del PHVA en fase «Hacer» → entradas personales del responsable (una por cada fecha) */
function phvaEventos(data, myId) {
  const planes = {}; (data.planes || []).forEach((p) => { planes[p.Id] = p; });
  const out = [];
  (data.acciones || []).forEach((a) => {
    if (a.Fase !== "H") return;
    const pl = planes[a.Plan_Id];
    const mine = a.Responsable_Id ? a.Responsable_Id === myId : pl && pl.Owner_Id === myId;
    if (!mine) return;
    const fs = fechasDe(a);
    fs.forEach((x, i) => {
      if (!x.f) return;
      out.push({
        Id: `phva-${a.Id}-${i}`, Titulo: `${a.Descripcion}${fs.length > 1 ? ` (${i + 1}/${fs.length})` : ""}`,
        Fecha: x.f, Tipo: "personal", Publica: false, Categoria: "phva", Hecha: x.ok, Owner_Id: myId, Responsables: [],
        Lugar: a.Linea || "", _phva: { accion: a, idx: i, plan: pl },
      });
    });
  });
  return out;
}
const cat = (id) => CATEGORIAS.find((c) => c.id === id) || CATEGORIAS[0];
const DOW = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const covers = (a, day) => a.Fecha && day >= a.Fecha && day <= (a.Fecha_Fin && a.Fecha_Fin >= a.Fecha ? a.Fecha_Fin : a.Fecha);
const sortEv = (a, b) => `${a.Fecha}${a.Hora_Inicio || "00"}`.localeCompare(`${b.Fecha}${b.Hora_Inicio || "00"}`);

export default function Cronograma() {
  const { data, me } = useApp();
  const [sp, setSp] = useSearchParams();
  const sel = sp.get("d") || today();
  const [cursor, setCursor] = useState(() => { const d = parseYmd(sel); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [filter, setFilter] = useState("all");
  const [edit, setEdit] = useState(null);
  const myId = me.User_Id;
  const nav = useNavigate();

  const phva = useMemo(() => phvaEventos(data, myId), [data.acciones, data.planes, myId]); // eslint-disable-line react-hooks/exhaustive-deps
  const acts = useMemo(() => [...(data.actividades || []), ...phva].filter((a) => {
    if (filter === "grupal") return a.Tipo === "grupal";
    if (filter === "mine") return a.Tipo !== "grupal" && (a.Owner_Id === myId || list(a.Responsables).includes(myId));
    if (filter === "public") return !a._phva && a.Tipo !== "grupal" && truthy(a.Publica) && a.Owner_Id !== myId;
    if (filter === "phva") return !!a._phva;
    return true;
  }), [data.actividades, phva, filter, myId]);
  const openEv = (a) => (a._phva ? a._phva.plan && nav(`/app/phva/${a._phva.plan.Id}`) : setEdit(a));

  const weeks = useMemo(() => {
    const first = new Date(cursor);
    const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return ymd(d); });
  }, [cursor]);

  const selDay = acts.filter((a) => covers(a, sel)).sort(sortEv);
  const upcoming = acts.filter((a) => a.Fecha > sel && a.Fecha <= addDays(sel, 21)).sort(sortEv).slice(0, 8);
  const pick = (d) => setSp({ d }, { replace: true });
  const moveMonth = (n) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + n, 1));
  const goToday = () => { const t = today(); pick(t); const d = parseYmd(t); setCursor(new Date(d.getFullYear(), d.getMonth(), 1)); };
  const newAct = (fecha = sel, tipo = filter === "mine" || filter === "public" ? "personal" : "grupal") => setEdit({ Fecha: fecha, Tipo: tipo, Publica: false, Categoria: tipo === "personal" ? "personal" : "institucional", Responsables: [] });

  return (
    <div className="page">
      <PageHead eyebrow="Planeación del año" title="Cronograma" actions={<button className="btn primary" onClick={() => newAct()}><Plus size={16} /> <span>Actividad</span></button>} />

      <div className="row wrap between">
        <Seg value={filter} onChange={setFilter} options={[
          { id: "all", label: "Todo" },
          { id: "grupal", label: "Grupal", icon: <Users size={14} /> },
          { id: "mine", label: "Personal", icon: <Lock size={14} /> },
          { id: "public", label: "Públicas del equipo", icon: <Globe2 size={14} /> },
          { id: "phva", label: "Mi PHVA", icon: <Target size={14} /> },
        ]} />
        <div className="legend">{CATEGORIAS.map((c) => <span key={c.id}><i style={{ background: c.color }} />{c.label}</span>)}</div>
      </div>

      <div className="cal-wrap">
        <section className="cal glass">
          <div className="cal-head">
            <h3>{MESES[cursor.getMonth()]} {cursor.getFullYear()}</h3>
            <button className="btn soft sm" onClick={goToday}>Hoy</button>
            <button className="icon-btn" onClick={() => moveMonth(-1)} aria-label="Mes anterior"><ChevronLeft size={18} /></button>
            <button className="icon-btn" onClick={() => moveMonth(1)} aria-label="Mes siguiente"><ChevronRight size={18} /></button>
          </div>
          <div className="cal-grid">
            {DOW.map((d) => <div key={d} className="cal-dow">{d}</div>)}
            {weeks.map((day) => {
              const evs = acts.filter((a) => covers(a, day)).sort(sortEv);
              const out = parseYmd(day).getMonth() !== cursor.getMonth();
              return (
                <button key={day} className={`cal-day ${out ? "out" : ""} ${day === sel ? "sel" : ""} ${day === today() ? "today" : ""}`} onClick={() => pick(day)} onDoubleClick={() => newAct(day)}>
                  <span className="num">{parseYmd(day).getDate()}</span>
                  {evs.slice(0, 3).map((a) => (
                    <span key={a.Id} title={a.Titulo} className={`cal-ev ${a.Tipo !== "grupal" ? "personal" : ""}`} style={a.Tipo === "grupal" ? { background: `${cat(a.Categoria).color}26`, boxShadow: `inset 3px 0 0 ${cat(a.Categoria).color}` } : { borderColor: cat(a.Categoria).color }}>
                      {truthy(a.Hecha) ? "✓ " : ""}{a.Titulo}
                    </span>
                  ))}
                  {evs.length > 3 && <span className="cal-more">+{evs.length - 3} más</span>}
                  <span className="dots">{evs.slice(0, 4).map((a) => <i key={a.Id} style={{ background: cat(a.Categoria).color }} />)}</span>
                </button>
              );
            })}
          </div>
        </section>

        <aside className="agenda glass">
          <div className="row between" style={{ marginBottom: 12 }}>
            <div><div className="eyebrow muted tiny strong" style={{ textTransform: "uppercase", letterSpacing: ".1em" }}>{sel === today() ? "Hoy" : "Día seleccionado"}</div><h3 className="display" style={{ fontSize: 20 }}>{fmtLong(sel).replace(/^./, (c) => c.toUpperCase())}</h3></div>
            <button className="icon-btn solid" onClick={() => newAct(sel)} aria-label="Nueva actividad"><Plus size={17} /></button>
          </div>
          <div className="stack">
            {!selDay.length && <Empty icon={<CalendarDays />} title="Día libre" text="Doble clic en un día del calendario para crear una actividad." />}
            {selDay.map((a) => <EvItem key={a.Id} a={a} onOpen={() => openEv(a)} />)}
          </div>
          {upcoming.length > 0 && (
            <>
              <div className="section-title">Próximas 3 semanas</div>
              <div className="stack">{upcoming.map((a) => <EvItem key={a.Id} a={a} onOpen={() => { pick(a.Fecha); }} showDate />)}</div>
            </>
          )}
        </aside>
      </div>

      {edit && <ActivitySheet act={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function EvItem({ a, onOpen, showDate }) {
  const { data, me, save } = useApp();
  const c = cat(a.Categoria);
  const can = a.Owner_Id === me.User_Id || isAdmin(me) || list(a.Responsables).includes(me.User_Id);
  const toggle = () => (a._phva ? save("PHVA_Acciones", toggleVez(a._phva.accion, a._phva.idx), { okMsg: a.Hecha ? "Marcada pendiente" : "¡Hecha! Se marcó también en tu PHVA ✓" }) : save("Actividades", { ...a, Hecha: !truthy(a.Hecha) }));
  return (
    <div className={`ev-item ${truthy(a.Hecha) ? "done" : ""}`} role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => e.key === "Enter" && onOpen()}>
      <span className="bar-v" style={{ background: c.color }} />
      <div className="grow stack" style={{ gap: 4 }}>
        <h5>{a.Titulo}</h5>
        {a.Descripcion && <p className={`ev-desc ${showDate ? "short" : ""}`}>{a.Descripcion}</p>}
        <div className="row wrap muted small" style={{ gap: 8 }}>
          {(showDate || a.Fecha_Fin) && <span>{fmtDay(a.Fecha)}{a.Fecha_Fin && a.Fecha_Fin !== a.Fecha ? ` → ${fmtDay(a.Fecha_Fin)}` : ""}</span>}
          <span className="row" style={{ gap: 3 }}><Clock size={12} />{a.Hora_Inicio ? `${h12(a.Hora_Inicio)}${a.Hora_Fin ? `–${h12(a.Hora_Fin)}` : ""}` : "Todo el día"}</span>
          {a.Lugar && <span className="row" style={{ gap: 3 }}><MapPin size={12} />{a.Lugar}</span>}
        </div>
        <div className="row wrap" style={{ gap: 6 }}>
          {a._phva ? <span className="chip phva-chip"><Target size={11} /> PHVA{a._phva.plan ? ` · ${a._phva.plan.Titulo}` : ""}</span> : <span className="chip">{a.Tipo === "grupal" ? <><Users size={11} /> Grupal</> : truthy(a.Publica) ? <><Globe2 size={11} /> Pública</> : <><Lock size={11} /> Privada</>}</span>}
          {a.Owner_Id !== me.User_Id && <span className="muted tiny">por {userById(data, a.Owner_Id)?.Nombre?.split(" ")[0]}</span>}
          <span className="grow" />
          <AvatarStack users={list(a.Responsables).map((id) => userById(data, id))} size={20} max={3} />
        </div>
      </div>
      {can && !showDate && (
        <button className="icon-btn" title={truthy(a.Hecha) ? "Marcar pendiente" : "Marcar hecha"} onClick={(e) => { e.stopPropagation(); toggle(); }}>
          <CheckCircle2 size={19} color={truthy(a.Hecha) ? "var(--good)" : undefined} />
        </button>
      )}
    </div>
  );
}
EvItem.propTypes = { a: PropTypes.object, onOpen: PropTypes.func, showDate: PropTypes.bool };

function ActivitySheet({ act, onClose }) {
  const { data, me, save, remove } = useApp();
  const isNew = !act.Id;
  const can = isNew || act.Owner_Id === me.User_Id || isAdmin(me) || list(act.Responsables).includes(me.User_Id);
  const canDelete = !isNew && (act.Owner_Id === me.User_Id || isAdmin(me));
  const [d, setD] = useState({ ...act, Responsables: list(act.Responsables), Publica: truthy(act.Publica), Hecha: truthy(act.Hecha) });
  const [allDay, setAllDay] = useState(!act.Hora_Inicio);
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const submit = () => {
    if (!d.Titulo?.trim()) return toast("Escribe el nombre de la actividad.", "error");
    if (!d.Fecha) return toast("Elige la fecha.", "error");
    if (d.Fecha_Fin && d.Fecha_Fin < d.Fecha) return toast("La fecha final va después del inicio.", "error");
    save("Actividades", { ...d, Titulo: d.Titulo.trim(), Hora_Inicio: allDay ? "" : d.Hora_Inicio || "", Hora_Fin: allDay ? "" : d.Hora_Fin || "", Grupo_Id: d.Tipo === "grupal" ? d.Grupo_Id || "" : "" },
      { okMsg: isNew ? (d.Tipo === "grupal" ? "Actividad publicada en el cronograma ✦" : "Actividad personal creada") : "Guardado" });
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={isNew ? "Nueva actividad" : can ? "Editar actividad" : d.Titulo} subtitle={isNew ? "Grupal: la ve todo el equipo. Personal: solo tú (o todos si la marcas pública)." : `Creada por ${userById(data, act.Owner_Id)?.Nombre || "—"}`}
      footer={can ? <>{canDelete && <button className="btn danger left" onClick={() => { if (window.confirm("¿Borrar esta actividad?")) { remove("Actividades", act.Id, { okMsg: "Actividad borrada" }); onClose(); } }}><Trash2 size={15} /> Borrar</button>}<button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={submit}>{isNew ? "Crear" : "Guardar"}</button></> : <button className="btn primary" onClick={onClose}>Cerrar</button>}>
      <fieldset disabled={!can} style={{ border: 0, padding: 0, margin: 0 }}>
        <div className="form">
          <Field label="Tipo" full>
            <Seg value={d.Tipo} onChange={(v) => setD((x) => ({ ...x, Tipo: v, Categoria: v === "personal" ? "personal" : x.Categoria === "personal" ? "institucional" : x.Categoria }))} options={[{ id: "grupal", label: "Grupal (cronograma del equipo)", icon: <Users size={14} /> }, { id: "personal", label: "Personal", icon: <Lock size={14} /> }]} />
          </Field>
          <Field label="Actividad" full><input value={d.Titulo || ""} onChange={(e) => set("Titulo", e.target.value)} placeholder="Ej. Consejo directivo" autoFocus={isNew} /></Field>
          {d.Tipo === "personal" ? (
            <label className="check field full"><input type="checkbox" checked={d.Publica} onChange={(e) => set("Publica", e.target.checked)} /><Globe2 size={16} /> Hacerla pública (el equipo la verá en el cronograma)</label>
          ) : (
            <Field label="¿Para quién?" full>
              <select value={d.Grupo_Id || ""} onChange={(e) => set("Grupo_Id", e.target.value)}>
                <option value="">Todo el colegio (todo el equipo)</option>
                {data.grupos.map((g) => <option key={g.Id} value={g.Id}>{g.Emoji} {g.Nombre}</option>)}
              </select>
            </Field>
          )}
          <Field label="Fecha"><input type="date" value={d.Fecha || ""} onChange={(e) => set("Fecha", e.target.value)} /></Field>
          <Field label="Hasta (opcional)"><input type="date" value={d.Fecha_Fin || ""} min={d.Fecha} onChange={(e) => set("Fecha_Fin", e.target.value)} /></Field>
          <label className="check field full"><input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} /> Todo el día</label>
          {!allDay && <>
            <Field label="Hora inicio"><input type="time" value={d.Hora_Inicio || ""} onChange={(e) => set("Hora_Inicio", e.target.value)} /></Field>
            <Field label="Hora fin"><input type="time" value={d.Hora_Fin || ""} onChange={(e) => set("Hora_Fin", e.target.value)} /></Field>
          </>}
          <Field label="Categoría">
            <select value={d.Categoria || "institucional"} onChange={(e) => set("Categoria", e.target.value)}>{CAT_FORM.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
          </Field>
          <Field label="Lugar"><input value={d.Lugar || ""} onChange={(e) => set("Lugar", e.target.value)} placeholder="Sala de juntas, auditorio…" /></Field>
          <Field label="Descripción" full><AutoText value={d.Descripcion || ""} onChange={(v) => set("Descripcion", v)} minRows={3} placeholder="Detalles, pasos, enlaces…" /></Field>
          <Field label="Responsables" full hint="Les llega una notificación"><PeoplePicker users={data.users} value={d.Responsables} onChange={(v) => set("Responsables", v)} /></Field>
          {!isNew && <label className="check field full"><input type="checkbox" checked={d.Hecha} onChange={(e) => set("Hecha", e.target.checked)} /><CheckCircle2 size={16} /> Actividad realizada</label>}
        </div>
      </fieldset>
    </Sheet>
  );
}
ActivitySheet.propTypes = { act: PropTypes.object, onClose: PropTypes.func };
