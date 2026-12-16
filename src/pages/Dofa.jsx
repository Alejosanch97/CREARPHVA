import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ShieldCheck, ShieldAlert, Wrench, Sparkles, Search, X, Dice5, MessageCircle, ChevronDown, LayoutGrid, Columns3, ChevronsUpDown, Info, Layers, Quote, ListTree, Pencil, Trash2, RotateCcw, Plus, Check } from "lucide-react";
import PageHead from "../components/PageHead";
import { Avatar, Empty, Seg } from "../components/ui";
import AutoText from "../components/AutoText";
import { useApp, isAdmin } from "../lib/store";
import { norm } from "../lib/util";
import DATA from "../data/dofas.json";

/* =====================================================================
   DOFA — los textos se muestran TAL CUAL los escribió cada líder.
   Solo se ordenan, se filtran y se ven de forma más clara.
   ===================================================================== */
export const QUAD = {
  F: { id: "F", label: "Fortalezas", one: "Fortaleza", verbo: "Mantener", color: "#0f9483", icon: ShieldCheck, tipo: "Interno positivo" },
  D: { id: "D", label: "Debilidades", one: "Debilidad", verbo: "Mejorar", color: "#d0683f", icon: Wrench, tipo: "Interno por mejorar" },
  O: { id: "O", label: "Oportunidades", one: "Oportunidad", verbo: "Implementar", color: "#3b5ba5", icon: Sparkles, tipo: "Externo favorable" },
  A: { id: "A", label: "Amenazas", one: "Amenaza", verbo: "Omitir / mitigar", color: "#a8456a", icon: ShieldAlert, tipo: "Riesgo externo" },
};
const ORDER = ["F", "D", "O", "A"];
const LIST = ["rectoria", "administrativa", "academica", "bilinguismo", "convivencia", "bienestar"].map((k) => DATA[k]);
const ACT = /^(Acci[oó]n(es)? para [^:]+:|Aspectos? por mejorar:)/i;
const low = (s) => String(s || "").trim().toLowerCase();
const total = (secs) => { const t = { F: 0, D: 0, O: 0, A: 0 }; secs.forEach((s) => ORDER.forEach((q) => { t[q] += s.items[q].length; })); return t; };
const sum = (t) => ORDER.reduce((a, q) => a + t[q], 0);
const cleanTitle = (s) => s.replace(/^\d+\.\s*/, "");

/* =====================================================================
   CAMBIOS GUARDADOS (hoja DOFA_Cambios): el texto original vive en la app y
   la base de datos guarda solo lo que cada dueño edita, borra o agrega.
   ===================================================================== */
const cambiosDe = (data, dofaId) => (data.dofa_cambios || []).filter((c) => c.Dofa_Id === dofaId);
function mergeList(base, secId, q, cs) {
  const out = base.map((t, i) => {
    const key = `${secId}:${q}:${i}`;
    const c = cs.find((x) => x.Clave === key && x.Accion !== "agregar");
    return { key, t: c?.Accion === "editar" ? c.Texto : t, orig: t, c, borrado: c?.Accion === "borrar", editado: c?.Accion === "editar" };
  });
  cs.filter((x) => x.Accion === "agregar" && x.Seccion_Id === secId && x.Cuadrante === q)
    .sort((a, b) => (Number(a.Orden) || 0) - (Number(b.Orden) || 0))
    .forEach((c) => out.push({ key: c.Id, t: c.Texto || "", c, nuevo: true }));
  return out;
}
function mergeDofa(dofa, cs) {
  if (!cs.length) return { ...dofa, secciones: dofa.secciones.map((s) => ({ ...s, all: Object.fromEntries(ORDER.map((q) => [q, mergeList(s.items[q], s.id, q, [])])) })) };
  return {
    ...dofa,
    secciones: dofa.secciones.map((s) => {
      const all = Object.fromEntries(ORDER.map((q) => [q, mergeList(s.items[q], s.id, q, cs)]));
      return { ...s, all, items: Object.fromEntries(ORDER.map((q) => [q, all[q].filter((x) => !x.borrado).map((x) => x.t)])) };
    }),
  };
}

/* resalta lo buscado */
function Hi({ text, q }) {
  if (!q) return text;
  const n = norm(text), i = n.indexOf(q);
  if (i < 0) return text;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark><Hi text={text.slice(i + q.length)} q={q} /></>;
}
Hi.propTypes = { text: PropTypes.string, q: PropTypes.string };

