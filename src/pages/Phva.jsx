import { useMemo, useState } from "react";
import PropTypes from "prop-types";
import { useNavigate } from "react-router-dom";
import { Plus, Target, UsersRound, Building2, Star, AlertTriangle, CalendarX2, TrendingUp, Trophy, Grid2x2 } from "lucide-react";
import PageHead from "../components/PageHead";
import PhvaWheel from "../components/PhvaWheel";
import { useApp, userById, isAdmin, isLeader } from "../lib/store";
import { Avatar, Bar, Empty, Ring, Semaforo, Seg, Stars } from "../components/ui";
import { planStats, semaforo, SEMAFORO, FASES, pctTxt } from "../lib/phva";
import { GESTIONES, gestion } from "../config";
import { list } from "../lib/util";
import { PlanSheet } from "./PhvaPlan";

const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
function aggregate(items) {
  const withIdx = items.filter((x) => x.s.indice != null);
  const fases = {};
  FASES.forEach((f) => {
    const t = items.reduce((a, x) => a + x.s.fases[f.id].total, 0);
    const d = items.reduce((a, x) => a + x.s.fases[f.id].done, 0);
    fases[f.id] = { total: t, done: d, pct: t ? (d / t) * 100 : null };
  });
  return {
    indice: avg(withIdx.map((x) => x.s.indice)),
    metas: avg(items.filter((x) => x.s.metasPct != null).map((x) => x.s.metasPct)),
    acciones: avg(items.filter((x) => x.s.accionesPct != null).map((x) => x.s.accionesPct)),
    evalExt: avg(items.filter((x) => x.s.evalExt != null).map((x) => x.s.evalExt)),
    fases,
    dist: ["good", "warn", "bad", "none"].map((k) => ({ k, n: items.filter((x) => semaforo(x.s.indice) === k).length })),
  };
}

export default function Phva() {
  const { data, me } = useApp();
  const nav = useNavigate();
  const [tab, setTab] = useState("mine");
  const [sheet, setSheet] = useState(null);
  const myId = me.User_Id;
  const all = useMemo(() => (data.planes || []).map((p) => ({ p, s: planStats(p, data) })), [data]);
  const mine = all.filter((x) => x.p.Owner_Id === myId);
  const myGroups = data.grupos.filter((g) => isAdmin(me) || list(g.Miembros).includes(myId) || list(g.Admins).includes(myId));

  return (
    <div className="page">
      <PageHead eyebrow="Planear · Hacer · Verificar · Actuar" title="PHVA" actions={<><button className="btn soft dofa-link" onClick={() => nav("/app/dofa")}><Grid2x2 size={16} /> <span>DOFA</span></button><button className="btn primary" onClick={() => setSheet({})}><Plus size={16} /> <span>Nuevo plan</span></button></>} />
      <Seg value={tab} onChange={setTab} options={[
        { id: "mine", label: "Mi PHVA", icon: <Target size={14} />, count: mine.length },
        { id: "group", label: "Evaluación grupal", icon: <UsersRound size={14} /> },
        ...(isLeader(me) ? [{ id: "inst", label: "Institucional", icon: <Building2 size={14} /> }] : []),
      ]} />

      {tab === "mine" && <Mine items={mine} onNew={() => setSheet({})} open={(id) => nav(`/app/phva/${id}`)} />}
      {tab === "group" && <Group items={all} groups={myGroups} open={(id) => nav(`/app/phva/${id}`)} />}
      {tab === "inst" && <Institutional items={all} open={(id) => nav(`/app/phva/${id}`)} />}

      {sheet && <PlanSheet plan={sheet} onClose={() => setSheet(null)} onCreated={(id) => nav(`/app/phva/${id}`)} />}
    </div>
  );
}

