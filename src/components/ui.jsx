import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import PropTypes from "prop-types";
import { createPortal } from "react-dom";
import { Check, CloudOff, CloudUpload, Loader2, AlertTriangle, Sparkles, X, Info, MessageCircle, Search, CircleDot, CircleAlert, CircleCheck, CircleMinus } from "lucide-react";
import { useSync } from "../lib/sync";
import { initials, norm } from "../lib/util";
import { LOGO_LOCAL, LOGO_REMOTE, SCHOOL } from "../config";
import { SEMAFORO, semaforo } from "../lib/phva";

/* ---------------- Badge de sincronización ---------------- */
export function SyncBadge({ compact = false }) {
  const s = useSync();
  let cls = "ok", icon = <Check size={13} strokeWidth={3} />, label = "Sincronizado";
  if (!s.online) { cls = "off"; icon = <CloudOff size={13} />; label = s.queued ? `Sin señal · ${s.queued} en cola` : "Sin conexión"; }
  else if (s.pending > 0) { cls = "saving"; icon = <Loader2 size={13} className="spin" />; label = "Guardando…"; }
  else if (s.queued > 0) { cls = "saving"; icon = <CloudUpload size={13} />; label = `${s.queued} por subir`; }
  else if (s.error) { cls = "err"; icon = <AlertTriangle size={13} />; label = "Revisar"; }
  return (
    <span className={`sync-badge ${cls} ${compact ? "compact" : ""}`} title={s.error || label} role="status" aria-live="polite">
      <i className="dot" />{icon}{!compact && <span>{label}</span>}
    </span>
  );
}
SyncBadge.propTypes = { compact: PropTypes.bool };

/* ---------------- Toasts ---------------- */
let toasts = [];
const tSubs = new Set();
const tEmit = () => tSubs.forEach((f) => f());
export function toast(msg, type = "ok", ms = 3400) {
  const id = Math.random().toString(36).slice(2);
  toasts = [...toasts, { id, msg, type }].slice(-3);
  tEmit();
  setTimeout(() => { toasts = toasts.filter((t) => t.id !== id); tEmit(); }, ms);
}
export function Toaster() {
  const items = useSyncExternalStore((f) => { tSubs.add(f); return () => tSubs.delete(f); }, () => toasts);
  const icons = { error: <AlertTriangle size={16} />, gold: <Sparkles size={16} />, info: <Info size={16} />, msg: <MessageCircle size={16} />, ok: <Check size={16} /> };
  return (
    <div className="toaster" aria-live="polite">
      {items.map((t) => <div key={t.id} className={`toast ${t.type}`}>{icons[t.type] || icons.ok}<span>{t.msg}</span></div>)}
    </div>
  );
}

/* ---------------- Modal / hoja ---------------- */
export function Sheet({ open, onClose, title, subtitle, children, footer, wide = false }) {
  const [show, setShow] = useState(open);
  useEffect(() => {
    if (open) setShow(true);
    else { const t = setTimeout(() => setShow(false), 220); return () => clearTimeout(t); }
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape") onClose?.(); };
    window.addEventListener("keydown", onKey);
    document.body.classList.add("no-scroll");
    return () => { window.removeEventListener("keydown", onKey); document.body.classList.remove("no-scroll"); };
  }, [open, onClose]);
  if (!show) return null;
  return createPortal(
    <div className={`sheet-wrap ${open ? "in" : "out"}`} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={`sheet glass-strong ${wide ? "wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="sheet-head">
          <div>
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar"><X size={18} /></button>
        </header>
        <div className="sheet-body">{children}</div>
        {footer && <footer className="sheet-foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
Sheet.propTypes = { open: PropTypes.bool, onClose: PropTypes.func, title: PropTypes.node, subtitle: PropTypes.node, children: PropTypes.node, footer: PropTypes.node, wide: PropTypes.bool };

/* ---------------- Logo ---------------- */
export function Logo({ size = 40 }) {
  const [src, setSrc] = useState(LOGO_LOCAL);
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="logo-fallback" style={{ width: size, height: size }}>C</span>;
  return (
    <img className="logo-img" src={src} alt={SCHOOL} width={size} height={size} style={{ width: size, height: size }}
      onError={() => (src === LOGO_LOCAL ? setSrc(LOGO_REMOTE) : setFailed(true))} />
  );
}
Logo.propTypes = { size: PropTypes.number };

/* ---------------- Personas ---------------- */
export function Avatar({ user, size = 32, ring = false }) {
  const color = user?.Color || "#3b5ba5";
  return (
    <span className={`avatar ${ring ? "ring" : ""}`} title={user?.Nombre} style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(140deg, ${color}, ${color}cc)` }}>
      {initials(user?.Nombre)}
    </span>
  );
}
Avatar.propTypes = { user: PropTypes.object, size: PropTypes.number, ring: PropTypes.bool };

