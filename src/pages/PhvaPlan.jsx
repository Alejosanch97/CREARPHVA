import { Fragment, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Pencil, Plus, Trash2, Target, Star, CalendarClock, Link2, ClipboardCheck, Sparkles, Download, Search, Columns3, ListTree, Wand2, X, Repeat2, Minus, CalendarPlus, Eye, Layers } from "lucide-react";
import PageHead from "../components/PageHead";
import PhvaWheel from "../components/PhvaWheel";
import AutoText from "../components/AutoText";
import RichEditor from "../components/RichEditor";
import { Rich, plain } from "../lib/rich";
import { useApp, userById, isAdmin } from "../lib/store";
import { Avatar, Bar, Empty, Field, PeoplePicker, Semaforo, Seg, Sheet, Sparkline, Stars, toast } from "../components/ui";
import { planStats, FASES, FASE_FIELD, FRECUENCIAS, periodsFor, periodLabel, cumplimiento, fmtNum, pctTxt, SEMAFORO, semaforo, PUBLICOS, publico, publicosDe, guessPublico, matchPublico, fechasDe, conFechas, toggleVez, toggleTodo, MAX_VECES } from "../lib/phva";
import { GESTIONES, gestion } from "../config";
import { fmtDay, timeAgo, today, uid, norm, MESES, parseYmd } from "../lib/util";

const SUGERENCIAS = {
  directiva: [
    { Indicador: "Cumplimiento del cronograma institucional", Unidad: "%", Valor_Meta: 95, Sentido: "subir", Frecuencia: "periodo", Formula: "Actividades realizadas / programadas × 100" },
    { Indicador: "Clasificación Saber 11 (índice total)", Unidad: "#", Valor_Meta: 0.8, Sentido: "subir", Frecuencia: "anual", Formula: "Índice total del plantel" },
    { Indicador: "Retención de estudiantes", Unidad: "%", Valor_Meta: 95, Sentido: "subir", Frecuencia: "anual", Formula: "Matriculados que continúan / matriculados × 100" },
  ],
  academica: [
    { Indicador: "Estudiantes que aprueban el periodo", Unidad: "%", Valor_Meta: 92, Sentido: "subir", Frecuencia: "periodo", Formula: "Aprobados / evaluados × 100" },
    { Indicador: "Planeaciones entregadas a tiempo", Unidad: "%", Valor_Meta: 100, Sentido: "subir", Frecuencia: "mensual", Formula: "Entregadas a tiempo / esperadas × 100" },
    { Indicador: "Estudiantes en nivel B1+ de inglés", Unidad: "%", Valor_Meta: 70, Sentido: "subir", Frecuencia: "semestral", Formula: "Estudiantes B1+ / evaluados × 100" },
  ],
  administrativa: [
    { Indicador: "Cartera vencida", Unidad: "%", Valor_Meta: 5, Sentido: "bajar", Frecuencia: "mensual", Formula: "Cartera vencida / facturación × 100" },
    { Indicador: "Ejecución presupuestal", Unidad: "%", Valor_Meta: 95, Sentido: "subir", Frecuencia: "trimestral", Formula: "Ejecutado / presupuestado × 100" },
    { Indicador: "Solicitudes de mantenimiento resueltas en ≤ 48 h", Unidad: "%", Valor_Meta: 90, Sentido: "subir", Frecuencia: "mensual", Formula: "Resueltas ≤ 48 h / recibidas × 100" },
  ],
  comunidad: [
    { Indicador: "Satisfacción de padres de familia", Unidad: "%", Valor_Meta: 90, Sentido: "subir", Frecuencia: "anual", Formula: "Respuestas satisfechas / total × 100" },
    { Indicador: "Asistencia a escuela de padres", Unidad: "%", Valor_Meta: 80, Sentido: "subir", Frecuencia: "periodo", Formula: "Asistentes / convocados × 100" },
    { Indicador: "Quejas y reclamos atendidos a tiempo", Unidad: "%", Valor_Meta: 100, Sentido: "subir", Frecuencia: "mensual", Formula: "Atendidos a tiempo / recibidos × 100" },
  ],
};

