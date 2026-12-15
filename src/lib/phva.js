/* =====================================================================
   CÁLCULOS PHVA — cumplimiento de metas, acciones por fase e índice del plan
   ===================================================================== */
export const FASES = [
  { id: "P", label: "Planear", verb: "¿Qué vamos a lograr y cómo?", color: "#3b5ba5" },
  { id: "H", label: "Hacer", verb: "Ejecutar lo planeado", color: "#d0683f" },
  { id: "V", label: "Verificar", verb: "Medir y comparar con la meta", color: "#0f9483" },
  { id: "A", label: "Actuar", verb: "Ajustar y estandarizar", color: "#9b59b6" },
];
export const FASE_FIELD = { P: "Planear", H: "Hacer", V: "Verificar", A: "Actuar" };

export const FRECUENCIAS = [
  { id: "mensual", label: "Mensual (feb–nov)", short: "Mensual" },
  { id: "periodo", label: "Por periodo académico (4)", short: "Por periodo" },
  { id: "trimestral", label: "Trimestral", short: "Trimestral" },
  { id: "semestral", label: "Semestral", short: "Semestral" },
  { id: "anual", label: "Anual", short: "Anual" },
];
const MESES_ES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

export function periodsFor(freq, anio) {
  const y = String(anio || new Date().getFullYear());
  switch (freq) {
    case "mensual": return [2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((m) => ({ id: `${y}-${String(m).padStart(2, "0")}`, label: MESES_ES[m - 1] }));
    case "trimestral": return [1, 2, 3, 4].map((n) => ({ id: `${y}-T${n}`, label: `T${n}` }));
    case "semestral": return [1, 2].map((n) => ({ id: `${y}-S${n}`, label: `Sem ${n}` }));
    case "anual": return [{ id: `${y}-A`, label: y }];
    default: return [1, 2, 3, 4].map((n) => ({ id: `${y}-P${n}`, label: `P${n}` }));
  }
}
export const periodLabel = (id) => {
  const s = String(id || "");
  const m = s.match(/-(\d{2})$/); if (m) return MESES_ES[Number(m[1]) - 1];
  const t = s.split("-")[1] || s;
  return t === "A" ? s.split("-")[0] : t.replace(/^S/, "Sem ");
};

const num = (v) => (v === "" || v == null || isNaN(Number(v)) ? null : Number(v));

/** % de cumplimiento de un valor frente a la meta (puede pasar de 100) */
export function cumplimiento(meta, valor) {
  const v = num(valor), target = num(meta.Valor_Meta);
  if (v == null || target == null) return null;
  if (meta.Sentido === "bajar") {
    if (v <= target) return 100;
    return v === 0 ? 100 : Math.max(0, (target / v) * 100);
  }
  if (target === 0) return v >= 0 ? 100 : 0;
  return Math.max(0, (v / target) * 100);
}

export function metaStatus(meta, mediciones) {
  const serie = mediciones.filter((m) => m.Meta_Id === meta.Id && num(m.Valor) != null).sort((a, b) => String(a.Periodo).localeCompare(String(b.Periodo)));
  const last = serie[serie.length - 1];
  const pct = last ? cumplimiento(meta, last.Valor) : null;
  return { serie, last, valor: last ? num(last.Valor) : null, pct, capped: pct == null ? null : Math.min(100, pct) };
}

export const SEMAFORO = {
  good: { label: "Cumple", color: "#24875a", bg: "rgba(36,135,90,.12)" },
  warn: { label: "En riesgo", color: "#b7790f", bg: "rgba(201,138,18,.14)" },
  bad: { label: "Crítico", color: "#c2413b", bg: "rgba(194,65,59,.12)" },
  none: { label: "Sin medir", color: "#7d8296", bg: "rgba(125,130,150,.12)" },
};
export const semaforo = (pct) => (pct == null ? "none" : pct >= 90 ? "good" : pct >= 70 ? "warn" : "bad");

export function planStats(plan, d) {
  const metas = (d.metas || []).filter((m) => m.Plan_Id === plan.Id).sort((a, b) => (Number(a.Orden) || 0) - (Number(b.Orden) || 0));
  const meds = (d.mediciones || []).filter((m) => m.Plan_Id === plan.Id);
  const acc = (d.acciones || []).filter((a) => a.Plan_Id === plan.Id);
  const evals = (d.evaluaciones || []).filter((e) => e.Plan_Id === plan.Id);

  const ms = metas.map((m) => ({ meta: m, ...metaStatus(m, meds) }));
  // metas grandes con varios indicadores: las filas con Padre_Id son indicadores extra de su meta
  const byId = Object.fromEntries(ms.map((x) => [x.meta.Id, x]));
  const esHijo = (x) => !!(x.meta.Padre_Id && byId[x.meta.Padre_Id] && !byId[x.meta.Padre_Id].meta.Padre_Id);
  const grupos = ms.filter((x) => !esHijo(x)).map((x) => ({ meta: x.meta, inds: [x] }));
  ms.filter(esHijo).forEach((x) => grupos.find((g) => g.meta.Id === x.meta.Padre_Id)?.inds.push(x));
  grupos.forEach((g) => {
    const m = g.inds.filter((i) => i.capped != null);
    const w = m.reduce((a, i) => a + (Number(i.meta.Peso) || 1), 0);
    g.measured = m.length;
    g.capped = m.length ? m.reduce((a, i) => a + i.capped * (Number(i.meta.Peso) || 1), 0) / w : null;
  });
  const measured = grupos.filter((g) => g.capped != null);
  const wsum = measured.reduce((s, g) => s + (Number(g.meta.Peso) || 1), 0);
  const metasPct = measured.length ? measured.reduce((s, g) => s + g.capped * (Number(g.meta.Peso) || 1), 0) / wsum : null;

  const fases = {};
  ["P", "H", "V", "A"].forEach((f) => {
    const items = acc.filter((a) => a.Fase === f);
    const done = items.filter((a) => a.Estado === "hecha").length;
    fases[f] = { total: items.length, done, pct: items.length ? (done / items.length) * 100 : null };
  });
  const accDone = acc.filter((a) => a.Estado === "hecha").length;
  const accionesPct = acc.length ? (accDone / acc.length) * 100 : null;

  let indice = null;
  if (metasPct != null && accionesPct != null) indice = metasPct * 0.7 + accionesPct * 0.3;
  else indice = metasPct ?? accionesPct;

  const avg = (arr) => (arr.length ? arr.reduce((s, e) => s + Number(e.Puntaje || 0), 0) / arr.length : null);
  const ext = evals.filter((e) => e.Tipo !== "auto");
  const vencidas = acc.filter((a) => a.Estado !== "hecha" && a.Fecha_Limite && a.Fecha_Limite < new Date().toISOString().slice(0, 10)).length;

  return {
    metas: ms, grupos, metasCount: grupos.length, indCount: ms.length, measured: measured.length, metasPct, accionesPct, fases, indice,
    acciones: acc, accDone, vencidas, evals,
    evalAuto: avg(evals.filter((e) => e.Tipo === "auto")), evalExt: avg(ext), evalCount: ext.length,
  };
}

export const pctTxt = (p, d = 0) => (p == null ? "—" : `${p.toFixed(d)}%`);
export const fmtNum = (v, unidad) => {
  if (v == null || v === "") return "—";
  const n = Number(v);
  const s = Number.isInteger(n) ? n.toLocaleString("es-CO") : n.toLocaleString("es-CO", { maximumFractionDigits: 2 });
  if (unidad === "%") return `${s}%`;
  if (unidad === "$") return `$ ${s}`;
  return unidad && unidad !== "#" ? `${s} ${unidad}` : s;
};

/* =====================================================================
   PÚBLICOS: a quién va dirigida cada acción / meta
   ===================================================================== */
export const PUBLICOS = [
  { id: "estudiantes", label: "Estudiantes", short: "Estudiantes", color: "#0f9483", bg: "rgba(15,148,131,.12)" },
  { id: "familias", label: "Padres y familias", short: "Familias", color: "#c0582f", bg: "rgba(208,104,63,.13)" },
  { id: "colaboradores", label: "Docentes y colaboradores", short: "Colaboradores", color: "#3b5ba5", bg: "rgba(59,91,165,.12)" },
  { id: "directivos", label: "Directivos", short: "Directivos", color: "#8a4ba8", bg: "rgba(155,89,182,.13)" },
  { id: "comunidad", label: "Toda la comunidad", short: "Comunidad", color: "#9a6c12", bg: "rgba(194,138,30,.15)" },
];
export const publico = (id) => PUBLICOS.find((p) => p.id === id);
const asList = (v) => (Array.isArray(v) ? v : String(v || "").split(",")).map((x) => String(x).trim()).filter(Boolean);
export const publicosDe = (row) => asList(row?.Publico);

/* palabras clave para sugerir el público a partir del texto */
const KEYS = {
  familias: ["padre", "madre", "familia", "acudiente", "crianza", "hogar", "en casa", "parental"],
  estudiantes: ["estudiante", "alumno", "niño", "niña", "jóvenes", "joven", "socioemocional", "convivencia escolar", "grado", "curso"],
  colaboradores: ["docente", "colaborador", "laboral", "trabajador", "psicosocial", "funcionario", "personal", "capacitación", "desempeño", "habilidades blandas", "dependencia"],
  directivos: ["directiv", "rectoría", "consejo directivo", "coordinador"],
  comunidad: ["comunidad", "integración institucional", "institucional", "todos"],
};
const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export function guessPublico(text) {
  const t = " " + norm(text) + " ";
  const out = Object.keys(KEYS).filter((k) => KEYS[k].some((w) => t.includes(norm(w))));
  // "comunidad" solo si no hay un público más específico
  return out.length > 1 ? out.filter((x) => x !== "comunidad") : out;
}
/* ¿la fila pasa el filtro de público? ('all' | 'sin' | id) */
export const matchPublico = (row, f) => (f === "all" ? true : f === "sin" ? publicosDe(row).length === 0 : publicosDe(row).includes(f));

/* =====================================================================
   FECHAS MÚLTIPLES de una acción (se hace / se evalúa varias veces)
   Fechas_JSON = [{ f: "2027-03-10", ok: false }, …]
   Fecha_Limite = próxima fecha pendiente (o la última si todo está hecho)
   ===================================================================== */
export const MAX_VECES = 12;
export function fechasDe(a) {
  const arr = Array.isArray(a?.Fechas_JSON) ? a.Fechas_JSON : [];
  if (arr.length) return arr.map((x) => ({ f: String(x?.f || ""), ok: !!x?.ok }));
  return [{ f: a?.Fecha_Limite || "", ok: a?.Estado === "hecha" }];
}
/* devuelve la fila con Fechas_JSON, Veces, Fecha_Limite y Estado sincronizados */
export function conFechas(a, fechas) {
  const list = fechas.slice(0, MAX_VECES).map((x) => ({ f: String(x.f || ""), ok: !!x.ok }));
  const n = list.length || 1;
  const done = list.filter((x) => x.ok).length;
  const dated = list.filter((x) => x.f).sort((x, y) => x.f.localeCompare(y.f));
  const next = dated.find((x) => !x.ok);
  let Estado = a.Estado || "pendiente";
  if (done === n) Estado = "hecha";
  else if (done > 0) Estado = "en_curso";
  else if (Estado === "hecha") Estado = "pendiente";
  return {
    ...a,
    Fechas_JSON: n > 1 ? list : [],
    Veces: n,
    Fecha_Limite: next ? next.f : dated.length ? dated[dated.length - 1].f : "",
    Estado,
  };
}
/* marca / desmarca una de las veces */
export const toggleVez = (a, i) => conFechas(a, fechasDe(a).map((x, j) => (j === i ? { ...x, ok: !x.ok } : x)));
/* marca / desmarca TODA la acción */
export const toggleTodo = (a) => { const all = a.Estado !== "hecha"; return conFechas({ ...a, Estado: all ? "hecha" : "pendiente" }, fechasDe(a).map((x) => ({ ...x, ok: all }))); };
