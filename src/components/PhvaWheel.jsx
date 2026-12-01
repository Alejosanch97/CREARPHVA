import PropTypes from "prop-types";
import { FASES } from "../lib/phva";

/** Rueda PHVA: cada cuadrante se llena según el % de acciones hechas de esa fase */
export default function PhvaWheel({ fases, indice, size = 200, label = "Índice" }) {
  const c = size / 2, r = size * 0.39, sw = size * 0.12;
  const gap = 5;
  const pt = (deg, rad = r) => { const a = ((deg - 90) * Math.PI) / 180; return [c + rad * Math.cos(a), c + rad * Math.sin(a)]; };
  const arc = (a0, a1) => {
    const [x0, y0] = pt(a0), [x1, y1] = pt(a1);
    return `M${x0},${y0} A${r},${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1},${y1}`;
  };
  return (
    <div className="phva-wheel" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Avance por fase PHVA">
        {FASES.map((f, i) => {
          const a0 = i * 90 + gap, a1 = (i + 1) * 90 - gap;
          const p = fases?.[f.id]?.pct;
          const a2 = a0 + ((a1 - a0) * Math.max(0, Math.min(100, p || 0))) / 100;
          const [lx, ly] = pt((a0 + a1) / 2, r - sw * 0.98);
          return (
            <g key={f.id}>
              <path d={arc(a0, a1)} stroke={f.color} strokeOpacity="0.16" strokeWidth={sw} fill="none" strokeLinecap="round" />
              {p > 0 && <path d={arc(a0, a2)} stroke={f.color} strokeWidth={sw} fill="none" strokeLinecap="round" />}
              <path d={arc(a0, a1)} stroke="transparent" strokeWidth={sw + 6} fill="none"><title>{`${f.label}: ${p == null ? "sin acciones" : `${Math.round(p)}%`}`}</title></path>
              <text x={lx} y={ly} textAnchor="middle" dominantBaseline="central" fontFamily="Fraunces, serif" fontWeight="700" fontSize={size * 0.062} fill={f.color}>{f.id}</text>
            </g>
          );
        })}
      </svg>
      <div className="center" style={{ inset: size * 0.3 }}>
        <div><strong style={{ fontSize: size * 0.15 }}>{indice == null ? "—" : `${Math.round(indice)}%`}</strong><small>{label}</small></div>
      </div>
    </div>
  );
}
PhvaWheel.propTypes = { fases: PropTypes.object, indice: PropTypes.number, size: PropTypes.number, label: PropTypes.string };