/* ---------------- Mi PHVA ---------------- */
function Mine({ items, onNew, open }) {
  const ag = aggregate(items);
  const k = semaforo(ag.indice);
  if (!items.length) {
    return <div className="card pad-lg"><Empty icon={<Target />} title="Construye tu PHVA" text="Crea un plan por proceso a tu cargo: define el objetivo, metas con indicadores numéricos, acciones por fase y mide cada periodo. Tu índice se calcula solo." action={<button className="btn primary" onClick={onNew}><Plus size={16} /> Crear mi primer plan</button>} /></div>;
  }
  return (
    <>
      <section className="phva-top glass">
        <PhvaWheel fases={ag.fases} indice={ag.indice} size={210} label="Mi índice" />
        <div className="stack" style={{ gap: 16 }}>
          <div className="row wrap">
            <h2 className="display" style={{ fontSize: 28 }}>Tu ciclo de mejora</h2>
            <Semaforo pct={ag.indice} />
          </div>
          <p className="muted">El índice combina el cumplimiento de metas (70 %) y el avance de acciones (30 %). Cada cuadrante de la rueda es el avance de las acciones de esa fase.</p>
          <div className="grid g4">
            <Mini label="Metas" value={pctTxt(ag.metas)} color="var(--indigo)" pct={ag.metas} />
            <Mini label="Acciones" value={pctTxt(ag.acciones)} color="var(--terra)" pct={ag.acciones} />
            <Mini label="Evaluación externa" value={ag.evalExt == null ? "—" : `${ag.evalExt.toFixed(1)} / 5`} color="var(--gold)" pct={ag.evalExt == null ? null : (ag.evalExt / 5) * 100} />
            <Mini label="Planes" value={items.length} color={SEMAFORO[k].color} pct={null} />
          </div>
        </div>
      </section>
      <PlanGrid items={items} open={open} />
    </>
  );
}
Mine.propTypes = { items: PropTypes.array, onNew: PropTypes.func, open: PropTypes.func };

function Mini({ label, value, color, pct }) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      <span className="muted small strong">{label}</span>
      <span className="display mono" style={{ fontSize: 24, fontWeight: 700 }}>{value}</span>
      {pct != null ? <Bar pct={pct} color={color} h={5} /> : <span style={{ height: 5 }} />}
    </div>
  );
}
Mini.propTypes = { label: PropTypes.node, value: PropTypes.node, color: PropTypes.string, pct: PropTypes.number };

function PlanGrid({ items, open, showOwner = false }) {
  const { data } = useApp();
  return (
    <div className="plan-grid">
      {items.map(({ p, s }) => {
        const g = gestion(p.Gestion);
        return (
          <button key={p.Id} className="plan-card glass" onClick={() => open(p.Id)}>
            <div className="row between"><span className="chip dot" style={{ color: g.color }}>{g.label}</span><Semaforo pct={s.indice} /></div>
            <div className="row" style={{ alignItems: "flex-start" }}>
              <div className="grow"><h4>{p.Titulo}</h4><p className="muted small" style={{ marginTop: 4 }}>{p.Proceso || p.Objetivo?.slice(0, 90) || "Sin objetivo"}</p></div>
              <Ring pct={s.indice} size={64} stroke={6} color={g.color} />
            </div>
            <div className="fase-mini">
              {FASES.map((f) => <div key={f.id}><span>{f.id} · {s.fases[f.id].done}/{s.fases[f.id].total}</span><Bar pct={s.fases[f.id].pct} color={f.color} h={4} /></div>)}
            </div>
            <div className="row between small">
              <span className="muted">{s.measured}/{s.metasCount} metas medidas{s.vencidas ? ` · ${s.vencidas} vencidas` : ""}</span>
              {showOwner ? <span className="row" style={{ gap: 6 }}><Avatar user={userById(data, p.Owner_Id)} size={22} />{userById(data, p.Owner_Id)?.Nombre?.split(" ")[0]}</span>
                : s.evalExt != null && <span className="row" style={{ gap: 4 }}><Star size={13} color="#e0a32e" fill="#e0a32e" />{s.evalExt.toFixed(1)}</span>}
            </div>
          </button>
        );
      })}
    </div>
  );
}
PlanGrid.propTypes = { items: PropTypes.array, open: PropTypes.func, showOwner: PropTypes.bool };

