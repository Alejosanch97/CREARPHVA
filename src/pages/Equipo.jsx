import { useState } from "react";
import PropTypes from "prop-types";
import { useNavigate } from "react-router-dom";
import { UserPlus, UsersRound, Plus, MessageCircle, Pencil, Search, Crown } from "lucide-react";
import PageHead from "../components/PageHead";
import { useApp, isAdmin, userById } from "../lib/store";
import { Avatar, AvatarStack, Empty, Field, Seg, Sheet, Swatches, toast } from "../components/ui";
import { GroupSheet } from "./Mensajes";
import { GESTIONES, gestion, SWATCHES } from "../config";
import { dmId, list, norm, timeAgo } from "../lib/util";

const ROLES = [
  { id: "admin", label: "Administrador", hint: "Rectoría / vicerrectoría: ve y evalúa todo, gestiona usuarios" },
  { id: "lider", label: "Líder", hint: "Coordinación: ve y evalúa el PHVA de sus grupos" },
  { id: "miembro", label: "Miembro", hint: "Administrativo: su PHVA, tareas, cronograma y mensajes" },
];

export default function Equipo() {
  const { data, me } = useApp();
  const nav = useNavigate();
  const [tab, setTab] = useState("people");
  const [q, setQ] = useState("");
  const [userSheet, setUserSheet] = useState(null);
  const [group, setGroup] = useState(null);
  const admin = isAdmin(me);
  const people = data.users.filter((u) => norm(`${u.Nombre} ${u.Cargo} ${u.Email}`).includes(norm(q)));

  return (
    <div className="page">
      <PageHead eyebrow="Personas y grupos" title="Equipo" actions={
        tab === "people" ? (admin && <button className="btn primary" onClick={() => setUserSheet({ Rol: "miembro", Color: SWATCHES[0], Activo: true })}><UserPlus size={16} /> <span>Persona</span></button>)
          : <button className="btn primary" onClick={() => setGroup("new")}><Plus size={16} /> <span>Grupo</span></button>
      } />
      <div className="row wrap between">
        <Seg value={tab} onChange={setTab} options={[{ id: "people", label: "Personas", count: data.users.length }, { id: "groups", label: "Grupos", count: data.grupos.length }]} />
        {tab === "people" && <label className="search-mini" style={{ width: 260 }}><Search size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre o cargo…" /></label>}
      </div>

      {tab === "people" ? (
        <section className="card">
          {GESTIONES.concat([{ id: "", label: "Sin gestión asignada", color: "#8a8fa3" }]).map((g) => {
            const arr = people.filter((u) => (u.Gestion || "") === g.id);
            if (!arr.length) return null;
            return (
              <div key={g.id || "none"}>
                <div className="section-title"><span className="chip dot" style={{ color: g.color, background: "transparent", padding: 0 }}>{g.label}</span> · {arr.length}</div>
                {arr.map((u) => (
                  <div key={u.User_Id} className="user-row">
                    <Avatar user={u} size={40} />
                    <div className="grow">
                      <div className="row" style={{ gap: 8 }}><span className="strong">{u.Nombre}</span><span className={`role-pill ${u.Rol}`}>{u.Rol}</span></div>
                      <div className="muted small ellipsis">{u.Cargo || "—"} · {u.Email}{u.Ultimo_Login ? ` · activo hace ${timeAgo(u.Ultimo_Login)}` : ""}</div>
                    </div>
                    {u.User_Id !== me.User_Id && <button className="icon-btn" title="Mensaje" onClick={() => nav(`/app/mensajes?c=${encodeURIComponent(dmId(me.User_Id, u.User_Id))}`)}><MessageCircle size={17} /></button>}
                    {admin && <button className="icon-btn" title="Editar" onClick={() => setUserSheet(u)}><Pencil size={16} /></button>}
                  </div>
                ))}
              </div>
            );
          })}
          {!admin && <p className="muted small" style={{ marginTop: 10 }}>Solo un administrador puede agregar o editar personas.</p>}
        </section>
      ) : !data.grupos.length ? (
        <div className="card"><Empty icon={<UsersRound />} title="Sin grupos" text="Los grupos sirven para chatear, compartir tableros, publicar actividades y evaluar el PHVA en equipo." action={<button className="btn primary" onClick={() => setGroup("new")}><Plus size={16} /> Crear grupo</button>} /></div>
      ) : (
        <div className="proj-grid">
          {data.grupos.map((g) => {
            const mem = [...new Set([...list(g.Miembros), ...list(g.Admins)])];
            const inside = mem.includes(me.User_Id);
            return (
              <div key={g.Id} className="proj-card glass">
                <span className="stripe" style={{ background: g.Color || "var(--indigo)" }} />
                <div className="row"><span className="group-av" style={{ width: 46, height: 46, background: g.Color || "var(--indigo)" }}>{g.Emoji || "👥"}</span><div className="grow"><h4>{g.Nombre}</h4><p className="muted small">{g.Descripcion || `${mem.length} miembros`}</p></div></div>
                <div className="row between">
                  <AvatarStack users={mem.map((id) => userById(data, id))} max={6} />
                  <span className="muted small row" style={{ gap: 4 }}><Crown size={12} color="var(--gold)" />{list(g.Admins).map((id) => userById(data, id)?.Nombre?.split(" ")[0]).join(", ")}</span>
                </div>
                <div className="row">
                  {inside && <button className="btn soft sm" onClick={() => nav(`/app/mensajes?c=${encodeURIComponent(`g:${g.Id}`)}`)}><MessageCircle size={14} /> Chat</button>}
                  <button className="btn ghost sm" onClick={() => setGroup(g)}>Ver detalles</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {userSheet && <UserSheet user={userSheet} onClose={() => setUserSheet(null)} />}
      {group && <GroupSheet group={group === "new" ? undefined : group} onClose={() => setGroup(null)} onCreated={() => {}} />}
    </div>
  );
}

function UserSheet({ user, onClose }) {
  const { mutate } = useApp();
  const isNew = !user.User_Id;
  const [d, setD] = useState({ ...user, Password: "" });
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const submit = () => {
    if (!d.Nombre?.trim() || !d.Email?.trim()) return toast("Nombre y correo son obligatorios.", "error");
    if (isNew && (d.Password || "").length < 6) return toast("Contraseña temporal de mínimo 6 caracteres.", "error");
    const row = { ...d, Email: d.Email.trim().toLowerCase(), User_Id: d.User_Id || `U${Date.now().toString(36).toUpperCase()}` };
    const { Password, ...pub } = row;
    mutate("user_save", { user: row }, {
      apply: (x) => ({ ...x, users: isNew ? [...x.users, pub] : x.users.map((u) => (u.User_Id === row.User_Id ? { ...u, ...pub } : u)) }),
      okMsg: isNew ? `Usuario creado. Comparte la contraseña temporal${Password ? `: ${Password}` : ""}` : "Usuario actualizado",
      queue: false,
    }).catch(() => {});
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={isNew ? "Nueva persona" : d.Nombre} subtitle={isNew ? "Podrá entrar con su correo y la contraseña temporal." : d.Email}
      footer={<><button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={submit}>{isNew ? "Crear" : "Guardar"}</button></>}>
      <div className="form">
        <Field label="Nombre completo"><input value={d.Nombre || ""} onChange={(e) => set("Nombre", e.target.value)} autoFocus={isNew} /></Field>
        <Field label="Correo"><input type="email" value={d.Email || ""} onChange={(e) => set("Email", e.target.value)} /></Field>
        <Field label="Cargo"><input value={d.Cargo || ""} onChange={(e) => set("Cargo", e.target.value)} placeholder="Coordinación académica, Secretaría…" /></Field>
        <Field label="Gestión">
          <select value={d.Gestion || ""} onChange={(e) => set("Gestion", e.target.value)}><option value="">—</option>{GESTIONES.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</select>
        </Field>
        <Field label="Rol" full hint={ROLES.find((r) => r.id === d.Rol)?.hint}>
          <Seg value={d.Rol || "miembro"} onChange={(v) => set("Rol", v)} options={ROLES.map((r) => ({ id: r.id, label: r.label }))} />
        </Field>
        <Field label={isNew ? "Contraseña temporal" : "Nueva contraseña (opcional)"} hint={isNew ? "Pídele que la cambie en Ajustes" : "Déjala vacía para no cambiarla"}><input value={d.Password} onChange={(e) => set("Password", e.target.value)} /></Field>
        <Field label="Color"><Swatches colors={SWATCHES} value={d.Color} onChange={(c) => set("Color", c)} /></Field>
        {!isNew && <label className="check field full"><input type="checkbox" checked={d.Activo !== false} onChange={(e) => set("Activo", e.target.checked)} /> Usuario activo (si lo desactivas no puede entrar)</label>}
        <p className="muted tiny field full">Gestión actual: {gestion(d.Gestion).label}</p>
      </div>
    </Sheet>
  );
}
UserSheet.propTypes = { user: PropTypes.object, onClose: PropTypes.func };