export function AvatarStack({ users = [], size = 26, max = 4 }) {
  const shown = users.filter(Boolean).slice(0, max);
  const extra = users.filter(Boolean).length - shown.length;
  return (
    <span className="avatar-stack">
      {shown.map((u) => <Avatar key={u.User_Id} user={u} size={size} ring />)}
      {extra > 0 && <span className="avatar more" style={{ width: size, height: size, fontSize: size * 0.36 }}>+{extra}</span>}
    </span>
  );
}
AvatarStack.propTypes = { users: PropTypes.array, size: PropTypes.number, max: PropTypes.number };

/** selector múltiple de personas */
export function PeoplePicker({ users, value = [], onChange, single = false, exclude = [] }) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => users.filter((u) => !exclude.includes(u.User_Id) && norm(`${u.Nombre} ${u.Cargo}`).includes(norm(q))), [users, q, exclude]);
  const toggle = (id) => {
    if (single) return onChange(value[0] === id ? [] : [id]);
    onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  };
  return (
    <div className="people-picker">
      <label className="search-mini"><Search size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar persona…" /></label>
      <div className="people-list">
        {shown.map((u) => (
          <button type="button" key={u.User_Id} className={`person-chip ${value.includes(u.User_Id) ? "on" : ""}`} onClick={() => toggle(u.User_Id)}>
            <Avatar user={u} size={24} />
            <span>{u.Nombre}</span>
            {value.includes(u.User_Id) && <Check size={14} />}
          </button>
        ))}
        {!shown.length && <p className="muted small">Nadie coincide.</p>}
      </div>
    </div>
  );
}
PeoplePicker.propTypes = { users: PropTypes.array, value: PropTypes.array, onChange: PropTypes.func, single: PropTypes.bool, exclude: PropTypes.array };

/* ---------------- Controles ---------------- */
export function Seg({ options, value, onChange, small = false }) {
  return (
    <div className={`seg ${small ? "small" : ""}`} role="tablist">
      {options.map((o) => (
        <button key={o.id} type="button" role="tab" aria-selected={value === o.id} className={value === o.id ? "on" : ""} onClick={() => onChange(o.id)}>
          {o.icon}{o.label}{o.count ? <b>{o.count}</b> : null}
        </button>
      ))}
    </div>
  );
}
Seg.propTypes = { options: PropTypes.array, value: PropTypes.string, onChange: PropTypes.func, small: PropTypes.bool };

