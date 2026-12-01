import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { apiPost, getSession, setSession, NOT_CONFIGURED } from "../lib/api";
import { Logo } from "../components/ui";
import { SCHOOL } from "../config";

const PHASES = [
  { id: "P", label: "Planear", color: "#7f9be0", text: "Objetivos, metas e indicadores de cada proceso para el año." },
  { id: "H", label: "Hacer", color: "#ec9a74", text: "Tableros Scrum, sprints y tareas compartidas con el equipo." },
  { id: "V", label: "Verificar", color: "#5fc7b6", text: "Mediciones por periodo, semáforo y cumplimiento en tiempo real." },
  { id: "A", label: "Actuar", color: "#c89be0", text: "Evaluación personal y grupal para ajustar y mejorar." },
];

export default function Login() {
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [step, setStep] = useState(0);

  useEffect(() => { if (getSession()?.token) nav("/app", { replace: true }); }, [nav]);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => (s + 1) % 4), 3200);
    return () => clearInterval(id);
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const r = await apiPost("login", { email, password, token: "" });
      setSession({ token: r.token, user: r.user });
      nav("/app", { replace: true });
    } catch (e2) {
      setErr(e2.message);
    } finally { setBusy(false); }
  };

  const ph = PHASES[step];
  return (
    <div className="auth">
      {/* ---------- panel institucional ---------- */}
      <section className="auth-art">
        <div className="auth-grid" aria-hidden="true" />
        <div className="auth-orbit" aria-hidden="true"><i /><i /><i /></div>

        <header className="auth-brand rise" style={{ "--d": 0 }}>
          <span className="auth-logo"><Logo size={44} /></span>
          <div><strong>CREAR PHVA</strong><small>{SCHOOL}</small></div>
        </header>

        <div className="auth-copy">
          <span className="mono-tag rise" style={{ "--d": 1 }}><i />Nuevo proceso institucional · 2027</span>
          <h1 className="rise" style={{ "--d": 2 }}>Gestión con<br /><em>propósito.</em></h1>
          <p className="rise" style={{ "--d": 3 }}>Tareas, cronograma, mensajes del equipo y el ciclo de mejora continua del colegio, en un solo lugar.</p>

          <div className="phva-stepper rise" style={{ "--d": 4 }}>
            <div className="steps" role="tablist">
              {PHASES.map((p, i) => (
                <button key={p.id} role="tab" aria-selected={i === step} className={i === step ? "on" : i < step ? "past" : ""} style={{ "--c": p.color }} onClick={() => setStep(i)}>
                  {p.id}
                  {i === step && <span className="fill" key={`f${step}`} />}
                </button>
              ))}
            </div>
            <div className="step-copy" key={step}>
              <b style={{ color: ph.color }}>{ph.label}</b>
              <p>{ph.text}</p>
            </div>
          </div>
        </div>

        <footer className="auth-stats rise" style={{ "--d": 5 }}>
          <div><b>4</b><span>Fases PHVA</span></div>
          <div><b>4</b><span>Gestiones</span></div>
          <div><b>100%</b><span>Medible</span></div>
        </footer>
      </section>

      {/* ---------- formulario ---------- */}
      <section className="auth-side">
        <div className="auth-card rise" style={{ "--d": 2 }}>
          <span className="mono-tag dark"><i />Acceso al sistema</span>
          <h2>Bienvenido de nuevo</h2>
          <p className="muted">Entra con tu correo institucional.</p>

          <form onSubmit={submit}>
            {sp.get("expired") && <div className="alert info">Tu sesión venció. Vuelve a entrar.</div>}
            {NOT_CONFIGURED && <div className="alert">Falta VITE_SCRIPT_URL en el archivo .env (o en Vercel).</div>}
            <label className="auth-field">
              <span>Correo</span>
              <div className="auth-input"><Mail size={17} /><input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nombre@crear.edu.co" required /></div>
            </label>
            <label className="auth-field">
              <span>Contraseña</span>
              <div className="auth-input">
                <Lock size={17} />
                <input type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
                <button type="button" className="eye" onClick={() => setShow((s) => !s)} aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>
              </div>
            </label>
            {err && <div className="alert">{err}</div>}
            <button className="auth-btn" disabled={busy}>
              {busy ? <Loader2 className="spin" size={18} /> : <>Entrar al sistema <ArrowRight size={18} className="arrow" /></>}
            </button>
          </form>
          <div className="auth-foot"><span>Acceso privado</span><span>v1.0</span></div>
        </div>
      </section>
    </div>
  );
}