/* ---------------- Evaluación grupal ---------------- */
function Group({ items, groups, open }) {
  const { data } = useApp();
  const [gid, setGid] = useState(groups[0]?.Id || "");
  const g = groups.find((x) => x.Id === gid);
  if (!groups.length) return <div className="card"><Empty icon={<UsersRound />} title="Aún no estás en un grupo" text="Crea un grupo en Mensajes o en Equipo y vincula los planes PHVA a ese grupo para evaluarlos juntos." /></div>;
  const members = g ? [...new Set([...list(g.Miembros), ...list(g.Admins)])] : [];
  const scoped = items.filter((x) => x.p.Grupo_Id === gid || members.includes(x.p.Owner_Id));
  const ag = aggregate(scoped);
  const people = members.map((id) => {
    const own = scoped.filter((x) => x.p.Owner_Id === id);
    const a = aggregate(own);
    const byG = {};
    GESTIONES.forEach((ge) => { const z = own.filter((x) => x.p.Gestion === ge.id && x.s.indice != null); byG[ge.id] = z.length ? avg(z.map((x) => x.s.indice)) : undefined; });
    return { id, u: userById(data, id), plans: own.length, indice: a.indice, evalExt: a.evalExt, byG };
  }).sort((a, b) => (b.indice ?? -1) - (a.indice ?? -1));

  return (
    <>
      <div className="row wrap">
        <select className="input" style={{ width: "auto", minWidth: 240 }} value={gid} onChange={(e) => setGid(e.target.value)}>
          {groups.map((x) => <option key={x.Id} value={x.Id}>{x.Emoji} {x.Nombre}</option>)}
        </select>
        <span className="muted small">{members.length} personas · {scoped.length} planes</span>
      </div>

      <section className="phva-top glass">
        <PhvaWheel fases={ag.fases} indice={ag.indice} size={210} label="Índice grupo" />
        <div className="stack" style={{ gap: 16 }}>
          <div className="row wrap"><h2 className="display" style={{ fontSize: 28 }}>{g?.Nombre}</h2><Semaforo pct={ag.indice} /></div>
          <div className="grid g3">
            <Mini label="Metas del grupo" value={pctTxt(ag.metas)} color="var(--indigo)" pct={ag.metas} />
            <Mini label="Acciones del grupo" value={pctTxt(ag.acciones)} color="var(--terra)" pct={ag.acciones} />
            <Mini label="Evaluación promedio" value={ag.evalExt == null ? "—" : `${ag.evalExt.toFixed(1)} / 5`} color="var(--gold)" pct={ag.evalExt == null ? null : (ag.evalExt / 5) * 100} />
          </div>
          <Distribution dist={ag.dist} />
        </div>
      </section>

      <div className="grid g2">
        <section className="card">
          <div className="card-head"><h3><Trophy size={17} style={{ verticalAlign: -2 }} /> Ranking del grupo</h3><span className="sub">por índice PHVA</span></div>
          {people.map((x, i) => (
            <div key={x.id} className="rank">
              <span className="pos">{x.indice == null ? "·" : i + 1}</span>
              <Avatar user={x.u} size={36} />
              <div className="grow">
                <div className="row between"><span className="strong">{x.u?.Nombre || "Usuario"}</span><span className="mono strong">{pctTxt(x.indice)}</span></div>
                <Bar pct={x.indice} color={SEMAFORO[semaforo(x.indice)].color} h={6} />
                <div className="muted tiny" style={{ marginTop: 3 }}>{x.plans} plan(es){x.evalExt != null && <> · <Stars value={x.evalExt} size={11} /></>}</div>
              </div>
            </div>
          ))}
        </section>
        <section className="card">
          <div className="card-head"><h3>Matriz por gestión</h3><span className="sub">índice de cada persona</span></div>
          <div style={{ overflowX: "auto" }}>
            <table className="matrix">
              <thead><tr><th>Persona</th>{GESTIONES.map((ge) => <th key={ge.id} style={{ color: ge.color }}>{ge.label.split(" ")[0]}</th>)}</tr></thead>
              <tbody>
                {people.map((x) => (
                  <tr key={x.id}>
                    <td><div className="who"><Avatar user={x.u} size={24} />{x.u?.Nombre?.split(" ")[0]}</div></td>
                    {GESTIONES.map((ge) => {
                      const v = x.byG[ge.id];
                      const s = SEMAFORO[semaforo(v)];
                      return <td key={ge.id}><div className="cell" style={{ background: v === undefined ? "rgba(29,35,64,.04)" : s.bg, color: v === undefined ? "var(--faint)" : s.color }} title={v === undefined ? "Sin plan en esta gestión" : `${s.label}: ${Math.round(v)}%`}>{v === undefined ? "·" : `${Math.round(v)}%`}</div></td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted tiny" style={{ marginTop: 8 }}>Verde ≥ 90 % · Ámbar 70–89 % · Rojo &lt; 70 %. Pasa el cursor para ver el estado.</p>
        </section>
      </div>
      {scoped.length > 0 && <><div className="section-title">Planes del grupo</div><PlanGrid items={scoped} open={open} showOwner /></>}
    </>
  );
}
Group.propTypes = { items: PropTypes.array, groups: PropTypes.array, open: PropTypes.func };

function Distribution({ dist }) {
  const total = dist.reduce((a, d) => a + d.n, 0) || 1;
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="dist">{dist.filter((d) => d.n).map((d) => <i key={d.k} style={{ width: `${(d.n / total) * 100}%`, background: SEMAFORO[d.k].color }} title={`${SEMAFORO[d.k].label}: ${d.n}`} />)}</div>
      <div className="legend">{dist.map((d) => <span key={d.k}><i style={{ background: SEMAFORO[d.k].color }} />{SEMAFORO[d.k].label} · {d.n}</span>)}</div>
    </div>
  );
}
Distribution.propTypes = { dist: PropTypes.array };

/* ---------------- Institucional ---------------- */
function Institutional({ items, open }) {
  const { data } = useApp();
  const ag = aggregate(items);
  const byG = GESTIONES.map((ge) => ({ ge, ...aggregate(items.filter((x) => x.p.Gestion === ge.id)), n: items.filter((x) => x.p.Gestion === ge.id).length }));
  const risky = items.flatMap((x) => x.s.metas.filter((m) => m.capped != null && m.capped < 70).map((m) => ({ ...m, plan: x.p }))).sort((a, b) => a.capped - b.capped).slice(0, 8);
  const late = items.flatMap((x) => x.s.acciones.filter((a) => a.Estado !== "hecha" && a.Fecha_Limite && a.Fecha_Limite < new Date().toISOString().slice(0, 10)).map((a) => ({ a, plan: x.p }))).slice(0, 8);
  return (
    <>
      <section className="phva-top glass">
        <PhvaWheel fases={ag.fases} indice={ag.indice} size={210} label="Colegio" />
        <div className="stack" style={{ gap: 16 }}>
          <div className="row wrap"><h2 className="display" style={{ fontSize: 28 }}>Tablero institucional</h2><Semaforo pct={ag.indice} /></div>
          <div className="gest-bars">
            {byG.map(({ ge, indice, n }) => (
              <div key={ge.id} className="gest-bar">
                <div className="top"><span><span className="chip dot" style={{ color: ge.color, background: "transparent", padding: 0 }}>{ge.label}</span> <span className="muted small">· {n} planes</span></span><span className="mono">{pctTxt(indice)}</span></div>
                <Bar pct={indice} color={ge.color} h={9} />
              </div>
            ))}
          </div>
          <Distribution dist={ag.dist} />
        </div>
      </section>
      <div className="grid g2">
        <section className="card">
          <div className="card-head"><h3><AlertTriangle size={17} style={{ verticalAlign: -2, color: "var(--bad)" }} /> Metas en estado crítico</h3></div>
          {!risky.length ? <Empty icon={<TrendingUp />} title="Ninguna meta en rojo" text="Todas las metas medidas están por encima del 70 %." /> : risky.map((m) => (
            <button key={m.meta.Id} className="list-item" style={{ width: "100%", textAlign: "left" }} onClick={() => open(m.plan.Id)}>
              <Avatar user={userById(data, m.plan.Owner_Id)} size={30} />
              <div className="grow"><div className="strong ellipsis">{m.meta.Indicador || m.meta.Meta}</div><div className="muted small ellipsis">{m.plan.Titulo}</div></div>
              <Semaforo pct={m.capped} />
            </button>
          ))}
        </section>
        <section className="card">
          <div className="card-head"><h3><CalendarX2 size={17} style={{ verticalAlign: -2, color: "var(--warn)" }} /> Acciones vencidas</h3></div>
          {!late.length ? <Empty icon={<CalendarX2 />} title="Sin acciones vencidas" text="El equipo va al día con su plan de acción." /> : late.map(({ a, plan }) => (
            <button key={a.Id} className="list-item" style={{ width: "100%", textAlign: "left" }} onClick={() => open(plan.Id)}>
              <span className="fase-letter" style={{ width: 30, height: 30, fontSize: 15, background: FASES.find((f) => f.id === a.Fase)?.color }}>{a.Fase}</span>
              <div className="grow"><div className="strong ellipsis">{a.Descripcion}</div><div className="muted small ellipsis">{plan.Titulo} · {userById(data, a.Responsable_Id || plan.Owner_Id)?.Nombre}</div></div>
              <span className="due late small">{a.Fecha_Limite}</span>
            </button>
          ))}
        </section>
      </div>
      <div className="section-title">Todos los planes</div>
      <PlanGrid items={items} open={open} showOwner />
    </>
  );
}
Institutional.propTypes = { items: PropTypes.array, open: PropTypes.func };