export default function PhvaPlan() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data, me, save, saveMany } = useApp();
  const plan = data.planes.find((p) => p.Id === id);
  const s = useMemo(() => (plan ? planStats(plan, data) : null), [plan, data]);
  const [edit, setEdit] = useState(false);
  const [meta, setMeta] = useState(null);
  const [accion, setAccion] = useState(null);
  const [evalOpen, setEvalOpen] = useState(false);
  const [phaseText, setPhaseText] = useState(null);
  const [pub, setPub] = useState("all");      // filtro de público
  const [q, setQ] = useState("");              // búsqueda
  const [est, setEst] = useState("all");       // estado
  const [view, setView] = useState("fases");   // fases | lista
  const [groupBy, setGroupBy] = useState("publico");

  if (!plan) return <div className="page"><PageHead title="PHVA" /><div className="card"><Empty icon={<Target />} title="Plan no encontrado" text="Puede que lo hayan borrado o no tengas acceso." action={<button className="btn primary" onClick={() => nav("/app/phva")}>Volver</button>} /></div></div>;

  // un supervisor (Rectoría) ve todos los PHVA pero solo edita los suyos
  const canEdit = (isAdmin(me) && !me.Supervisor) || plan.Owner_Id === me.User_Id;
  const soloLectura = !canEdit && !!me.Supervisor;
  const g = gestion(plan.Gestion);
  // nuevo indicador para una meta grande (hereda unidad, frecuencia y público)
  const nuevoIndicador = (padre) => ({ Plan_Id: plan.Id, Padre_Id: padre.Id, Unidad: padre.Unidad || "%", Sentido: padre.Sentido || "subir", Frecuencia: padre.Frecuencia || "periodo", Peso: 1, Responsable_Id: padre.Responsable_Id || me.User_Id, Orden: padre.Orden, Publico: padre.Publico });
  const owner = userById(data, plan.Owner_Id);
  const grupo = data.grupos.find((x) => x.Id === plan.Grupo_Id);
  const myEval = s.evals.find((e) => e.Evaluador_Id === me.User_Id);

  const toggleAccion = (a) => save("PHVA_Acciones", toggleTodo(a));
  const toggleOcc = (a, i) => save("PHVA_Acciones", toggleVez(a, i));
  const nq = norm(q);
  const accF = s.acciones.filter((a) => matchPublico(a, pub)
    && (est === "all" || (est === "vencida" ? a.Estado !== "hecha" && a.Fecha_Limite && a.Fecha_Limite < today() : (a.Estado || "pendiente") === est))
    && (!nq || norm(`${a.Descripcion} ${a.Linea || ""}`).includes(nq)));
  const canAccion = (a) => canEdit || a.Responsable_Id === me.User_Id;

  const exportCsv = () => {
    const rows = [["Meta", "Indicador", "Fórmula", "Unidad", "Línea base", "Meta", "Sentido", "Frecuencia", "Último valor", "Cumplimiento %"]];
    const metaTxt = Object.fromEntries(s.metas.map((m) => [m.meta.Id, m.meta.Meta]));
    s.metas.forEach((m) => rows.push([plain(m.meta.Meta || metaTxt[m.meta.Padre_Id] || ""), plain(m.meta.Indicador), m.meta.Formula, m.meta.Unidad, m.meta.Linea_Base, m.meta.Valor_Meta, m.meta.Sentido, m.meta.Frecuencia, m.valor ?? "", m.pct == null ? "" : m.pct.toFixed(1)]));
    rows.push([]); rows.push(["Fase", "Acción", "Responsable", "Fecha límite", "Estado", "Veces", "Fechas"]);
    s.acciones.forEach((a) => rows.push([a.Fase, a.Descripcion, userById(data, a.Responsable_Id)?.Nombre || "", a.Fecha_Limite, a.Estado, fechasDe(a).length, fechasDe(a).map((x) => `${x.f}${x.ok ? " ✓" : ""}`).join(" | ")]));
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(";")).join("\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `PHVA - ${plan.Titulo}.csv`; a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="page">
      <PageHead eyebrow={<button className="row" style={{ gap: 4 }} onClick={() => nav("/app/phva")}><ArrowLeft size={13} /> PHVA</button>} title={plan.Titulo}
        actions={<>
          <button className="icon-btn solid" onClick={exportCsv} title="Exportar a Excel (CSV)"><Download size={16} /></button>
          {canEdit && <button className="icon-btn solid" onClick={() => setEdit(true)} aria-label="Editar plan"><Pencil size={16} /></button>}
          <button className="btn primary" onClick={() => setEvalOpen(true)}><Star size={15} /> <span>{plan.Owner_Id === me.User_Id ? "Autoevaluar" : "Evaluar"}</span></button>
        </>} />

      <section className="phva-top glass">
        <PhvaWheel fases={s.fases} indice={s.indice} size={210} />
        <div className="stack" style={{ gap: 14 }}>
          <div className="row wrap">
            <span className="chip dot" style={{ color: g.color }}>{g.label}</span>
            {plan.Proceso && <span className="chip">{plan.Proceso}</span>}
            <span className="chip">{plan.Anio}</span>
            {grupo && <span className="chip">{grupo.Emoji} {grupo.Nombre}</span>}
            <Semaforo pct={s.indice} />
            {soloLectura && <span className="chip ro-chip" title="Puedes ver este PHVA, pero no editarlo"><Eye size={12} /> Solo lectura</span>}
          </div>
          <p style={{ fontSize: 16 }}>{plan.Objetivo || <span className="muted">Sin objetivo definido.</span>}</p>
          <div className="row"><Avatar user={owner} size={28} /><span className="small"><b>{owner?.Nombre}</b> <span className="muted">· {owner?.Cargo}</span></span></div>
          <div className="grid g4">
            <div className="stack" style={{ gap: 6 }}><span className="muted small strong">Metas ({s.measured}/{s.metasCount})</span><span className="display mono" style={{ fontSize: 24, fontWeight: 700 }}>{pctTxt(s.metasPct)}</span><Bar pct={s.metasPct} color="var(--indigo)" h={5} /></div>
            <div className="stack" style={{ gap: 6 }}><span className="muted small strong">Acciones ({s.accDone}/{s.acciones.length})</span><span className="display mono" style={{ fontSize: 24, fontWeight: 700 }}>{pctTxt(s.accionesPct)}</span><Bar pct={s.accionesPct} color="var(--terra)" h={5} /></div>
            <div className="stack" style={{ gap: 6 }}><span className="muted small strong">Evaluación ({s.evalCount})</span><span className="display mono" style={{ fontSize: 24, fontWeight: 700 }}>{s.evalExt == null ? "—" : s.evalExt.toFixed(1)}</span><Stars value={s.evalExt || 0} size={14} /></div>
            <div className="stack" style={{ gap: 6 }}><span className="muted small strong">Autoevaluación</span><span className="display mono" style={{ fontSize: 24, fontWeight: 700 }}>{s.evalAuto == null ? "—" : s.evalAuto.toFixed(1)}</span><Stars value={s.evalAuto || 0} size={14} /></div>
          </div>
        </div>
      </section>

      {/* ---------- ciclo ---------- */}
      <div className="row between wrap"><h2 className="display" style={{ fontSize: 22 }}>Ciclo PHVA</h2>{s.vencidas > 0 && <span className="chip" style={{ color: "var(--bad)" }}><CalendarClock size={12} /> {s.vencidas} acciones vencidas</span>}</div>

      <FilterBar acciones={s.acciones} metas={s.metas.map((m) => m.meta)} pub={pub} setPub={setPub} q={q} setQ={setQ} est={est} setEst={setEst} view={view} setView={setView}
        canEdit={canEdit} onAuto={() => autoClasificar(s.acciones, saveMany)} shown={accF.length} />

      {view === "lista" ? <AccionesLista acciones={accF} groupBy={groupBy} setGroupBy={setGroupBy} canAccion={canAccion} onToggle={toggleAccion} onOpen={setAccion} /> : (
      <div className="fase-board">
        {FASES.map((f) => {
          const acc = accF.filter((a) => a.Fase === f.id).sort((a, b) => (a.Estado === "hecha") - (b.Estado === "hecha") || String(a.Fecha_Limite || "9").localeCompare(String(b.Fecha_Limite || "9")));
          const txt = plan[FASE_FIELD[f.id]];
          return (
            <section key={f.id} className="fase glass">
              <div className="fase-head">
                <span className="fase-letter" style={{ background: f.color }}>{f.id}</span>
                <div className="grow"><strong>{f.label}</strong><small>{f.verb}</small></div>
                <span className="mono small strong">{pctTxt(s.fases[f.id].pct)}</span>
              </div>
              <Bar pct={s.fases[f.id].pct} color={f.color} h={5} />
              <div className={`fase-text ${txt ? "" : "empty-t"}`} role={canEdit ? "button" : undefined} onClick={() => canEdit && setPhaseText({ fase: f, value: txt || "" })}>
                {txt || (canEdit ? `Escribe aquí el «${f.label}»…` : "Sin descripción.")}
              </div>
              <div className="stack" style={{ gap: 6 }}>
                {acc.map((a) => {
                  const late = a.Estado !== "hecha" && a.Fecha_Limite && a.Fecha_Limite < today();
                  return (
                    <div key={a.Id} className={`accion ${a.Estado === "hecha" ? "done" : ""}`}>
                      <input type="checkbox" checked={a.Estado === "hecha"} disabled={!canAccion(a)} onChange={() => toggleAccion(a)} aria-label="Hecha" />
                      <button className="grow stack" style={{ gap: 3, textAlign: "left" }} onClick={() => canAccion(a) && setAccion(a)}>
                        <span className="d">{a.Descripcion}</span>
                        <PubTags row={a} />
                        <span className="row muted tiny" style={{ gap: 6 }}>
                          {a.Responsable_Id && <><Avatar user={userById(data, a.Responsable_Id)} size={16} />{userById(data, a.Responsable_Id)?.Nombre?.split(" ")[0]}</>}
                          {a.Fecha_Limite && <span className={late ? "due late" : ""}>{fmtDay(a.Fecha_Limite)}</span>}
                          {a.Evidencia && <Link2 size={11} />}
                        </span>
                      </button>
                      <OccDots a={a} disabled={!canAccion(a)} onToggle={(i) => toggleOcc(a, i)} />
                    </div>
                  );
                })}
                {!acc.length && (pub !== "all" || q || est !== "all") && <p className="muted tiny" style={{ padding: "4px 6px" }}>Nada con este filtro.</p>}
                {canEdit && <button className="add-inline" onClick={() => setAccion({ Plan_Id: plan.Id, Fase: f.id, Estado: "pendiente", Responsable_Id: me.User_Id, Publico: PUBLICOS.some((x) => x.id === pub) ? [pub] : [] })}><Plus size={14} /> Acción</button>}
              </div>
            </section>
          );
        })}
      </div>
      )}

      {/* ---------- metas ---------- */}
      <section className="card">
        <div className="card-head">
          <h3>Metas e indicadores</h3>
          {canEdit && <button className="btn soft sm" onClick={() => setMeta({ Plan_Id: plan.Id, Unidad: "%", Sentido: "subir", Frecuencia: "periodo", Peso: 1, Responsable_Id: me.User_Id, Orden: s.metasCount + 1 })}><Plus size={14} /> Meta</button>}
        </div>
        {pub !== "all" && s.metas.length > 0 && !s.metas.some((m) => matchPublico(m.meta, pub)) && <p className="muted small">Ninguna meta clasificada para «{pub === "sin" ? "Sin público" : publico(pub)?.label}».</p>}
        {!s.metas.length ? <Empty icon={<Target />} title="Sin metas todavía" text="Cada meta tiene un indicador numérico, una línea base y un valor objetivo. Registra el valor de cada periodo y el cumplimiento se calcula solo." /> : (
          <div style={{ overflowX: "auto" }}>
            <table className="metas-table" style={{ minWidth: 820 }}>
              <thead><tr><th>Meta / indicador</th><th>Línea base</th><th>Meta</th><th>Último</th><th style={{ width: 170 }}>Cumplimiento</th><th>Tendencia</th><th>Resp.</th></tr></thead>
              <tbody>
                {s.grupos.filter((g) => matchPublico(g.meta, pub) || g.inds.some((m) => matchPublico(m.meta, pub))).map((g, _i, arr) => {
                  // si el plan usa metas con varios indicadores, todas se ven como "Meta" (aunque tengan 1 solo indicador)
                  const multi = g.inds.length > 1 || arr.some((x) => x.inds.length > 1);
                  const addInd = (e) => { e.stopPropagation(); setMeta(nuevoIndicador(g.meta)); };
                  const fila = (m, sub) => {
                    const col = SEMAFORO[semaforo(m.capped)].color;
                    const per = periodsFor(m.meta.Frecuencia, plan.Anio);
                    const pts = m.serie.map((x) => ({ v: Number(x.Valor), label: periodLabel(x.Periodo), txt: fmtNum(x.Valor, m.meta.Unidad) }));
                    return (
                      <tr key={m.meta.Id} className={`item ${sub ? "ind-row" : ""}`} style={{ cursor: "pointer" }} onClick={() => setMeta(m.meta)}>
                        <td className="meta-name">
                          <span className="clamp2 strong"><Rich text={m.meta.Indicador || m.meta.Meta} /></span>
                          {!multi && <PubTags row={{ Publico: m.meta.Publico }} small />}
                          <small className="clamp2">{!multi && m.meta.Meta && m.meta.Indicador ? <Rich text={m.meta.Meta} /> : m.meta.Formula} · {FRECUENCIAS.find((f) => f.id === m.meta.Frecuencia)?.short} · {m.serie.length}/{per.length} periodos</small>
                          {!multi && canEdit && <button className="ind-add" onClick={addInd}><Plus size={12} /> Indicador</button>}
                        </td>
                        <td className="mono muted">{fmtNum(m.meta.Linea_Base, m.meta.Unidad)}</td>
                        <td className="mono strong">{m.meta.Sentido === "bajar" ? "≤ " : "≥ "}{fmtNum(m.meta.Valor_Meta, m.meta.Unidad)}</td>
                        <td className="mono strong">{fmtNum(m.valor, m.meta.Unidad)}{m.last && <div className="muted tiny">{periodLabel(m.last.Periodo)}</div>}</td>
                        <td><div className="stack" style={{ gap: 5 }}><div className="row between"><Semaforo pct={m.capped} /><span className="mono small strong">{pctTxt(m.pct)}</span></div><Bar pct={m.capped} color={col} h={6} /></div></td>
                        <td><Sparkline points={pts} color={gestion(plan.Gestion).color} target={Number(m.meta.Valor_Meta)} /></td>
                        <td>{m.meta.Responsable_Id ? <Avatar user={userById(data, m.meta.Responsable_Id)} size={26} /> : <span className="muted">—</span>}</td>
                      </tr>
                    );
                  };
                  if (!multi) return fila(g.inds[0], false);
                  const colG = SEMAFORO[semaforo(g.capped)].color;
                  return (
                    <Fragment key={g.meta.Id}>
                      <tr className="meta-group" onClick={() => setMeta(g.meta)} style={{ cursor: "pointer" }}>
                        <td colSpan={4}>
                          <div className="mg-head">
                            <span className="mg-tag"><Layers size={12} /> Meta · {g.inds.length} {g.inds.length === 1 ? "indicador" : "indicadores"}</span>
                            {canEdit && <button className="ind-add" onClick={addInd}><Plus size={12} /> Indicador</button>}
                          </div>
                          <span className="mg-text"><Rich text={g.meta.Meta || g.meta.Indicador} /></span>
                          <PubTags row={{ Publico: g.meta.Publico }} small />
                        </td>
                        <td><div className="stack" style={{ gap: 5 }}><div className="row between"><Semaforo pct={g.capped} /><span className="mono small strong">{pctTxt(g.capped)}</span></div><Bar pct={g.capped} color={colG} h={8} /><span className="muted tiny">{g.measured}/{g.inds.length} medidos · promedio</span></div></td>
                        <td colSpan={2} />
                      </tr>
                      {g.inds.map((m) => fila(m, true))}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ---------- evaluaciones ---------- */}
      <section className="card">
        <div className="card-head"><h3>Evaluaciones</h3><button className="btn soft sm" onClick={() => setEvalOpen(true)}><ClipboardCheck size={14} /> {myEval ? "Editar mi evaluación" : plan.Owner_Id === me.User_Id ? "Autoevaluarme" : "Evaluar este plan"}</button></div>
        {!s.evals.length ? <Empty icon={<Star />} title="Sin evaluaciones" text="El dueño se autoevalúa; líderes y compañeros del grupo pueden evaluar con estrellas, fortalezas y oportunidades de mejora." /> : (
          <div className="grid g2">
            {[...s.evals].sort((a, b) => new Date(b.Creado) - new Date(a.Creado)).map((e) => (
              <div key={e.Id} className="eval">
                <Avatar user={userById(data, e.Evaluador_Id)} size={36} />
                <div className="grow stack" style={{ gap: 4 }}>
                  <div className="row between wrap"><span className="strong">{userById(data, e.Evaluador_Id)?.Nombre}</span><span className="chip">{e.Tipo === "auto" ? "Autoevaluación" : e.Tipo === "lider" ? "Líder" : "Par"}{e.Periodo ? ` · ${e.Periodo}` : ""}</span></div>
                  <Stars value={Number(e.Puntaje)} size={15} />
                  {e.Fortalezas && <p className="small"><b style={{ color: "var(--good)" }}>Fortalezas:</b> {e.Fortalezas}</p>}
                  {e.Mejoras && <p className="small"><b style={{ color: "var(--terra)" }}>Mejorar:</b> {e.Mejoras}</p>}
                  <span className="muted tiny">{timeAgo(e.Actualizado || e.Creado)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {edit && <PlanSheet plan={plan} onClose={() => setEdit(false)} onDeleted={() => nav("/app/phva")} />}
      {meta && <MetaSheet key={meta.Id || `new-${meta.Padre_Id || ""}`} meta={meta} plan={plan} canEdit={canEdit || meta.Responsable_Id === me.User_Id} canStructure={canEdit} onClose={() => setMeta(null)} onAddInd={(padre) => setMeta(nuevoIndicador(padre))} />}
      {accion && <AccionSheet accion={accion} canEdit={canEdit} onClose={() => setAccion(null)} />}
      {evalOpen && <EvalSheet plan={plan} current={myEval} onClose={() => setEvalOpen(false)} />}
      {phaseText && (
        <Sheet open onClose={() => setPhaseText(null)} title={`${phaseText.fase.id} · ${phaseText.fase.label}`} subtitle={phaseText.fase.verb}
          footer={<><button className="btn ghost" onClick={() => setPhaseText(null)}>Cancelar</button><button className="btn primary" onClick={() => { save("PHVA_Planes", { ...plan, [FASE_FIELD[phaseText.fase.id]]: phaseText.value }); setPhaseText(null); }}>Guardar</button></>}>
          <textarea className="input" style={{ minHeight: 220 }} autoFocus value={phaseText.value} onChange={(e) => setPhaseText((x) => ({ ...x, value: e.target.value }))}
            placeholder={{ P: "Diagnóstico, causas, recursos, cronograma…", H: "Cómo se ejecuta, quién, con qué evidencias…", V: "Cómo y cuándo se mide, fuentes de datos, comparación con la meta…", A: "Ajustes, lecciones aprendidas, qué se estandariza…" }[phaseText.fase.id]} />
        </Sheet>
      )}
    </div>
  );
}

/* =================== públicos: etiquetas, selector, filtros y lista =================== */
export function PubTags({ row, small = false }) {
  const ids = publicosDe(row);
  if (!ids.length && !row.Linea) return null;
  return (
    <span className="pub-tags">
      {row.Linea && <span className="linea-tag">{row.Linea}</span>}
      {ids.map((id) => { const p = publico(id); return p ? <span key={id} className={`pub-tag ${small ? "sm" : ""}`} style={{ color: p.color, background: p.bg }}><i style={{ background: p.color }} />{p.short}</span> : null; })}
    </span>
  );
}
PubTags.propTypes = { row: PropTypes.object, small: PropTypes.bool };

export function PubPicker({ value = [], onChange, suggest }) {
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  const sug = (suggest || []).filter((x) => !value.includes(x));
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row wrap" style={{ gap: 6 }}>
        {PUBLICOS.map((p) => (
          <button type="button" key={p.id} className={`pub-pick ${value.includes(p.id) ? "on" : ""}`} style={{ "--c": p.color, "--bg": p.bg }} onClick={() => toggle(p.id)}>
            <i />{p.label}
          </button>
        ))}
      </div>
      {sug.length > 0 && (
        <button type="button" className="btn ghost sm" style={{ alignSelf: "flex-start" }} onClick={() => onChange([...value, ...sug])}>
          <Wand2 size={14} /> Sugerido por el texto: {sug.map((x) => publico(x)?.short).join(", ")}
        </button>
      )}
    </div>
  );
}
PubPicker.propTypes = { value: PropTypes.array, onChange: PropTypes.func, suggest: PropTypes.array };

function FilterBar({ acciones, metas, pub, setPub, q, setQ, est, setEst, view, setView, canEdit, onAuto, shown }) {
  const count = (f) => acciones.filter((a) => matchPublico(a, f)).length + metas.filter((m) => matchPublico(m, f)).length;
  const sin = acciones.filter((a) => !publicosDe(a).length).length;
  const scoped = acciones.filter((a) => matchPublico(a, pub));
  const done = scoped.filter((a) => a.Estado === "hecha").length;
  const opts = [{ id: "all", label: "Todos", n: acciones.length + metas.length }, ...PUBLICOS.map((p) => ({ id: p.id, label: p.short, n: count(p.id), color: p.color })), { id: "sin", label: "Sin público", n: count("sin") }];
  return (
    <div className="phva-filter glass">
      <div className="pub-filter" role="tablist" aria-label="Filtrar por público">
        {opts.map((o) => (
          <button key={o.id} role="tab" aria-selected={pub === o.id} className={pub === o.id ? "on" : ""} onClick={() => setPub(o.id)} style={o.color ? { "--c": o.color } : undefined}>
            {o.color && <i />}{o.label}<b>{o.n}</b>
          </button>
        ))}
      </div>
      <div className="row wrap" style={{ gap: 10 }}>
        <label className="search-mini grow" style={{ minWidth: 200 }}><Search size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar acción o programa…" />{q && <button onClick={() => setQ("")} aria-label="Limpiar"><X size={13} /></button>}</label>
        <select className="input" style={{ width: "auto", minHeight: 38, padding: "6px 10px" }} value={est} onChange={(e) => setEst(e.target.value)}>
          <option value="all">Todos los estados</option><option value="pendiente">Pendientes</option><option value="en_curso">En curso</option><option value="hecha">Hechas</option><option value="vencida">Vencidas</option>
        </select>
        <Seg small value={view} onChange={setView} options={[{ id: "fases", label: "Por fase", icon: <Columns3 size={14} /> }, { id: "lista", label: "Lista", icon: <ListTree size={14} /> }]} />
        {canEdit && sin > 0 && <button className="btn soft sm" onClick={onAuto} title="Asigna público según las palabras de cada acción"><Wand2 size={14} /> Clasificar {sin} sin público</button>}
      </div>
      <div className="muted small">
        {pub === "all" && !q && est === "all" ? `${acciones.length} acciones · ${metas.length} metas` : `Mostrando ${shown} acciones`}
        {scoped.length > 0 && <> · <b>{Math.round((done / scoped.length) * 100)}%</b> hechas{pub !== "all" && pub !== "sin" ? ` para ${publico(pub)?.label.toLowerCase()}` : ""}</>}
      </div>
    </div>
  );
}
FilterBar.propTypes = { acciones: PropTypes.array, metas: PropTypes.array, pub: PropTypes.string, setPub: PropTypes.func, q: PropTypes.string, setQ: PropTypes.func, est: PropTypes.string, setEst: PropTypes.func, view: PropTypes.string, setView: PropTypes.func, canEdit: PropTypes.bool, onAuto: PropTypes.func, shown: PropTypes.number };

function autoClasificar(acciones, saveMany) {
  const rows = acciones.filter((a) => !publicosDe(a).length).map((a) => ({ Id: a.Id, Publico: guessPublico(`${a.Descripcion} ${a.Linea || ""}`) })).filter((r) => r.Publico.length);
  const pend = acciones.filter((a) => !publicosDe(a).length).length;
  if (!rows.length) return toast("No encontré palabras clave para clasificarlas. Ábrelas y elige el público.", "info");
  if (!window.confirm(`Voy a asignar público a ${rows.length} de ${pend} acciones según su texto (padres → Familias, docentes/laboral → Colaboradores, estudiantes/SEL → Estudiantes…).\n\nDespués puedes corregir cualquiera abriéndola. ¿Continuar?`)) return;
  saveMany("PHVA_Acciones", rows, { okMsg: `${rows.length} acciones clasificadas ✦ revisa las que queden «Sin público»` });
}

const ESTADO_LBL = { pendiente: "Pendiente", en_curso: "En curso", hecha: "Hecha" };
function AccionesLista({ acciones, groupBy, setGroupBy, canAccion, onToggle, onOpen }) {
  const { data } = useApp();
  const groups = useMemo(() => {
    const m = new Map();
    const add = (k, label, color, a) => { if (!m.has(k)) m.set(k, { k, label, color, items: [] }); m.get(k).items.push(a); };
    const sorted = [...acciones].sort((a, b) => String(a.Fecha_Limite || "9999").localeCompare(String(b.Fecha_Limite || "9999")));
    sorted.forEach((a) => {
      if (groupBy === "fase") { const f = FASES.find((x) => x.id === a.Fase) || FASES[0]; add(f.id, `${f.id} · ${f.label}`, f.color, a); }
      else if (groupBy === "mes") { const k = a.Fecha_Limite ? a.Fecha_Limite.slice(0, 7) : "zz"; add(k, a.Fecha_Limite ? `${MESES[parseYmd(a.Fecha_Limite).getMonth()]} ${a.Fecha_Limite.slice(0, 4)}` : "Sin fecha", "var(--indigo)", a); }
      else if (groupBy === "linea") add(a.Linea || "~", a.Linea || "Sin programa / línea", "var(--terra)", a);
      else { const ids = publicosDe(a); if (!ids.length) add("~", "Sin público", "var(--faint)", a); ids.forEach((id) => { const p = publico(id); if (p) add(id, p.label, p.color, a); }); }
    });
    const order = groupBy === "publico" ? [...PUBLICOS.map((p) => p.id), "~"] : null;
    return [...m.values()].sort((x, y) => (order ? order.indexOf(x.k) - order.indexOf(y.k) : String(x.k).localeCompare(String(y.k))));
  }, [acciones, groupBy]);

  return (
    <section className="card">
      <div className="card-head">
        <h3>Acciones</h3>
        <div className="row" style={{ gap: 8 }}><span className="muted small">Agrupar por</span>
          <Seg small value={groupBy} onChange={setGroupBy} options={[{ id: "publico", label: "Público" }, { id: "fase", label: "Fase" }, { id: "mes", label: "Mes" }, { id: "linea", label: "Programa" }]} />
        </div>
      </div>
      {!acciones.length ? <Empty icon={<ListTree />} title="Nada con este filtro" text="Cambia el público, el estado o la búsqueda." /> : (
        <div className="mtable-wrap">
          <table className="mtable acc-table">
            <thead><tr><th style={{ width: 34 }} /><th>Acción</th><th>Fase</th><th>Público</th><th>Responsable</th><th>Fecha</th><th>Estado</th></tr></thead>
            <tbody>
              {groups.map((g) => [
                <tr key={`g${g.k}`} className="grp"><td colSpan={7}><span className="grp-mark" style={{ background: g.color }} />{g.label} <span className="muted small">· {g.items.length} · {g.items.filter((a) => a.Estado === "hecha").length} hechas</span></td></tr>,
                ...g.items.map((a) => {
                  const f = FASES.find((x) => x.id === a.Fase) || FASES[0];
                  const late = a.Estado !== "hecha" && a.Fecha_Limite && a.Fecha_Limite < today();
                  return (
                    <tr key={`${g.k}-${a.Id}`} className={`item ${a.Estado === "hecha" ? "done-row" : ""}`} onClick={() => canAccion(a) && onOpen(a)}>
                      <td onClick={(e) => e.stopPropagation()}><input type="checkbox" className="acc-check" checked={a.Estado === "hecha"} disabled={!canAccion(a)} onChange={() => onToggle(a)} aria-label="Hecha" /></td>
                      <td><div className="acc-desc">{a.Descripcion}</div>{a.Linea && <span className="linea-tag">{a.Linea}</span>}</td>
                      <td><span className="fase-letter" style={{ width: 26, height: 26, fontSize: 13, borderRadius: 8, background: f.color }}>{f.id}</span></td>
                      <td><PubTags row={{ Publico: a.Publico }} small /></td>
                      <td className="small">{a.Responsable_Id ? userById(data, a.Responsable_Id)?.Nombre?.split(" ")[0] : "—"}</td>
                      <td className={`small ${late ? "due late" : "muted"}`} style={{ whiteSpace: "nowrap" }}>{a.Fecha_Limite ? fmtDay(a.Fecha_Limite) : "—"}{fechasDe(a).length > 1 && <span className="occ-count">{fechasDe(a).filter((x) => x.ok).length}/{fechasDe(a).length}</span>}</td>
                      <td><span className={`chip est-${a.Estado || "pendiente"}`}>{ESTADO_LBL[a.Estado] || "Pendiente"}</span></td>
                    </tr>
                  );
                }),
              ])}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
AccionesLista.propTypes = { acciones: PropTypes.array, groupBy: PropTypes.string, setGroupBy: PropTypes.func, canAccion: PropTypes.func, onToggle: PropTypes.func, onOpen: PropTypes.func };

/* =================== hojas =================== */
export function PlanSheet({ plan, onClose, onCreated, onDeleted }) {
  const { data, me, save, remove } = useApp();
  const isNew = !plan.Id;
  const [d, setD] = useState({ Anio: Number(data.config?.Anio_Actual) || new Date().getFullYear() + 1, Gestion: me.Gestion || "directiva", Estado: "activo", ...plan });
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const submit = () => {
    if (!d.Titulo?.trim()) return toast("Ponle nombre al plan.", "error");
    const id = save("PHVA_Planes", { ...d, Titulo: d.Titulo.trim() }, { okMsg: isNew ? "Plan creado ✦ Ahora agrega metas y acciones" : "Plan guardado" });
    onClose();
    if (isNew) onCreated?.(id);
  };
  return (
    <Sheet open onClose={onClose} title={isNew ? "Nuevo plan PHVA" : "Editar plan"} subtitle="Un plan por proceso a tu cargo."
      footer={<>{!isNew && <button className="btn danger left" onClick={() => { if (window.confirm("¿Borrar el plan con TODAS sus metas, mediciones, acciones y evaluaciones?")) { remove("PHVA_Planes", plan.Id, { okMsg: "Plan borrado" }); onClose(); onDeleted?.(); } }}><Trash2 size={15} /> Borrar</button>}<button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={submit}>{isNew ? "Crear plan" : "Guardar"}</button></>}>
      <div className="form">
        <Field label="Nombre del plan" full><input value={d.Titulo || ""} onChange={(e) => set("Titulo", e.target.value)} placeholder="Ej. Gestión de admisiones y matrículas 2027" autoFocus /></Field>
        <Field label="Gestión (Guía 34)">
          <select value={d.Gestion} onChange={(e) => set("Gestion", e.target.value)}>{GESTIONES.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</select>
        </Field>
        <Field label="Proceso"><input value={d.Proceso || ""} onChange={(e) => set("Proceso", e.target.value)} placeholder="Ej. Admisiones, Convivencia, Cartera…" /></Field>
        <Field label="Objetivo" full><textarea value={d.Objetivo || ""} onChange={(e) => set("Objetivo", e.target.value)} placeholder="¿Qué quieres lograr con este proceso este año?" /></Field>
        <Field label="Año"><input type="number" value={d.Anio || ""} onChange={(e) => set("Anio", Number(e.target.value))} /></Field>
        <Field label="Grupo de evaluación" hint="El grupo podrá ver y evaluar este plan">
          <select value={d.Grupo_Id || ""} onChange={(e) => set("Grupo_Id", e.target.value)}>
            <option value="">Solo yo (y rectoría)</option>
            {data.grupos.map((g) => <option key={g.Id} value={g.Id}>{g.Emoji} {g.Nombre}</option>)}
          </select>
        </Field>
      </div>
    </Sheet>
  );
}
PlanSheet.propTypes = { plan: PropTypes.object, onClose: PropTypes.func, onCreated: PropTypes.func, onDeleted: PropTypes.func };

function MetaSheet({ meta, plan, canEdit, canStructure, onClose, onAddInd }) {
  const { data, save, remove } = useApp();
  const isNew = !meta.Id;
  const padre = meta.Padre_Id ? (data.metas || []).find((m) => m.Id === meta.Padre_Id) : null;
  const hijos = meta.Id && !meta.Padre_Id ? (data.metas || []).filter((m) => m.Padre_Id === meta.Id) : [];
  const [d, setD] = useState(meta);
  const [tab, setTab] = useState(isNew ? "def" : "med");
  const [vals, setVals] = useState(() => {
    const o = {};
    (data.mediciones || []).filter((m) => m.Meta_Id === meta.Id).forEach((m) => { o[m.Periodo] = { id: m.Id, v: m.Valor === "" ? "" : String(m.Valor) }; });
    return o;
  });
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const periods = periodsFor(d.Frecuencia, plan.Anio);

  const submit = () => {
    if (canStructure) {
      if (padre ? !d.Indicador?.trim() : !(d.Indicador || d.Meta)?.trim()) return toast(padre ? "Escribe el nombre del indicador." : "Escribe la meta o el indicador.", "error");
      if (d.Valor_Meta === "" || d.Valor_Meta == null || isNaN(Number(d.Valor_Meta))) return toast("El valor meta debe ser un número.", "error");
    }
    const metaId = canStructure ? save("PHVA_Metas", { ...d, Valor_Meta: Number(d.Valor_Meta), Linea_Base: d.Linea_Base === "" || d.Linea_Base == null ? "" : Number(d.Linea_Base), Peso: Number(d.Peso) || 1 }) : meta.Id;
    // mediciones que cambiaron
    const old = {};
    (data.mediciones || []).filter((m) => m.Meta_Id === meta.Id).forEach((m) => { old[m.Periodo] = m; });
    Object.entries(vals).forEach(([per, x]) => {
      const prev = old[per];
      const v = String(x.v ?? "").replace(",", ".").trim();
      if (v === "" && prev) { remove("PHVA_Mediciones", prev.Id); return; }
      if (v === "" || isNaN(Number(v))) return;
      if (prev && Number(prev.Valor) === Number(v)) return;
      save("PHVA_Mediciones", { Id: prev?.Id || uid("V"), Meta_Id: metaId, Plan_Id: plan.Id, Periodo: per, Valor: Number(v) });
    });
    toast(isNew ? (padre ? "Indicador agregado a la meta" : "Meta creada") : padre ? "Indicador actualizado" : "Meta actualizada", "ok");
    onClose();
  };

  const sug = SUGERENCIAS[plan.Gestion] || [];
  return (
    <Sheet open onClose={onClose} wide title={isNew ? (padre ? "Nuevo indicador" : "Nueva meta") : <Rich text={d.Indicador || d.Meta} />} subtitle={isNew ? (padre ? "Otro indicador para medir la misma meta grande." : "Define el indicador con números para poder medirlo.") : `${padre ? "Indicador · " : ""}Meta: ${d.Sentido === "bajar" ? "≤" : "≥"} ${fmtNum(d.Valor_Meta, d.Unidad)}`}
      footer={<>{!isNew && canStructure && <button className="btn danger left" onClick={() => {
        const msg = hijos.length ? `¿Borrar la meta, sus ${hijos.length + 1} indicadores y todas sus mediciones?` : padre ? "¿Borrar este indicador y sus mediciones?" : "¿Borrar la meta y sus mediciones?";
        if (window.confirm(msg)) { hijos.forEach((h) => remove("PHVA_Metas", h.Id)); remove("PHVA_Metas", meta.Id); onClose(); }
      }}><Trash2 size={15} /> Borrar</button>}
        {!isNew && !padre && canStructure && onAddInd && <button className="btn soft" onClick={() => onAddInd(meta)}><Plus size={15} /> Otro indicador</button>}
        <button className="btn ghost" onClick={onClose}>Cancelar</button>{canEdit && <button className="btn primary" onClick={submit}>Guardar</button>}</>}>
      {!isNew && <div style={{ marginBottom: 14 }}><Seg value={tab} onChange={setTab} options={[{ id: "med", label: "Registrar mediciones" }, { id: "def", label: "Definición" }]} /></div>}
      {tab === "def" ? (
        <fieldset disabled={!canStructure} style={{ border: 0, padding: 0, margin: 0 }}>
          {isNew && !padre && sug.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <div className="section-title" style={{ marginTop: 0 }}><Sparkles size={13} /> Ideas para {gestion(plan.Gestion).label.toLowerCase()}</div>
              <div className="row wrap">{sug.map((x) => <button type="button" key={x.Indicador} className="btn soft sm" onClick={() => setD((y) => ({ ...y, ...x }))}>{x.Indicador}</button>)}</div>
            </div>
          )}
          <div className="form">
            {padre ? (
              <div className="meta-parent full"><span><Layers size={13} /> Meta grande</span><p><Rich text={padre.Meta || padre.Indicador} /></p></div>
            ) : (
              <Field label="Meta (lo que quieres lograr)" full hint={hijos.length ? `Esta meta se mide con ${hijos.length + 1} indicadores` : "¿Una sola cifra no alcanza? Guarda y usa «Otro indicador»."}><RichEditor value={d.Meta || ""} onChange={(v) => set("Meta", v)} minRows={2} placeholder="Ej. Lograr que el 92 % de los estudiantes apruebe cada periodo" /></Field>
            )}
            <Field label={padre || hijos.length ? "Indicador" : "Indicador (nombre corto)"} full><RichEditor value={d.Indicador || ""} onChange={(v) => set("Indicador", v)} minRows={1} placeholder="Ej. % de aprobación por periodo" /></Field>
            <Field label="Fórmula" full><input value={d.Formula || ""} onChange={(e) => set("Formula", e.target.value)} placeholder="Ej. Aprobados / evaluados × 100" /></Field>
            <Field label="Unidad">
              <select value={d.Unidad || "%"} onChange={(e) => set("Unidad", e.target.value)}><option value="%">Porcentaje (%)</option><option value="#">Número (#)</option><option value="$">Pesos ($)</option><option value="días">Días</option><option value="horas">Horas</option><option value="puntos">Puntos</option></select>
            </Field>
            <Field label="Sentido">
              <Seg small value={d.Sentido || "subir"} onChange={(v) => set("Sentido", v)} options={[{ id: "subir", label: "Más es mejor ↑" }, { id: "bajar", label: "Menos es mejor ↓" }]} />
            </Field>
            <Field label="Línea base" hint="Valor de partida (año anterior)"><input inputMode="decimal" value={d.Linea_Base ?? ""} onChange={(e) => set("Linea_Base", e.target.value)} /></Field>
            <Field label="Valor meta"><input inputMode="decimal" value={d.Valor_Meta ?? ""} onChange={(e) => set("Valor_Meta", e.target.value)} /></Field>
            <Field label="Frecuencia de medición">
              <select value={d.Frecuencia || "periodo"} onChange={(e) => set("Frecuencia", e.target.value)}>{FRECUENCIAS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
            </Field>
            <Field label={padre ? "Peso dentro de la meta" : "Peso en el plan"} hint="1 = normal, 2 = doble importancia"><input type="number" min="1" max="10" value={d.Peso ?? 1} onChange={(e) => set("Peso", e.target.value)} /></Field>
            <Field label="¿Para quién es esta meta?" full><PubPicker value={publicosDe(d)} onChange={(v) => set("Publico", v)} suggest={guessPublico(plain(`${d.Meta || ""} ${d.Indicador || ""}`))} /></Field>
            <Field label="Responsable de medir" full><PeoplePicker single users={data.users} value={d.Responsable_Id ? [d.Responsable_Id] : []} onChange={(v) => set("Responsable_Id", v[0] || "")} /></Field>
          </div>
        </fieldset>
      ) : null}
      {(tab === "med" || isNew) && (
        <div style={{ marginTop: isNew ? 18 : 0 }}>
          <div className="section-title" style={isNew ? {} : { marginTop: 0 }}>Valores por periodo · {FRECUENCIAS.find((f) => f.id === d.Frecuencia)?.label}</div>
          <div className="period-grid">
            {periods.map((p) => {
              const raw = vals[p.id]?.v ?? "";
              const pct = raw === "" ? null : cumplimiento(d, raw.replace(",", "."));
              const k = semaforo(pct == null ? null : Math.min(100, pct));
              return (
                <div key={p.id} className="period-cell" style={pct != null ? { borderColor: SEMAFORO[k].color, background: SEMAFORO[k].bg } : {}}>
                  <label>{p.label}</label>
                  <input inputMode="decimal" disabled={!canEdit} value={raw} placeholder="—" onChange={(e) => setVals((x) => ({ ...x, [p.id]: { ...x[p.id], v: e.target.value } }))} />
                  <small className="tiny" style={{ color: pct == null ? "var(--faint)" : SEMAFORO[k].color, fontWeight: 700 }}>{pct == null ? "sin dato" : `${Math.round(pct)}% de la meta`}</small>
                </div>
              );
            })}
          </div>
          <p className="muted tiny" style={{ marginTop: 10 }}>El cumplimiento usa el último periodo medido. Deja vacío para borrar un valor.</p>
        </div>
      )}
    </Sheet>
  );
}
MetaSheet.propTypes = { meta: PropTypes.object, plan: PropTypes.object, canEdit: PropTypes.bool, canStructure: PropTypes.bool, onClose: PropTypes.func, onAddInd: PropTypes.func };

/* puntitos de cada vez: clic = marcar esa fecha */
function OccDots({ a, disabled, onToggle }) {
  const fs = fechasDe(a);
  if (fs.length < 2) return null;
  return (
    <div className="occ-dots" title={`${fs.filter((x) => x.ok).length} de ${fs.length} veces`}>
      {fs.map((x, i) => (
        <button type="button" key={i} className={x.ok ? "ok" : x.f && x.f < today() ? "late" : ""} disabled={disabled} onClick={() => onToggle(i)}
          title={`${i + 1}ª vez${x.f ? ` · ${fmtDay(x.f)}` : ""}${x.ok ? " · hecha" : ""}`} aria-label={`Vez ${i + 1}`}>{x.ok ? "✓" : i + 1}</button>
      ))}
    </div>
  );
}
OccDots.propTypes = { a: PropTypes.object, disabled: PropTypes.bool, onToggle: PropTypes.func };

function AccionSheet({ accion, canEdit, onClose }) {
  const { data, me, save, remove } = useApp();
  const isNew = !accion.Id;
  const [d, setD] = useState(accion);
  const [fechas, setFechas] = useState(() => fechasDe(accion));
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const veces = fechas.length;
  const setVeces = (n) => {
    n = Math.max(1, Math.min(MAX_VECES, Number(n) || 1));
    setFechas((fs) => (n <= fs.length ? fs.slice(0, n) : [...fs, ...Array.from({ length: n - fs.length }, () => ({ f: "", ok: false }))]));
  };
  const setFecha = (i, k, v) => setFechas((fs) => fs.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const metas = (data.metas || []).filter((m) => m.Plan_Id === accion.Plan_Id);
  const lineas = [...new Set((data.acciones || []).map((a) => a.Linea).filter(Boolean))].sort();
  const submit = () => {
    if (!d.Descripcion?.trim()) return toast("Describe la acción.", "error");
    // con 1 sola vez el check sale del estado; con varias, de cada fecha
    const fs = veces === 1 ? [{ f: fechas[0].f, ok: d.Estado === "hecha" }] : fechas;
    const row = conFechas({ ...d, Descripcion: d.Descripcion.trim() }, fs);
    if (veces === 1 && d.Estado === "en_curso") row.Estado = "en_curso";
    save("PHVA_Acciones", row, { okMsg: d.Fase === "H" && fs.some((x) => x.f) && (d.Responsable_Id || me.User_Id) === me.User_Id ? "Guardada · ya está en tu cronograma personal 🗓️" : undefined });
    onClose();
  };
  const f = FASES.find((x) => x.id === d.Fase);
  return (
    <Sheet open onClose={onClose} title={isNew ? `Nueva acción · ${f?.label}` : "Acción"} subtitle={f?.verb}
      footer={<>{!isNew && canEdit && <button className="btn danger left" onClick={() => { remove("PHVA_Acciones", accion.Id); onClose(); }}><Trash2 size={15} /> Borrar</button>}<button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={submit}>Guardar</button></>}>
      <div className="form">
        <Field label="Fase" full><Seg value={d.Fase} onChange={(v) => set("Fase", v)} options={FASES.map((x) => ({ id: x.id, label: `${x.id} · ${x.label}` }))} /></Field>
        <Field label="Acción" full><textarea value={d.Descripcion || ""} onChange={(e) => set("Descripcion", e.target.value)} placeholder="¿Qué se hace exactamente?" autoFocus={isNew} /></Field>
        <Field label="¿Cuántas veces se hace o se evalúa?" full hint={veces > 1 ? "Marca cada fecha cuando la cumplas: la acción queda «Hecha» al completar todas." : "Si se repite (ej. se evalúa 2 veces al año), sube el número y aparecen más fechas."}>
          <div className="veces">
            <div className="stepper">
              <button type="button" onClick={() => setVeces(veces - 1)} disabled={veces <= 1} aria-label="Menos"><Minus size={15} /></button>
              <b><Repeat2 size={15} /> {veces} {veces === 1 ? "vez" : "veces"}</b>
              <button type="button" onClick={() => setVeces(veces + 1)} disabled={veces >= MAX_VECES} aria-label="Más"><Plus size={15} /></button>
            </div>
            <div className="veces-quick">{[1, 2, 3, 4].map((n) => <button type="button" key={n} className={veces === n ? "on" : ""} onClick={() => setVeces(n)}>{n}</button>)}</div>
          </div>
        </Field>
        {veces === 1 ? (
          <>
            <Field label="Estado">
              <select value={d.Estado || "pendiente"} onChange={(e) => set("Estado", e.target.value)}><option value="pendiente">Pendiente</option><option value="en_curso">En curso</option><option value="hecha">Hecha</option></select>
            </Field>
            <Field label="Fecha límite"><input type="date" value={fechas[0].f || ""} onChange={(e) => setFecha(0, "f", e.target.value)} /></Field>
          </>
        ) : (
          <Field label={`Fechas · ${fechas.filter((x) => x.ok).length} de ${veces} hechas`} full>
            <div className="fechas-list">
              {fechas.map((x, i) => (
                <div key={i} className={`fecha-row ${x.ok ? "ok" : ""}`}>
                  <span className="n">{i + 1}ª</span>
                  <input type="date" value={x.f} onChange={(e) => setFecha(i, "f", e.target.value)} />
                  <label className="check"><input type="checkbox" checked={x.ok} onChange={(e) => setFecha(i, "ok", e.target.checked)} /> Hecha</label>
                  <button type="button" className="icon-btn" onClick={() => setFechas((fs) => fs.filter((_, j) => j !== i))} aria-label="Quitar fecha"><X size={15} /></button>
                </div>
              ))}
              {veces < MAX_VECES && <button type="button" className="add-inline" onClick={() => setVeces(veces + 1)}><CalendarPlus size={14} /> Agregar otra fecha</button>}
            </div>
          </Field>
        )}
        {d.Fase === "H" && <p className="hint-cal full"><CalendarClock size={14} /> Las acciones en <b>Hacer</b> aparecen en el cronograma <b>personal</b> del responsable, una por cada fecha.</p>}
        <Field label="¿Para quién es?" full hint="Puedes elegir varios públicos">
          <PubPicker value={publicosDe(d)} onChange={(v) => set("Publico", v)} suggest={guessPublico(`${d.Descripcion || ""} ${d.Linea || ""}`)} />
        </Field>
        <Field label="Programa / línea (opcional)" full hint="Agrupa acciones de un mismo programa: Escuela de Padres, CREAR TE CUIDA…">
          <input list="lineas-phva" value={d.Linea || ""} onChange={(e) => set("Linea", e.target.value)} placeholder="Ej. Escuela de Padres" />
          <datalist id="lineas-phva">{lineas.map((l) => <option key={l} value={l} />)}</datalist>
        </Field>
        <Field label="Meta relacionada (opcional)" full>
          <select value={d.Meta_Id || ""} onChange={(e) => set("Meta_Id", e.target.value)}><option value="">—</option>{metas.map((m) => <option key={m.Id} value={m.Id}>{m.Padre_Id ? "↳ " : ""}{plain(m.Indicador || m.Meta)}</option>)}</select>
        </Field>
        <Field label="Evidencia (enlace)" full hint="Drive, documento, foto…"><input type="url" value={d.Evidencia || ""} onChange={(e) => set("Evidencia", e.target.value)} placeholder="https://drive.google.com/…" /></Field>
        {d.Evidencia && <a className="btn soft sm" href={d.Evidencia} target="_blank" rel="noreferrer" style={{ justifySelf: "start" }}><Link2 size={14} /> Abrir evidencia</a>}
        <Field label="Responsable" full><PeoplePicker single users={data.users} value={d.Responsable_Id ? [d.Responsable_Id] : []} onChange={(v) => set("Responsable_Id", v[0] || "")} /></Field>
      </div>
    </Sheet>
  );
}
AccionSheet.propTypes = { accion: PropTypes.object, canEdit: PropTypes.bool, onClose: PropTypes.func };

function EvalSheet({ plan, current, onClose }) {
  const { me, save, remove } = useApp();
  const [d, setD] = useState(current || { Plan_Id: plan.Id, Puntaje: 4, Periodo: "" });
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const auto = plan.Owner_Id === me.User_Id;
  const submit = () => {
    save("PHVA_Evaluaciones", { ...d, Puntaje: Number(d.Puntaje) }, { okMsg: auto ? "Autoevaluación guardada" : "Evaluación enviada ⭐" });
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={auto ? "Autoevaluación" : `Evaluar «${plan.Titulo}»`} subtitle={auto ? "Sé honesto: ¿cómo vas con tu plan?" : "Tu evaluación le llega como notificación al dueño del plan."}
      footer={<>{current && <button className="btn danger left" onClick={() => { remove("PHVA_Evaluaciones", current.Id); onClose(); }}><Trash2 size={15} /> Borrar</button>}<button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={submit}>Guardar</button></>}>
      <div className="form">
        <Field label="Calificación" full>
          <div className="row"><Stars value={d.Puntaje} onChange={(n) => set("Puntaje", n)} size={34} /><span className="display" style={{ fontSize: 22 }}>{d.Puntaje}/5</span></div>
        </Field>
        <Field label="Periodo evaluado" hint="Ej. P1, Semestre 1"><input value={d.Periodo || ""} onChange={(e) => set("Periodo", e.target.value)} /></Field>
        <Field label="Fortalezas" full><textarea value={d.Fortalezas || ""} onChange={(e) => set("Fortalezas", e.target.value)} placeholder="¿Qué está funcionando bien?" /></Field>
        <Field label="Oportunidades de mejora" full><textarea value={d.Mejoras || ""} onChange={(e) => set("Mejoras", e.target.value)} placeholder="¿Qué debe ajustarse en el Actuar?" /></Field>
      </div>
    </Sheet>
  );
}
EvalSheet.propTypes = { plan: PropTypes.object, current: PropTypes.object, onClose: PropTypes.func };