/* número que sube al aparecer */
function Count({ n }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf, t0;
    const step = (t) => { t0 = t0 || t; const p = Math.min(1, (t - t0) / 650); setV(Math.round(n * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  return <>{v}</>;
}
Count.propTypes = { n: PropTypes.number };

function MiniBar({ t, h = 6 }) {
  const all = sum(t) || 1;
  return <div className="dofa-mini" style={{ height: h }}>{ORDER.map((q) => <i key={q} style={{ width: `${(t[q] / all) * 100}%`, background: QUAD[q].color }} />)}</div>;
}
MiniBar.propTypes = { t: PropTypes.object, h: PropTypes.number };

/* un hallazgo: si trae título (primera línea corta) se resalta */
function Item({ text, q, i, flash, badge, tools, gone }) {
  const lines = text.split("\n");
  const act = ACT.exec(text);
  const head = !act && lines.length > 1 && lines[0].length < 170 ? lines[0] : null;
  const body = head ? lines.slice(1).join("\n") : text;
  return (
    <li className={`dofa-item ${act ? "act" : ""} ${flash ? "flash" : ""} ${gone ? "gone" : ""} ${tools ? "has-tools" : ""}`} style={{ "--i": Math.min(i, 12) }} data-flash={flash ? "1" : undefined}>
      {act ? <><b className="act-l">{act[0]}</b><Hi text={text.slice(act[0].length).trim()} q={q} /></>
        : <>{head && <b className="ih"><Hi text={head} q={q} /></b>}<span className="ib"><Hi text={body} q={q} /></span></>}
      {badge && <em className={`dofa-badge ${badge}`}>{badge === "borrado" ? "Borrado" : badge === "nuevo" ? "Agregado" : "Editado"}</em>}
      {tools && <span className="dofa-tools-i">{tools}</span>}
    </li>
  );
}
Item.propTypes = { text: PropTypes.string, q: PropTypes.string, i: PropTypes.number, flash: PropTypes.bool, badge: PropTypes.string, tools: PropTypes.node, gone: PropTypes.bool };

/* un hallazgo con lápiz / papelera / restaurar cuando el dueño está editando */
function EditItem({ x, ctx, q, i, flash }) {
  const { save, remove } = useApp();
  const [ed, setEd] = useState(false);
  const [val, setVal] = useState(x.t);
  const badge = x.borrado ? "borrado" : x.nuevo ? "nuevo" : x.editado ? "editado" : "";
  if (!ctx.editing) return <Item text={x.t} q={q} i={i} flash={flash} />;
  const base = { Dofa_Id: ctx.dofaId, Seccion_Id: ctx.secId, Cuadrante: ctx.k };
  const guardar = () => {
    const t = val.trim();
    if (!t) return;
    if (x.nuevo) save("DOFA_Cambios", { ...x.c, Texto: t }, { okMsg: "Guardado" });
    else if (t === x.orig) { if (x.c) remove("DOFA_Cambios", x.c.Id, { okMsg: "Texto original restaurado" }); }
    else save("DOFA_Cambios", { ...(x.c || {}), ...base, Clave: x.key, Accion: "editar", Texto: t }, { okMsg: "Guardado para todos ✓" });
    setEd(false);
  };
  const borrar = () => {
    if (!window.confirm("¿Borrar este hallazgo de tu DOFA? (si es del texto original, podrás restaurarlo)")) return;
    if (x.nuevo) remove("DOFA_Cambios", x.c.Id, { okMsg: "Borrado" });
    else save("DOFA_Cambios", { ...(x.c || {}), ...base, Clave: x.key, Accion: "borrar", Texto: "" }, { okMsg: "Borrado · puedes restaurarlo" });
  };
  const restaurar = () => remove("DOFA_Cambios", x.c.Id, { okMsg: "Texto original restaurado" });
  if (ed) {
    return (
      <li className="dofa-item editing">
        <AutoText value={val} onChange={setVal} autoFocus minRows={2} />
        <div className="row" style={{ gap: 6, justifyContent: "flex-end", marginTop: 6 }}>
          {x.editado && <button className="btn ghost sm" onClick={() => setVal(x.orig)} title="Volver a lo que escribiste al inicio"><RotateCcw size={14} /> Original</button>}
          <button className="btn ghost sm" onClick={() => { setVal(x.t); setEd(false); }}>Cancelar</button>
          <button className="btn primary sm" onClick={guardar}><Check size={14} /> Guardar</button>
        </div>
      </li>
    );
  }
  const tools = x.borrado
    ? <button className="icon-btn sm" onClick={restaurar} title="Restaurar"><RotateCcw size={15} /></button>
    : <>{x.editado && <button className="icon-btn sm" onClick={restaurar} title="Volver al texto original"><RotateCcw size={15} /></button>}
        <button className="icon-btn sm" onClick={() => { setVal(x.t); setEd(true); }} title="Editar"><Pencil size={15} /></button>
        <button className="icon-btn sm danger" onClick={borrar} title="Borrar"><Trash2 size={15} /></button></>;
  return <Item text={x.borrado ? x.orig : x.t} q={q} i={i} flash={flash} badge={badge} tools={tools} gone={x.borrado} />;
}
EditItem.propTypes = { x: PropTypes.object, ctx: PropTypes.object, q: PropTypes.string, i: PropTypes.number, flash: PropTypes.bool };

/* + Agregar un hallazgo nuevo en un cuadrante */
function AddItem({ ctx }) {
  const { save } = useApp();
  const [on, setOn] = useState(false);
  const [val, setVal] = useState("");
  if (!on) return <button className="dofa-add" onClick={() => setOn(true)}><Plus size={14} /> Agregar</button>;
  const ok = () => {
    const t = val.trim(); if (!t) return;
    save("DOFA_Cambios", { Dofa_Id: ctx.dofaId, Seccion_Id: ctx.secId, Cuadrante: ctx.k, Clave: "nuevo", Accion: "agregar", Texto: t, Orden: Date.now() }, { okMsg: "Agregado ✓" });
    setVal(""); setOn(false);
  };
  return (
    <div className="dofa-item editing" style={{ marginTop: 7 }}>
      <AutoText value={val} onChange={setVal} autoFocus minRows={2} placeholder={`Escribe la nueva ${QUAD[ctx.k].one.toLowerCase()}…`} />
      <div className="row" style={{ gap: 6, justifyContent: "flex-end", marginTop: 6 }}>
        <button className="btn ghost sm" onClick={() => { setVal(""); setOn(false); }}>Cancelar</button>
        <button className="btn primary sm" onClick={ok}><Plus size={14} /> Agregar</button>
      </div>
    </div>
  );
}
AddItem.propTypes = { ctx: PropTypes.object };

export default function Dofa() {
  const { data, me } = useApp();
  const [sp, setSp] = useSearchParams();
  const userOf = (email) => (data.users || []).find((u) => low(u.Email) === low(email));
  const mineId = LIST.find((d) => low(d.email) === low(me.Email))?.id;
  const sel = sp.get("d") || mineId || LIST[0].id;
  const pick = (id) => setSp({ d: id }, { replace: true });
  const areasUser = userOf(DATA.areas.email);
  const areasMine = low(DATA.areas.email) === low(me.Email);
  const canEditDofa = (email) => low(me.Email) === low(email) || (isAdmin(me) && !me.Supervisor);
  const owners = useMemo(() => {
    const l = LIST.map((d0) => { const d = mergeDofa(d0, cambiosDe(data, d0.id)); return { d, u: userOf(d.email), t: total(d.secciones), mine: d.id === mineId }; });
    return [...l.filter((x) => x.mine), ...l.filter((x) => !x.mine)];
  }, [data.users, data.dofa_cambios, mineId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="page">
      <PageHead eyebrow="Evaluación institucional 2026" title="DOFA" />
      <div className="dofa-rail">
        {owners.map(({ d, u, t, mine }) => (
          <button key={d.id} className={`dofa-owner ${sel === d.id ? "on" : ""}`} onClick={() => pick(d.id)}>
            <div className="row" style={{ gap: 10 }}>
              {u ? <Avatar user={u} size={38} /> : <span className="dofa-ini">{d.rol.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>}
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="who"><span>{u?.Nombre || d.rol}</span>{mine && <em>Tú</em>}</div>
                <div className="rol">{d.rol}</div>
              </div>
            </div>
            <div className="tt">{d.titulo.replace(/^DOFA – /, "")}</div>
            <MiniBar t={t} />
            <div className="nums">{ORDER.map((q) => <span key={q} style={{ color: QUAD[q].color }}><b>{t[q]}</b> {q}</span>)}</div>
          </button>
        ))}
        <button className={`dofa-owner areas ${sel === "areas" ? "on" : ""}`} onClick={() => pick("areas")}>
          <div className="row" style={{ gap: 10 }}>
            {areasUser ? <Avatar user={areasUser} size={38} /> : <span className="dofa-ini"><Layers size={18} /></span>}
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="who"><span>{areasUser?.Nombre || "Coordinación Académica"}</span>{areasMine && <em>Tú</em>}</div>
              <div className="rol">Áreas · 8 matrices docentes</div>
            </div>
          </div>
          <div className="tt">Consolidado DOFA por áreas</div>
          <MiniBar t={DATA.areas.total} />
          <div className="nums">{ORDER.map((q) => <span key={q} style={{ color: QUAD[q].color }}><b>{DATA.areas.total[q]}</b> {q}</span>)}</div>
        </button>
      </div>

      {sel === "areas" ? <AreasView userOf={userOf} canEdit={canEditDofa(DATA.areas.email)} /> : (() => {
        const o = owners.find((x) => x.d.id === sel) || owners[0];
        return <DofaView key={o.d.id} dofa={o.d} user={o.u} mine={o.mine} canEdit={canEditDofa(o.d.email)} />;
      })()}
    </div>
  );
}

/* =====================================================================
   DOFA DE UNA PERSONA
   ===================================================================== */
function DofaView({ dofa, user, mine, canEdit }) {
  const { me } = useApp();
  const nav = useNavigate();
  const [focus, setFocus] = useState([]);        // cuadrantes activos ([] = todos)
  const [q, setQ] = useState("");
  const [view, setView] = useState("matriz");
  const [secF, setSecF] = useState("all");
  const [open, setOpen] = useState(true);        // todo visible por defecto (tal cual lo escribieron)
  const [flash, setFlash] = useState(null);
  const [editing, setEditing] = useState(false);
  const nq = norm(q.trim());
  const verbos = { ...Object.fromEntries(ORDER.map((k) => [k, QUAD[k].verbo])), ...(dofa.verbos || {}) };
  const order = ORDER; // mismo orden para todos los DOFA
  const qs = focus.length ? order.filter((k) => focus.includes(k)) : order;

  const secs = useMemo(() => dofa.secciones.map((s, si) => {
    const items = {};
    ORDER.forEach((k) => { items[k] = s.all[k].filter((x) => (editing || !x.borrado) && (!nq || norm(x.borrado ? x.orig : x.t).includes(nq) || norm(s.titulo).includes(nq))); });
    const ref = /^[AB]\d+$/.test(s.codigo || "") ? s.codigo : ""; // código del documento (A1, B5…)
    return { ...s, num: si + 1, ref, f: items, n: ORDER.reduce((a, k) => a + (qs.includes(k) ? items[k].filter((x) => !x.borrado).length : 0), 0) };
  }), [dofa, nq, qs.join(""), editing]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = secs.filter((s) => (secF === "all" || s.id === secF) && (s.n > 0 || (editing && !nq)));
  const all = total(dofa.secciones);
  const grupos = [...new Set(dofa.secciones.map((s) => s.grupo).filter(Boolean))];
  const toggleQ = (k) => setFocus((f) => (f.includes(k) ? f.filter((x) => x !== k) : [...f, k]));
  const dm = () => { if (!user) return; const ids = [me.User_Id, user.User_Id].sort().join("|"); nav(`/app/mensajes?c=${encodeURIComponent(`d:${ids}`)}`); };

  const surprise = () => {
    const pool = [];
    shown.forEach((s) => qs.forEach((k) => s.f[k].forEach((x) => !x.borrado && pool.push(`${s.id}-${k}-${x.key}`))));
    if (!pool.length) return;
    const id = pool[Math.floor(Math.random() * pool.length)];
    setOpen(true); setFlash(id);
    setTimeout(() => document.querySelector('[data-flash="1"]')?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
    setTimeout(() => setFlash(null), 2600);
  };

  return (
    <>
      <section className="dofa-hero glass">
        <div className="row" style={{ gap: 14, alignItems: "flex-start" }}>
          {user ? <Avatar user={user} size={52} /> : <span className="dofa-ini big">{dofa.rol.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>}
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="eyebrow muted">{mine ? "Mi DOFA" : `DOFA de ${user?.Nombre?.split(" ")[0] || dofa.rol}`} · {dofa.rol}</div>
            <h2 className="display">{dofa.titulo}</h2>
            <p className="muted small">{dofa.subtitulo} · {dofa.secciones.length} secciones · {sum(all)} hallazgos</p>
          </div>
          {canEdit && <button className={`btn sm ${editing ? "primary" : "soft"}`} onClick={() => { setEditing((x) => !x); setOpen(true); }}>{editing ? <><Check size={15} /> <span>Listo</span></> : <><Pencil size={15} /> <span>{mine ? "Editar mi DOFA" : "Editar"}</span></>}</button>}
          {!mine && user && <button className="btn soft sm" onClick={dm}><MessageCircle size={15} /> <span>Escribirle</span></button>}
        </div>
        <div className="dofa-tiles">
          {order.map((k) => {
            const Q = QUAD[k]; const on = !focus.length || focus.includes(k);
            return (
              <button key={k} className={`dofa-tile ${on ? "" : "off"} ${focus.includes(k) ? "sel" : ""}`} style={{ "--c": Q.color }} onClick={() => toggleQ(k)} title={`Ver solo ${Q.label.toLowerCase()}`}>
                <span className="ic"><Q.icon size={18} /></span>
                <b className="n"><Count n={all[k]} /></b>
                <span className="l">{Q.label}</span>
                <span className="v">{verbos[k]}</span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="dofa-tools glass">
        <label className="search-mini grow"><Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en este DOFA… (ej. Phidias, pertenencia, inglés)" />{q && <button onClick={() => setQ("")} aria-label="Limpiar"><X size={15} /></button>}</label>
        <Seg value={view} onChange={setView} options={[{ id: "matriz", label: "Matriz", icon: <LayoutGrid size={14} /> }, { id: "cuadrante", label: "Por cuadrante", icon: <Columns3 size={14} /> }]} />
        <button className="btn soft sm" onClick={() => setOpen((x) => !x)}><ChevronsUpDown size={15} /> <span>{open ? "Contraer" : "Expandir todo"}</span></button>
        <button className="btn soft sm dice" onClick={surprise} title="Te muestra un hallazgo al azar"><Dice5 size={15} /> <span>Sorpréndeme</span></button>
        <div className="dofa-secs">
          <button className={secF === "all" ? "on" : ""} onClick={() => setSecF("all")}>Todo <i>{secs.reduce((a, s) => a + s.n, 0)}</i></button>
          {secs.map((s) => (
            <button key={s.id} className={secF === s.id ? "on" : ""} onClick={() => setSecF(secF === s.id ? "all" : s.id)} disabled={!s.n} title={s.titulo}>
              <b>{s.num}</b> {(() => { const t = cleanTitle(s.titulo).replace(/^¿/, ""); return t.length > 26 ? `${t.slice(0, 24)}…` : t; })()} <i>{s.n}</i>
            </button>
          ))}
        </div>
        {focus.length > 0 && <p className="small muted" style={{ margin: 0 }}>Mostrando solo: {focus.map((k) => QUAD[k].label).join(" + ")} · <button className="link" onClick={() => setFocus([])}>ver todo</button></p>}
      </div>

      {editing && <div className="dofa-editbar"><Pencil size={16} /> <span><b>Modo edición.</b> Usa el lápiz para corregir, la papelera para borrar y «+ Agregar» para sumar hallazgos. Los cambios se guardan para todos y siempre puedes volver al texto original con <RotateCcw size={13} />.</span></div>}

      {!shown.length && <Empty icon={<Search />} title="Nada con ese filtro" text="Prueba con otra palabra o quita el filtro de cuadrante." />}

      {view === "matriz" ? (
        <div className="stack" style={{ gap: 16 }}>
          {shown.map((s, si) => (
            <Fragment key={s.id}>
              {s.grupo && (si === 0 || shown[si - 1].grupo !== s.grupo) && <h3 className="dofa-group"><ListTree size={16} /> {cleanTitle(s.grupo)}</h3>}
              <SectionCard s={s} qs={qs} q={nq} open={open} flash={flash} verbos={verbos} editing={editing} dofaId={dofa.id} />
            </Fragment>
          ))}
        </div>
      ) : (
        <div className="dofa-cols" style={{ "--n": qs.length }}>
          {qs.map((k) => {
            const Q = QUAD[k];
            const n = shown.reduce((a, s) => a + s.f[k].length, 0);
            return (
              <section key={k} className="dofa-col" style={{ "--c": Q.color }}>
                <header><Q.icon size={17} /><b>{Q.label}</b><span>{verbos[k]}</span><i>{n}</i></header>
                {shown.filter((s) => s.f[k].length).map((s) => (
                  <div key={s.id} className="dofa-col-sec">
                    <div className="cs" title={s.titulo}><b>{s.num}</b> {cleanTitle(s.titulo)}</div>
                    <ul className="dofa-items">{s.f[k].map((x, i) => <EditItem key={x.key} x={x} ctx={{ editing, dofaId: dofa.id, secId: s.id, k }} q={nq} i={i} flash={flash === `${s.id}-${k}-${x.key}`} />)}</ul>
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
DofaView.propTypes = { dofa: PropTypes.object, user: PropTypes.object, mine: PropTypes.bool, canEdit: PropTypes.bool };

function SectionCard({ s, qs, q, open, flash, verbos, editing, dofaId }) {
  const [more, setMore] = useState({});
  const [info, setInfo] = useState(false);
  const ref = useRef(null);
  const hasInfo = !!s.ref || (s.preguntas?.length || 0) + (s.indicadores?.length || 0) + (s.evidencias?.length || 0) > 0;
  const LIM = 3;
  return (
    <article className="dofa-sec card" ref={ref}>
      <header className="dofa-sec-h">
        <span className="code">{s.num}</span>
        <div className="grow" style={{ minWidth: 0 }}>
          <h4 className={s.esPregunta ? "q" : ""}>{cleanTitle(s.titulo)}</h4>
        </div>
        <div className="pills">{qs.map((k) => <span key={k} style={{ "--c": QUAD[k].color }}>{s.f[k].filter((x) => !x.borrado).length}<small>{k}</small></span>)}</div>
        {hasInfo && <button className={`icon-btn ${info ? "solid" : ""}`} onClick={() => setInfo((x) => !x)} aria-label="Preguntas e indicadores" title="Preguntas, indicadores y evidencias"><Info size={17} /></button>}
      </header>
      {hasInfo && info && (
        <div className="dofa-info">
          {s.ref && <div><span className="eyebrow">Código en el documento</span><p><b>{s.ref}</b> · {s.titulo}</p></div>}
          {s.preguntas?.length > 0 && <div><span className="eyebrow">{s.preguntas.length > 1 ? "Preguntas orientadoras" : "Pregunta orientadora"}</span>{s.preguntas.map((p) => <p key={p}><Quote size={13} /> {p}</p>)}</div>}
          {s.indicadores?.length > 0 && <div><span className="eyebrow">Proceso e indicadores</span><ul>{s.indicadores.map((p) => <li key={p}>{p}</li>)}</ul></div>}
          {s.evidencias?.length > 0 && <div><span className="eyebrow">Evidencias de referencia</span>{s.evidencias.map((p) => <p key={p}>{p}</p>)}</div>}
        </div>
      )}
      <div className="dofa-grid" style={{ "--n": Math.min(qs.length, 2) }}>
        {qs.map((k) => {
          const Q = QUAD[k]; const list = s.f[k];
          const full = open || editing || more[k] || q || list.length <= LIM + 1 || list.some((x) => flash === `${s.id}-${k}-${x.key}`);
          const ctx = { editing, dofaId, secId: s.id, k };
          const vis = full ? list : list.slice(0, LIM);
          return (
            <div key={k} className="dofa-q" style={{ "--c": Q.color }}>
              <div className="qh"><Q.icon size={15} /><b>{Q.label}</b><span>{verbos[k]}</span><i>{list.filter((x) => !x.borrado).length}</i></div>
              {!list.length ? (!editing && <p className="none">—</p>) : (
                <ul className="dofa-items">{vis.map((x, i) => <EditItem key={x.key} x={x} ctx={ctx} q={q} i={i} flash={flash === `${s.id}-${k}-${x.key}`} />)}</ul>
              )}
              {editing && <AddItem ctx={ctx} />}
              {!full && <button className="dofa-more" onClick={() => setMore((m) => ({ ...m, [k]: true }))}>+ {list.length - LIM} más <ChevronDown size={14} /></button>}
              {more[k] && !open && !q && list.length > LIM + 1 && <button className="dofa-more" onClick={() => setMore((m) => ({ ...m, [k]: false }))}>Ver menos</button>}
            </div>
          );
        })}
      </div>
    </article>
  );
}
SectionCard.propTypes = { s: PropTypes.object, qs: PropTypes.array, q: PropTypes.string, open: PropTypes.bool, flash: PropTypes.string, verbos: PropTypes.object, editing: PropTypes.bool, dofaId: PropTypes.string };

/* =====================================================================
   CONSOLIDADO POR ÁREAS (matrices de los docentes)
   ===================================================================== */
function AreasView({ userOf, canEdit }) {
  const R = DATA.areas;
  const { data } = useApp();
  const csA = cambiosDe(data, "areas");
  const [editing, setEditing] = useState(false);
  const [sortBy, setSortBy] = useState("");
  const [sel, setSel] = useState(R.areas[0].id);
  const [q, setQ] = useState("");
  const [openQ, setOpenQ] = useState({});
  const nq = norm(q.trim());
  const tot = sum(R.total);
  const pct = (a, k) => (a.conteo[k] / sum(a.conteo)) * 100;
  const rows = sortBy ? [...R.areas].sort((a, b) => pct(b, sortBy) - pct(a, sortBy)) : R.areas;
  const a = R.areas.find((x) => x.id === sel);
  const author = userOf(R.email);
  const balance = [
    { l: "Consolidación", s: "F", v: R.total.F, c: QUAD.F.color },
    { l: "Transformación", s: "D + O", v: R.total.D + R.total.O, c: "linear-gradient(90deg, #d0683f, #3b5ba5)" },
    { l: "Contención", s: "A", v: R.total.A, c: QUAD.A.color },
  ];

  return (
    <>
      <section className="dofa-hero glass">
        <div className="row" style={{ gap: 14, alignItems: "flex-start" }}>
          <span className="dofa-ini big"><Layers size={22} /></span>
          <div className="grow">
            <div className="eyebrow muted">Informe ejecutivo · {author?.Nombre || "Coordinación Académica"}</div>
            <h2 className="display">{R.titulo}</h2>
            <p className="muted small">{R.subtitulo} · <b><Count n={tot} /></b> observaciones únicas</p>
          </div>
        </div>
        <div className="dofa-tiles">
          {ORDER.map((k) => { const Q = QUAD[k]; return (
            <div key={k} className="dofa-tile static" style={{ "--c": Q.color }}>
              <span className="ic"><Q.icon size={18} /></span><b className="n"><Count n={R.total[k]} /></b>
              <span className="l">{Q.label}</span><span className="v">{((R.total[k] / tot) * 100).toFixed(1)} %</span>
            </div>); })}
        </div>
        <div className="dofa-balance">
          {balance.map((b) => (
            <div key={b.l} style={{ flex: b.v }}>
              <i style={{ background: b.c }} />
              <b>{((b.v / tot) * 100).toFixed(1)} %</b> <span>{b.l} <small>({b.s})</small></span>
            </div>
          ))}
        </div>
        <p className="tiny muted" style={{ margin: 0 }}>El balance organiza prioridades; no es una calificación de calidad.</p>
      </section>

      <section className="card">
        <div className="card-head"><h3>Comparativo por área</h3><span className="sub">Toca un cuadrante para ordenar · toca un área para verla</span></div>
        <div className="dofa-legend">
          {ORDER.map((k) => <button key={k} className={sortBy === k ? "on" : ""} style={{ "--c": QUAD[k].color }} onClick={() => setSortBy(sortBy === k ? "" : k)}><i />{QUAD[k].label}</button>)}
        </div>
        <div className="dofa-cmp">
          {rows.map((x) => {
            const n = sum(x.conteo);
            return (
              <button key={x.id} className={`dofa-cmp-row ${sel === x.id ? "on" : ""}`} onClick={() => { setSel(x.id); setTimeout(() => document.getElementById("area-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60); }}>
                <span className="nm">{x.nombre}</span>
                <span className="bar">{ORDER.map((k) => <i key={k} style={{ width: `${pct(x, k)}%`, background: QUAD[k].color, opacity: !sortBy || sortBy === k ? 1 : 0.28 }} title={`${QUAD[k].label}: ${pct(x, k).toFixed(1)} % (${x.conteo[k]})`}>{pct(x, k) >= 11 && `${Math.round(pct(x, k))}%`}</i>)}</span>
                <span className="cnt">{n}</span>
              </button>
            );
          })}
        </div>
        <p className="tiny muted" style={{ marginTop: 8 }}>Los porcentajes deben leerse junto con el volumen de cada matriz (número a la derecha).</p>
      </section>

      <section className="card" id="area-panel">
        <div className="dofa-area-tabs">
          {R.areas.map((x) => <button key={x.id} className={sel === x.id ? "on" : ""} onClick={() => setSel(x.id)}>{x.nombre}</button>)}
        </div>
        <div className="row wrap between" style={{ gap: 10, margin: "14px 0" }}>
          <div>
            <h3 className="display" style={{ fontSize: 22 }}>{a.nombre}</h3>
            {a.foco && <p className="muted small" style={{ margin: "2px 0 0" }}>Proyecto transversal / foco: {a.foco}</p>}
          </div>
          <div style={{ minWidth: 220 }}><MiniBar t={a.conteo} h={10} /><div className="nums" style={{ marginTop: 6 }}>{ORDER.map((k) => <span key={k} style={{ color: QUAD[k].color }}><b>{pct(a, k).toFixed(1)}%</b> {k}</span>)}</div></div>
        </div>
        <div className="eyebrow muted" style={{ marginBottom: 8 }}><Sparkles size={12} /> En síntesis</div>
        <div className="dofa-sum">
          {ORDER.map((k) => { const Q = QUAD[k]; return (
            <div key={k} className="dofa-q" style={{ "--c": Q.color }}>
              <div className="qh"><Q.icon size={15} /><b>{Q.label}</b><span>{Q.verbo}</span></div>
              <ul className="dofa-sum-l">{a.resumen[k].map((t) => <li key={t}>{t}</li>)}</ul>
            </div>); })}
        </div>
        <div className="row wrap between" style={{ gap: 10, margin: "18px 0 10px" }}>
          <div className="row" style={{ gap: 8 }}>
            <div className="eyebrow muted"><Quote size={12} /> Lo que escribieron los docentes (completo)</div>
            {canEdit && <button className={`btn sm ${editing ? "primary" : "soft"}`} onClick={() => setEditing((x) => !x)}>{editing ? <><Check size={14} /> Listo</> : <><Pencil size={14} /> Editar</>}</button>}
          </div>
          <label className="search-mini" style={{ minWidth: 240 }}><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Buscar en ${a.nombre.split(",")[0]}…`} />{q && <button onClick={() => setQ("")} aria-label="Limpiar"><X size={14} /></button>}</label>
        </div>
        <div className="stack" style={{ gap: 8 }}>
          {ORDER.map((k) => {
            const Q = QUAD[k];
            const list = mergeList(a.items[k], a.id, k, csA).filter((x) => (editing || !x.borrado) && (!nq || norm(x.borrado ? x.orig : x.t).includes(nq)));
            const isOpen = openQ[`${a.id}${k}`] || !!nq || editing;
            const ctx = { editing, dofaId: "areas", secId: a.id, k };
            return (
              <div key={k} className={`dofa-acc ${isOpen ? "open" : ""}`} style={{ "--c": Q.color }}>
                <button className="ah" onClick={() => setOpenQ((o) => ({ ...o, [`${a.id}${k}`]: !o[`${a.id}${k}`] }))}>
                  <Q.icon size={16} /><b>{Q.label}</b><span>{Q.verbo}</span><i>{list.filter((x) => !x.borrado).length}</i><ChevronDown size={16} className="chev" />
                </button>
                {isOpen && (list.length ? <ul className="dofa-items">{list.map((x, i) => <EditItem key={x.key} x={x} ctx={ctx} q={nq} i={i} />)}</ul> : !editing && <p className="none">Sin coincidencias.</p>)}
                {isOpen && editing && <div style={{ padding: "0 12px 12px" }}><AddItem ctx={ctx} /></div>}
              </div>
            );
          })}
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h3>Lectura ejecutiva y análisis transversal</h3><span className="sub">Lo que se repite entre áreas</span></div>
        <div className="dofa-sum">
          {ORDER.map((k) => { const Q = QUAD[k]; return (
            <div key={k} className="dofa-q" style={{ "--c": Q.color }}>
              <div className="qh"><Q.icon size={15} /><b>{Q.label}</b><span>{Q.verbo}</span></div>
              <p className="dofa-par">{R.lectura[k]}</p>
            </div>); })}
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h3>Prioridades institucionales recomendadas para 2027</h3><span className="sub">{sum(Object.fromEntries(ORDER.map((k) => [k, R.prioridades[k].length])))} prioridades</span></div>
        <div className="dofa-grid" style={{ "--n": 2 }}>
          {ORDER.map((k) => { const Q = QUAD[k]; return (
            <div key={k} className="dofa-q" style={{ "--c": Q.color }}>
              <div className="qh"><Q.icon size={15} /><b>{Q.label}</b><span>{Q.verbo}</span><i>{R.prioridades[k].length}</i></div>
              <ul className="dofa-items">{R.prioridades[k].map((t, i) => <Item key={i} text={t} q="" i={i} />)}</ul>
            </div>); })}
        </div>
      </section>
    </>
  );
}
AreasView.propTypes = { userOf: PropTypes.func, canEdit: PropTypes.bool };
