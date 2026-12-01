import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BellRing, KeyRound, LogOut, RefreshCw, Send, Smartphone, UserRound } from "lucide-react";
import PageHead from "../components/PageHead";
import { useApp } from "../lib/store";
import { apiPost, clearSession } from "../lib/api";
import { enableNotifications, ensureSubscribed, isIOS, isStandalone, permission, pushSupported, testSelf, device } from "../lib/push";
import { Avatar, Field, Swatches, SyncBadge, toast } from "../components/ui";
import { SCHOOL, SWATCHES } from "../config";

export default function Ajustes() {
  const { me, mutate, load } = useApp();
  const nav = useNavigate();
  const [p, setP] = useState({ Nombre: me?.Nombre || "", Cargo: me?.Cargo || "", Color: me?.Color || SWATCHES[0] });
  const [pw, setPw] = useState({ old: "", nueva: "", rep: "" });
  const [perm, setPerm] = useState(permission());
  const [pushMsg, setPushMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const saveProfile = () => {
    if (!p.Nombre.trim()) return toast("Escribe tu nombre.", "error");
    mutate("profile_save", { profile: p }, {
      apply: (d) => ({ ...d, me: { ...d.me, ...p }, users: d.users.map((u) => (u.User_Id === me.User_Id ? { ...u, ...p } : u)) }),
      okMsg: "Perfil actualizado",
    }).catch(() => {});
  };
  const changePw = async () => {
    if (pw.nueva.length < 6) return toast("La nueva contraseña debe tener al menos 6 caracteres.", "error");
    if (pw.nueva !== pw.rep) return toast("Las contraseñas no coinciden.", "error");
    setBusy(true);
    try { await apiPost("password_change", { old: pw.old, nueva: pw.nueva }); toast("Contraseña actualizada 🔒", "ok"); setPw({ old: "", nueva: "", rep: "" }); }
    catch (e) { toast(e.message, "error"); } finally { setBusy(false); }
  };
  const logout = () => { clearSession(); nav("/", { replace: true }); };

  return (
    <div className="page">
      <PageHead eyebrow={SCHOOL} title="Ajustes" />
      <div className="grid g2">
        <section className="card">
          <div className="card-head"><h3><UserRound size={17} style={{ verticalAlign: -2 }} /> Mi perfil</h3></div>
          <div className="row" style={{ marginBottom: 14 }}><Avatar user={{ ...me, ...p }} size={56} /><div><div className="strong">{me?.Email}</div><div className="muted small">Rol: {me?.Rol}</div></div></div>
          <div className="form">
            <Field label="Nombre"><input value={p.Nombre} onChange={(e) => setP({ ...p, Nombre: e.target.value })} /></Field>
            <Field label="Cargo"><input value={p.Cargo} onChange={(e) => setP({ ...p, Cargo: e.target.value })} /></Field>
            <Field label="Mi color" full><Swatches colors={SWATCHES} value={p.Color} onChange={(c) => setP({ ...p, Color: c })} /></Field>
          </div>
          <div className="row" style={{ marginTop: 14 }}><button className="btn primary" onClick={saveProfile}>Guardar perfil</button></div>
        </section>

        <section className="card">
          <div className="card-head"><h3><BellRing size={17} style={{ verticalAlign: -2 }} /> Notificaciones push</h3><span className="sub">{device()}</span></div>
          <p className="muted small">Te avisamos de mensajes, tareas asignadas, actividades nuevas y evaluaciones de tu PHVA, aunque la app esté cerrada.</p>
          {isIOS() && !isStandalone() && (
            <div className="alert info" style={{ marginTop: 12 }}><Smartphone size={14} style={{ verticalAlign: -2 }} /> En iPad/iPhone: toca <b>Compartir → Agregar a pantalla de inicio</b>, abre CREAR PHVA desde ese ícono y vuelve aquí para activar.</div>
          )}
          <div className="stack" style={{ marginTop: 14 }}>
            <div className="row between"><span className="small">Estado</span><span className="chip">{!pushSupported() ? "No compatible" : perm === "granted" ? "Permitidas ✓" : perm === "denied" ? "Bloqueadas" : "Sin activar"}</span></div>
            <div className="row wrap">
              {perm !== "granted" ? (
                <button className="btn primary" onClick={async () => { const r = await enableNotifications(); setPerm(permission()); setPushMsg(r.reason || ""); }}><BellRing size={15} /> Activar notificaciones</button>
              ) : (
                <>
                  <button className="btn primary" onClick={async () => { setPushMsg("Conectando…"); const r = await testSelf(() => setPushMsg("Enviando… minimiza la app")); setPushMsg(r.reason); }}><Send size={15} /> Enviarme una prueba</button>
                  <button className="btn soft" onClick={async () => { const r = await ensureSubscribed({ force: true }); setPushMsg(r.reason); }}><RefreshCw size={15} /> Reconectar</button>
                </>
              )}
            </div>
            {pushMsg && <div className="alert info">{pushMsg}</div>}
            {perm === "denied" && <p className="muted tiny">Actívalas en Ajustes del sistema → Notificaciones → (Safari / Chrome / CREAR PHVA).</p>}
          </div>
        </section>

        <section className="card">
          <div className="card-head"><h3><KeyRound size={17} style={{ verticalAlign: -2 }} /> Contraseña</h3></div>
          <div className="form">
            <Field label="Actual" full><input type="password" value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} autoComplete="current-password" /></Field>
            <Field label="Nueva"><input type="password" value={pw.nueva} onChange={(e) => setPw({ ...pw, nueva: e.target.value })} autoComplete="new-password" /></Field>
            <Field label="Repite la nueva"><input type="password" value={pw.rep} onChange={(e) => setPw({ ...pw, rep: e.target.value })} autoComplete="new-password" /></Field>
          </div>
          <div className="row" style={{ marginTop: 14 }}><button className="btn primary" disabled={busy} onClick={changePw}>Cambiar contraseña</button></div>
        </section>

        <section className="card">
          <div className="card-head"><h3><RefreshCw size={17} style={{ verticalAlign: -2 }} /> Sincronización</h3><SyncBadge /></div>
          <p className="muted small">Todo lo que haces se ve al instante y se guarda en la base de datos en segundo plano. Si te quedas sin internet, los cambios esperan en este equipo y se suben solos.</p>
          <div className="row wrap" style={{ marginTop: 14 }}>
            <button className="btn soft" onClick={() => load().then(() => toast("Datos actualizados", "ok"))}><RefreshCw size={15} /> Actualizar ahora</button>
            <button className="btn danger" onClick={logout}><LogOut size={15} /> Cerrar sesión</button>
          </div>
          <p className="muted tiny" style={{ marginTop: 14 }}>Mac (Safari): Archivo → Agregar al Dock · Chrome: ⋮ → Instalar CREAR PHVA.</p>
        </section>
      </div>
    </div>
  );
}