export function Field({ label, hint, children, full = false }) {
  return (
    <label className={`field ${full ? "full" : ""}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  );
}
Field.propTypes = { label: PropTypes.node, hint: PropTypes.node, children: PropTypes.node, full: PropTypes.bool };

export function Swatches({ colors, value, onChange }) {
  return (
    <div className="swatches">
      {colors.map((c) => <button type="button" key={c} className={value === c ? "on" : ""} style={{ background: c }} onClick={() => onChange(c)} aria-label={c} />)}
    </div>
  );
}
Swatches.propTypes = { colors: PropTypes.array, value: PropTypes.string, onChange: PropTypes.func };

export function Empty({ icon, title, text, action }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <h4>{title}</h4>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}
Empty.propTypes = { icon: PropTypes.node, title: PropTypes.node, text: PropTypes.node, action: PropTypes.node };

/* ---------------- Datos ---------------- */
/** anillo de progreso con número al centro */
export function Ring({ pct, size = 92, stroke = 9, color = "var(--ink)", label, sub }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const v = pct == null ? 0 : Math.max(0, Math.min(100, pct));
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${(v / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dasharray .6s cubic-bezier(.2,.8,.2,1)" }} />
      </svg>
      <div className="ring-txt">
        <strong style={{ fontSize: size * 0.24 }}>{label ?? (pct == null ? "—" : `${Math.round(pct)}%`)}</strong>
        {sub && <small>{sub}</small>}
      </div>
    </div>
  );
}
Ring.propTypes = { pct: PropTypes.number, size: PropTypes.number, stroke: PropTypes.number, color: PropTypes.string, label: PropTypes.node, sub: PropTypes.node };

/** barra de progreso */
export function Bar({ pct, color = "var(--ink)", h = 8 }) {
  const v = pct == null ? 0 : Math.max(0, Math.min(100, pct));
  return <div className="bar" style={{ height: h }}><i style={{ width: `${v}%`, background: color }} /></div>;
}
Bar.propTypes = { pct: PropTypes.number, color: PropTypes.string, h: PropTypes.number };

/** semáforo con ícono + texto (nunca solo color) */
export function Semaforo({ pct, compact = false }) {
  const k = semaforo(pct);
  const s = SEMAFORO[k];
  const Icon = { good: CircleCheck, warn: CircleAlert, bad: CircleMinus, none: CircleDot }[k];
  return (
    <span className="semaforo" style={{ color: s.color, background: s.bg }} title={s.label}>
      <Icon size={13} />{!compact && s.label}
    </span>
  );
}
Semaforo.propTypes = { pct: PropTypes.number, compact: PropTypes.bool };

/** mini serie con tooltip nativo por punto */
export function Sparkline({ points, w = 120, h = 34, color = "var(--ink)", target }) {
  const ref = useRef(null);
  if (!points.length) return <span className="muted small">Sin datos</span>;
  const vals = points.map((p) => p.v);
  const all = target != null ? [...vals, target] : vals;
  const min = Math.min(...all), max = Math.max(...all);
  const span = max - min || 1;
  const x = (i) => (points.length === 1 ? w / 2 : 4 + (i * (w - 8)) / (points.length - 1));
  const y = (v) => h - 4 - ((v - min) / span) * (h - 8);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.v)}`).join(" ");
  return (
    <svg ref={ref} width={w} height={h} className="spark" role="img" aria-label="Tendencia">
      {target != null && <line x1="0" x2={w} y1={y(target)} y2={y(target)} stroke="var(--line-strong)" strokeDasharray="3 3" />}
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(p.v)} r={i === points.length - 1 ? 3.5 : 2.5} fill={i === points.length - 1 ? color : "var(--surface)"} stroke={color} strokeWidth="1.5" />
          <circle cx={x(i)} cy={y(p.v)} r="9" fill="transparent"><title>{`${p.label}: ${p.txt ?? p.v}`}</title></circle>
        </g>
      ))}
    </svg>
  );
}
Sparkline.propTypes = { points: PropTypes.array, w: PropTypes.number, h: PropTypes.number, color: PropTypes.string, target: PropTypes.number };

export function Stars({ value = 0, onChange, size = 20 }) {
  return (
    <span className="stars" role={onChange ? "radiogroup" : undefined}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={!onChange} aria-label={`${n} de 5`} className={n <= Math.round(value) ? "on" : ""} onClick={() => onChange?.(n)} style={{ fontSize: size }}>★</button>
      ))}
    </span>
  );
}
Stars.propTypes = { value: PropTypes.number, onChange: PropTypes.func, size: PropTypes.number };

export const Spinner = () => <Loader2 className="spin" size={18} />;
