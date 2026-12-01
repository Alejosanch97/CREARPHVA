import { useMemo, useState } from "react";
import PropTypes from "prop-types";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Pencil, Plus, Trash2, Target, Star, CalendarClock, Link2, ClipboardCheck, Sparkles, Download } from "lucide-react";
import PageHead from "../components/PageHead";
import PhvaWheel from "../components/PhvaWheel";
import { useApp, userById, isAdmin } from "../lib/store";
import { Avatar, Bar, Empty, Field, PeoplePicker, Semaforo, Seg, Sheet, Sparkline, Stars, toast } from "../components/ui";
import { planStats, FASES, FASE_FIELD, FRECUENCIAS, periodsFor, periodLabel, cumplimiento, fmtNum, pctTxt, SEMAFORO, semaforo } from "../lib/phva";
import { GESTIONES, gestion } from "../config";
import { fmtDay, timeAgo, today, uid } from "../lib/util";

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
  const { data, me, save } = useApp();
  const plan = data.planes.find((p) => p.Id === id);
  const s = useMemo(() => (plan ? planStats(plan, data) : null), [plan, data]);
  const [edit, setEdit] = useState(false);
  const [meta, setMeta] = useState(null);
  const [accion, setAccion] = useState(null);
  const [evalOpen, setEvalOpen] = useState(false);
  const [phaseText, setPhaseText] = useState(null);

  if (!plan) return <div className="page"><PageHead title="PHVA" /><div className="card"><Empty icon={<Target />} title="Plan no encontrado" text="Puede que lo hayan borrado o no tengas acceso." action={<button className="btn primary" onClick={() => nav("/app/phva")}>Volver</button>} /></div></div>;

  const canEdit = isAdmin(me) || plan.Owner_Id === me.User_Id;
  const g = gestion(plan.Gestion);
  const owner = userById(data, plan.Owner_Id);
  const grupo = data.grupos.find((x) => x.Id === plan.Grupo_Id);
  const myEval = s.evals.find((e) => e.Evaluador_Id === me.User_Id);

  const toggleAccion = (a) => save("PHVA_Acciones", { ...a, Estado: a.Estado === "hecha" ? "pendiente" : "hecha" });
  const canAccion = (a) => canEdit || a.Responsable_Id === me.User_Id;

  const exportCsv = () => {
    const rows = [["Meta", "Indicador", "Fórmula", "Unidad", "Línea base", "Meta", "Sentido", "Frecuencia", "Último valor", "Cumplimiento %"]];
    s.metas.forEach((m) => rows.push([m.meta.Meta, m.meta.Indicador, m.meta.Formula, m.meta.Unidad, m.meta.Linea_Base, m.meta.Valor_Meta, m.meta.Sentido, m.meta.Frecuencia, m.valor ?? "", m.pct == null ? "" : m.pct.toFixed(1)]));
    rows.push([]); rows.push(["Fase", "Acción", "Responsable", "Fecha límite", "Estado"]);
    s.acciones.forEach((a) => rows.push([a.Fase, a.Descripcion, userById(data, a.Responsable_Id)?.Nombre || "", a.Fecha_Limite, a.Estado]));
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
      <div className="row between"><h2 className="display" style={{ fontSize: 22 }}>Ciclo PHVA</h2>{s.vencidas > 0 && <span className="chip" style={{ color: "var(--bad)" }}><CalendarClock size={12} /> {s.vencidas} acciones vencidas</span>}</div>
      <div className="fase-board">
        {FASES.map((f) => {
          const acc = s.acciones.filter((a) => a.Fase === f.id).sort((a, b) => (a.Estado === "hecha") - (b.Estado === "hecha") || String(a.Fecha_Limite || "9").localeCompare(String(b.Fecha_Limite || "9")));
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
                        <span className="row muted tiny" style={{ gap: 6 }}>
                          {a.Responsable_Id && <><Avatar user={userById(data, a.Responsable_Id)} size={16} />{userById(data, a.Responsable_Id)?.Nombre?.split(" ")[0]}</>}
                          {a.Fecha_Limite && <span className={late ? "due late" : ""}>{fmtDay(a.Fecha_Limite)}</span>}
                          {a.Evidencia && <Link2 size={11} />}
                        </span>
                      </button>
                    </div>
                  );
                })}
                {canEdit && <button className="add-inline" onClick={() => setAccion({ Plan_Id: plan.Id, Fase: f.id, Estado: "pendiente", Responsable_Id: me.User_Id })}><Plus size={14} /> Acción</button>}
              </div>
            </section>
          );
        })}
      </div>

      {/* ---------- metas ---------- */}
      <section className="card">
        <div className="card-head">
          <h3>Metas e indicadores</h3>
          {canEdit && <button className="btn soft sm" onClick={() => setMeta({ Plan_Id: plan.Id, Unidad: "%", Sentido: "subir", Frecuencia: "periodo", Peso: 1, Responsable_Id: me.User_Id, Orden: s.metasCount + 1 })}><Plus size={14} /> Meta</button>}
        </div>
        {!s.metas.length ? <Empty icon={<Target />} title="Sin metas todavía" text="Cada meta tiene un indicador numérico, una línea base y un valor objetivo. Registra el valor de cada periodo y el cumplimiento se calcula solo." /> : (
          <div style={{ overflowX: "auto" }}>
            <table className="metas-table" style={{ minWidth: 820 }}>
              <thead><tr><th>Meta / indicador</th><th>Línea base</th><th>Meta</th><th>Último</th><th style={{ width: 170 }}>Cumplimiento</th><th>Tendencia</th><th>Resp.</th></tr></thead>
              <tbody>
                {s.metas.map((m) => {
                  const col = SEMAFORO[semaforo(m.capped)].color;
                  const per = periodsFor(m.meta.Frecuencia, plan.Anio);
                  const pts = m.serie.map((x) => ({ v: Number(x.Valor), label: periodLabel(x.Periodo), txt: fmtNum(x.Valor, m.meta.Unidad) }));
                  return (
                    <tr key={m.meta.Id} className="item" style={{ cursor: "pointer" }} onClick={() => setMeta(m.meta)}>
                      <td className="meta-name"><strong>{m.meta.Indicador || m.meta.Meta}</strong><small>{m.meta.Meta && m.meta.Indicador ? m.meta.Meta : m.meta.Formula} · {FRECUENCIAS.find((f) => f.id === m.meta.Frecuencia)?.short} · {m.serie.length}/{per.length} periodos</small></td>
                      <td className="mono muted">{fmtNum(m.meta.Linea_Base, m.meta.Unidad)}</td>
                      <td className="mono strong">{m.meta.Sentido === "bajar" ? "≤ " : "≥ "}{fmtNum(m.meta.Valor_Meta, m.meta.Unidad)}</td>
                      <td className="mono strong">{fmtNum(m.valor, m.meta.Unidad)}{m.last && <div className="muted tiny">{periodLabel(m.last.Periodo)}</div>}</td>
                      <td><div className="stack" style={{ gap: 5 }}><div className="row between"><Semaforo pct={m.capped} /><span className="mono small strong">{pctTxt(m.pct)}</span></div><Bar pct={m.capped} color={col} h={6} /></div></td>
                      <td><Sparkline points={pts} color={g.color} target={Number(m.meta.Valor_Meta)} /></td>
                      <td>{m.meta.Responsable_Id ? <Avatar user={userById(data, m.meta.Responsable_Id)} size={26} /> : <span className="muted">—</span>}</td>
                    </tr>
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
      {meta && <MetaSheet meta={meta} plan={plan} canEdit={canEdit || meta.Responsable_Id === me.User_Id} canStructure={canEdit} onClose={() => setMeta(null)} />}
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

function MetaSheet({ meta, plan, canEdit, canStructure, onClose }) {
  const { data, save, remove } = useApp();
  const isNew = !meta.Id;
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
      if (!(d.Indicador || d.Meta)?.trim()) return toast("Escribe la meta o el indicador.", "error");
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
    toast(isNew ? "Meta creada" : "Meta actualizada", "ok");
    onClose();
  };

  const sug = SUGERENCIAS[plan.Gestion] || [];
  return (
    <Sheet open onClose={onClose} wide title={isNew ? "Nueva meta" : d.Indicador || d.Meta} subtitle={isNew ? "Define el indicador con números para poder medirlo." : `Meta: ${d.Sentido === "bajar" ? "≤" : "≥"} ${fmtNum(d.Valor_Meta, d.Unidad)}`}
      footer={<>{!isNew && canStructure && <button className="btn danger left" onClick={() => { if (window.confirm("¿Borrar la meta y sus mediciones?")) { remove("PHVA_Metas", meta.Id); onClose(); } }}><Trash2 size={15} /> Borrar</button>}<button className="btn ghost" onClick={onClose}>Cancelar</button>{canEdit && <button className="btn primary" onClick={submit}>Guardar</button>}</>}>
      {!isNew && <div style={{ marginBottom: 14 }}><Seg value={tab} onChange={setTab} options={[{ id: "med", label: "Registrar mediciones" }, { id: "def", label: "Definición" }]} /></div>}
      {tab === "def" ? (
        <fieldset disabled={!canStructure} style={{ border: 0, padding: 0, margin: 0 }}>
          {isNew && sug.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <div className="section-title" style={{ marginTop: 0 }}><Sparkles size={13} /> Ideas para {gestion(plan.Gestion).label.toLowerCase()}</div>
              <div className="row wrap">{sug.map((x) => <button type="button" key={x.Indicador} className="btn soft sm" onClick={() => setD((y) => ({ ...y, ...x }))}>{x.Indicador}</button>)}</div>
            </div>
          )}
          <div className="form">
            <Field label="Meta (lo que quieres lograr)" full><textarea style={{ minHeight: 64 }} value={d.Meta || ""} onChange={(e) => set("Meta", e.target.value)} placeholder="Ej. Lograr que el 92 % de los estudiantes apruebe cada periodo" /></Field>
            <Field label="Indicador (nombre corto)" full><input value={d.Indicador || ""} onChange={(e) => set("Indicador", e.target.value)} placeholder="Ej. % de aprobación por periodo" /></Field>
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
            <Field label="Peso en el plan" hint="1 = normal, 2 = doble importancia"><input type="number" min="1" max="10" value={d.Peso ?? 1} onChange={(e) => set("Peso", e.target.value)} /></Field>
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
MetaSheet.propTypes = { meta: PropTypes.object, plan: PropTypes.object, canEdit: PropTypes.bool, canStructure: PropTypes.bool, onClose: PropTypes.func };

function AccionSheet({ accion, canEdit, onClose }) {
  const { data, save, remove } = useApp();
  const isNew = !accion.Id;
  const [d, setD] = useState(accion);
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const metas = (data.metas || []).filter((m) => m.Plan_Id === accion.Plan_Id);
  const submit = () => {
    if (!d.Descripcion?.trim()) return toast("Describe la acción.", "error");
    save("PHVA_Acciones", { ...d, Descripcion: d.Descripcion.trim() });
    onClose();
  };
  const f = FASES.find((x) => x.id === d.Fase);
  return (
    <Sheet open onClose={onClose} title={isNew ? `Nueva acción · ${f?.label}` : "Acción"} subtitle={f?.verb}
      footer={<>{!isNew && canEdit && <button className="btn danger left" onClick={() => { remove("PHVA_Acciones", accion.Id); onClose(); }}><Trash2 size={15} /> Borrar</button>}<button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={submit}>Guardar</button></>}>
      <div className="form">
        <Field label="Fase" full><Seg value={d.Fase} onChange={(v) => set("Fase", v)} options={FASES.map((x) => ({ id: x.id, label: `${x.id} · ${x.label}` }))} /></Field>
        <Field label="Acción" full><textarea value={d.Descripcion || ""} onChange={(e) => set("Descripcion", e.target.value)} placeholder="¿Qué se hace exactamente?" autoFocus={isNew} /></Field>
        <Field label="Estado">
          <select value={d.Estado || "pendiente"} onChange={(e) => set("Estado", e.target.value)}><option value="pendiente">Pendiente</option><option value="en_curso">En curso</option><option value="hecha">Hecha</option></select>
        </Field>
        <Field label="Fecha límite"><input type="date" value={d.Fecha_Limite || ""} onChange={(e) => set("Fecha_Limite", e.target.value)} /></Field>
        <Field label="Meta relacionada (opcional)" full>
          <select value={d.Meta_Id || ""} onChange={(e) => set("Meta_Id", e.target.value)}><option value="">—</option>{metas.map((m) => <option key={m.Id} value={m.Id}>{m.Indicador || m.Meta}</option>)}</select>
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

