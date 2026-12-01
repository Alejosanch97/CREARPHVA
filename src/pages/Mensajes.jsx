import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { useSearchParams } from "react-router-dom";
import { Search, SquarePen, UsersRound, ArrowLeft, Send, Reply, X, Info, Check, CheckCheck, Clock3, AlertCircle, BellRing, Crown, LogOut, Trash2, UserPlus } from "lucide-react";
import PageHead from "../components/PageHead";
import { useApp, userById, isAdmin } from "../lib/store";
import { Avatar, Empty, Field, PeoplePicker, Sheet, Swatches, toast } from "../components/ui";
import { clock, dayKey, dmId, fmtLong, list, norm, timeAgo, today, firstName } from "../lib/util";
import { enableNotifications, permission, pushSupported } from "../lib/push";
import { SWATCHES } from "../config";

const EMOJIS = ["👥", "🏫", "📚", "💼", "🧮", "🌎", "🎓", "🛠️", "⚽", "🎨", "🧪", "💬"];

export default function Mensajes() {
  const { data, me, msgs, unread, setActiveChat, markRead } = useApp();
  const [sp, setSp] = useSearchParams();
  const chat = sp.get("c") || "";
  const [q, setQ] = useState("");
  const [picker, setPicker] = useState(null); // "dm" | "group"
  const [info, setInfo] = useState(false);
  const [perm, setPerm] = useState(permission());
  const myId = me.User_Id;

  useEffect(() => { setActiveChat(chat); return () => setActiveChat(""); }, [chat, setActiveChat]);

  const chats = useMemo(() => {
    const last = new Map();
    msgs.forEach((m) => last.set(m.Chat_Id, m));
    const out = [];
    data.grupos.filter((g) => list(g.Miembros).includes(myId) || list(g.Admins).includes(myId)).forEach((g) => {
      const id = `g:${g.Id}`;
      out.push({ id, name: g.Nombre, group: g, last: last.get(id), at: last.get(id)?.Creado || g.Creado });
    });
    last.forEach((m, id) => {
      if (!id.startsWith("d:")) return;
      const other = id.slice(2).split("|").find((x) => x !== myId) || myId;
      out.push({ id, name: userById(data, other)?.Nombre || "Usuario", user: userById(data, other), last: m, at: m.Creado });
    });
    if (chat.startsWith("d:") && !out.some((c) => c.id === chat)) {
      const other = chat.slice(2).split("|").find((x) => x !== myId);
      out.push({ id: chat, name: userById(data, other)?.Nombre || "Usuario", user: userById(data, other), at: new Date().toISOString() });
    }
    return out.filter((c) => norm(c.name).includes(norm(q))).sort((a, b) => new Date(b.at) - new Date(a.at));
  }, [msgs, data, myId, q, chat]);

  const current = chats.find((c) => c.id === chat) || (chat ? chats.find((c) => c.id === chat) : null);
  const open = (id) => setSp(id ? { c: id } : {});

  return (
    <div className="page">
      <PageHead eyebrow="Equipo CREAR" title="Mensajes" />
      {pushSupported() && perm === "default" && (
        <div className="card row wrap" style={{ padding: 14 }}>
          <BellRing size={20} color="var(--indigo)" />
          <span className="grow small"><b>Activa las notificaciones</b> para recibir mensajes aunque la app esté cerrada (Mac, iPad y celular).</span>
          <button className="btn primary sm" onClick={async () => { const r = await enableNotifications(); setPerm(permission()); toast(r.reason || (r.ok ? "Notificaciones activas ✓" : "No se pudo activar"), r.ok ? "ok" : "error"); }}>Activar</button>
        </div>
      )}
      <div className={`chat-shell ${current ? "has-room" : ""}`}>
        <section className="chat-list glass">
          <div className="chat-list-head">
            <div className="row">
              <label className="search-mini grow"><Search size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar chat…" /></label>
              <button className="icon-btn solid" title="Nuevo chat" onClick={() => setPicker("dm")}><SquarePen size={17} /></button>
              <button className="icon-btn solid" title="Nuevo grupo" onClick={() => setPicker("group")}><UsersRound size={17} /></button>
            </div>
          </div>
          <div className="chat-items">
            {!chats.length && <Empty icon={<SquarePen />} title="Empieza una conversación" text="Escribe a un compañero o crea un grupo con tu equipo." />}
            {chats.map((c) => (
              <button key={c.id} className={`chat-item ${c.id === chat ? "on" : ""}`} onClick={() => { open(c.id); markRead(c.id); }}>
                {c.group ? <span className="group-av" style={{ width: 44, height: 44, background: c.group.Color || "var(--indigo)" }}>{c.group.Emoji || "👥"}</span> : <Avatar user={c.user} size={44} />}
                <div className="txt">
                  <strong>{c.name}</strong>
                  <p>{c.last ? `${c.last.De_Id === myId ? "Tú: " : c.group ? `${firstName(userById(data, c.last.De_Id)?.Nombre)}: ` : ""}${c.last.Texto}` : "Sin mensajes aún"}</p>
                </div>
                <div className="side-meta">
                  {c.last && <span>{timeAgo(c.last.Creado)}</span>}
                  {unread[c.id] > 0 && <span className="unread">{unread[c.id]}</span>}
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="chat-room glass">
          {current ? <Room key={current.id} c={current} onBack={() => open("")} onInfo={() => setInfo(true)} /> : (
            <div style={{ margin: "auto" }}><Empty icon={<SquarePen />} title="Elige una conversación" text="Mensajes privados y grupos del equipo, sin usar el celular personal." /></div>
          )}
        </section>
      </div>

      {picker === "dm" && (
        <Sheet open onClose={() => setPicker(null)} title="Nuevo chat" subtitle="Elige con quién quieres hablar.">
          <PeoplePicker users={data.users} exclude={[myId]} value={[]} single onChange={(v) => { if (v[0]) { open(dmId(myId, v[0])); setPicker(null); } }} />
        </Sheet>
      )}
      {picker === "group" && <GroupSheet onClose={() => setPicker(null)} onCreated={(id) => open(`g:${id}`)} />}
      {info && current?.group && <GroupSheet group={current.group} onClose={() => setInfo(false)} onLeft={() => open("")} />}
    </div>
  );
}

function Room({ c, onBack, onInfo }) {
  const { data, me, msgs, send, retryMsg, markRead, loadOlder } = useApp();
  const [txt, setTxt] = useState("");
  const [reply, setReply] = useState(null);
  const [older, setOlder] = useState(false);
  const body = useRef(null);
  const ta = useRef(null);
  const myId = me.User_Id;
  const items = useMemo(() => msgs.filter((m) => m.Chat_Id === c.id), [msgs, c.id]);
  const members = c.group ? [...new Set([...list(c.group.Miembros), ...list(c.group.Admins)])] : [];

  useLayoutEffect(() => {
    const el = body.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [items.length]);
  useEffect(() => { markRead(c.id); }, [items.length, c.id, markRead]);

  const submit = () => {
    const t = txt.trim();
    if (!t) return;
    send(c.id, t, reply?.Id || "");
    setTxt(""); setReply(null);
    ta.current?.focus();
  };
  const more = async () => {
    setOlder(true);
    try { const n = await loadOlder(c.id); if (!n) toast("No hay mensajes más antiguos.", "info"); } catch (e) { toast(e.message, "error"); } finally { setOlder(false); }
  };

  let lastDay = "", lastFrom = "";
  return (
    <>
      <header className="room-head">
        <button className="icon-btn" onClick={onBack} aria-label="Volver"><ArrowLeft size={18} /></button>
        {c.group ? <span className="group-av" style={{ width: 40, height: 40, background: c.group.Color || "var(--indigo)" }}>{c.group.Emoji || "👥"}</span> : <Avatar user={c.user} size={40} />}
        <div className="grow">
          <strong className="ellipsis">{c.name}</strong>
          <small>{c.group ? `${members.length} miembros · ${members.slice(0, 4).map((id) => firstName(userById(data, id)?.Nombre)).join(", ")}${members.length > 4 ? "…" : ""}` : c.user?.Cargo || "Mensaje privado"}</small>
        </div>
        {c.group && <button className="icon-btn" onClick={onInfo} aria-label="Información del grupo"><Info size={18} /></button>}
      </header>
      <div className="room-body" ref={body}>
        {items.length >= 20 && <button className="btn soft sm" style={{ alignSelf: "center" }} onClick={more} disabled={older}>{older ? "Cargando…" : "Cargar anteriores"}</button>}
        {!items.length && <div style={{ margin: "auto" }}><Empty icon={<Send />} title="Di hola 👋" text={c.group ? "Este es el inicio del grupo." : "Este es el inicio de su conversación privada."} /></div>}
        {items.map((m) => {
          const day = dayKey(m.Creado);
          const sepNode = day !== lastDay ? <div key={`s${day}`} className="day-sep">{day === today() ? "Hoy" : fmtLong(day)}</div> : null;
          const cont = day === lastDay && lastFrom === m.De_Id;
          lastDay = day; lastFrom = m.De_Id;
          const mine = m.De_Id === myId;
          const author = userById(data, m.De_Id);
          const quoted = m.Responde_A ? msgs.find((x) => x.Id === m.Responde_A) : null;
          return [
            sepNode,
            <div key={m.Id} className={`bubble-row ${mine ? "mine" : ""} ${cont ? "cont" : ""}`}>
              {!mine && c.group && (cont ? <span style={{ width: 28 }} /> : <Avatar user={author} size={28} />)}
              <div className={`bubble ${m._failed ? "failed" : ""}`}>
                {!mine && c.group && !cont && <span className="who" style={{ color: author?.Color || "var(--indigo)" }}>{author?.Nombre || "Usuario"}</span>}
                {quoted && <span className="quote"><b>{firstName(userById(data, quoted.De_Id)?.Nombre)}</b><br />{quoted.Texto.slice(0, 90)}</span>}
                {m.Texto}
                <span className="time">{clock(m.Creado)}{mine && (m._failed ? <AlertCircle size={12} /> : m._pending ? <Clock3 size={11} /> : <CheckCheck size={13} />)}</span>
              </div>
              {m._failed ? <button className="btn danger sm" onClick={() => retryMsg(m)}>Reintentar</button>
                : <button className="icon-btn reply-btn" style={{ width: 28, height: 28 }} onClick={() => { setReply(m); ta.current?.focus(); }} aria-label="Responder"><Reply size={14} /></button>}
            </div>,
          ];
        })}
      </div>
      {reply && (
        <div className="reply-bar"><Reply size={14} /><span><b>{firstName(userById(data, reply.De_Id)?.Nombre)}:</b> {reply.Texto}</span><button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => setReply(null)}><X size={14} /></button></div>
      )}
      <div className="composer">
        <textarea ref={ta} rows={1} value={txt} placeholder="Escribe un mensaje…" onChange={(e) => { setTxt(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${Math.min(140, e.target.scrollHeight)}px`; }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }} />
        <button className="send-btn" onClick={submit} disabled={!txt.trim()} aria-label="Enviar"><Send size={17} /></button>
      </div>
    </>
  );
}
Room.propTypes = { c: PropTypes.object, onBack: PropTypes.func, onInfo: PropTypes.func };

export function GroupSheet({ group, onClose, onCreated, onLeft }) {
  const { data, me, save, remove, mutate } = useApp();
  const isNew = !group;
  const myId = me.User_Id;
  const amAdmin = isNew || isAdmin(me) || list(group?.Admins).includes(myId);
  const [d, setD] = useState(() => group ? { ...group, Miembros: list(group.Miembros), Admins: list(group.Admins) } : { Nombre: "", Emoji: "👥", Color: SWATCHES[0], Descripcion: "", Miembros: [myId], Admins: [myId] });
  const [adding, setAdding] = useState(isNew);
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));

  const submit = () => {
    if (!d.Nombre.trim()) return toast("Ponle nombre al grupo.", "error");
    const mem = [...new Set([...d.Miembros, ...d.Admins])];
    const id = save("Grupos", { ...d, Nombre: d.Nombre.trim(), Miembros: mem }, { okMsg: isNew ? "Grupo creado ✦" : "Grupo actualizado" });
    onClose();
    if (isNew) onCreated?.(id);
  };
  const toggleAdmin = (id) => set("Admins", d.Admins.includes(id) ? d.Admins.filter((x) => x !== id) : [...d.Admins, id]);
  const kick = (id) => setD((x) => ({ ...x, Miembros: x.Miembros.filter((m) => m !== id), Admins: x.Admins.filter((m) => m !== id) }));
  const leave = () => {
    if (!window.confirm("¿Salir del grupo?")) return;
    const mem = d.Miembros.filter((x) => x !== myId);
    let adm = d.Admins.filter((x) => x !== myId);
    if (!adm.length && mem.length) adm = [mem[0]];
    mutate("group_leave", { id: group.Id }, { apply: (x) => ({ ...x, grupos: x.grupos.map((g) => (g.Id === group.Id ? { ...g, Miembros: mem, Admins: adm } : g)) }), okMsg: "Saliste del grupo" }).catch(() => {});
    onClose(); onLeft?.();
  };

  return (
    <Sheet open onClose={onClose} title={isNew ? "Nuevo grupo" : d.Nombre} subtitle={isNew ? "Tú quedas como administrador del grupo." : `${d.Miembros.length} miembros · creado por ${userById(data, group.Creador_Id)?.Nombre || "—"}`}
      footer={<>
        {!isNew && list(group.Miembros).includes(myId) && <button className="btn ghost left" onClick={leave}><LogOut size={15} /> Salir</button>}
        {!isNew && (isAdmin(me) || group.Creador_Id === myId) && <button className="btn danger" onClick={() => { if (window.confirm("¿Borrar el grupo? (los mensajes quedan en la hoja)")) { remove("Grupos", group.Id); onClose(); onLeft?.(); } }}><Trash2 size={15} /></button>}
        {amAdmin ? <button className="btn primary" onClick={submit}>{isNew ? "Crear grupo" : "Guardar"}</button> : <button className="btn primary" onClick={onClose}>Cerrar</button>}
      </>}>
      <fieldset disabled={!amAdmin} style={{ border: 0, padding: 0, margin: 0 }}>
        <div className="form">
          <Field label="Nombre" full><input value={d.Nombre} onChange={(e) => set("Nombre", e.target.value)} placeholder="Ej. Coordinaciones, Admisiones…" autoFocus={isNew} /></Field>
          <Field label="Ícono"><div className="row wrap" style={{ gap: 4 }}>{EMOJIS.map((e) => <button type="button" key={e} className={`icon-btn ${d.Emoji === e ? "solid" : ""}`} style={{ fontSize: 18 }} onClick={() => set("Emoji", e)}>{e}</button>)}</div></Field>
          <Field label="Color"><Swatches colors={SWATCHES} value={d.Color} onChange={(c) => set("Color", c)} /></Field>
          <Field label="Descripción" full><input value={d.Descripcion || ""} onChange={(e) => set("Descripcion", e.target.value)} placeholder="Propósito del grupo" /></Field>
        </div>
        <div className="section-title" style={{ justifyContent: "space-between" }}>
          <span>Miembros</span>
          {amAdmin && !isNew && <button type="button" className="btn soft sm" onClick={() => setAdding((a) => !a)}><UserPlus size={14} /> {adding ? "Listo" : "Agregar"}</button>}
        </div>
        {adding && amAdmin ? (
          <PeoplePicker users={data.users} value={d.Miembros} onChange={(v) => set("Miembros", [...new Set([...v, myId])])} />
        ) : (
          <div className="list">
            {d.Miembros.map((id) => {
              const u = userById(data, id);
              const adm = d.Admins.includes(id);
              return (
                <div key={id} className="list-item">
                  <Avatar user={u} size={34} />
                  <div className="grow"><div className="strong">{u?.Nombre || "Usuario"}{id === myId && " (tú)"}</div><div className="muted small">{u?.Cargo}</div></div>
                  {adm && <span className="chip" style={{ color: "var(--gold)" }}><Crown size={12} /> Admin</span>}
                  {amAdmin && id !== myId && <>
                    <button type="button" className="btn ghost sm" onClick={() => toggleAdmin(id)}>{adm ? "Quitar admin" : "Hacer admin"}</button>
                    <button type="button" className="icon-btn" onClick={() => kick(id)} aria-label="Quitar"><X size={15} /></button>
                  </>}
                </div>
              );
            })}
          </div>
        )}
      </fieldset>
      {!isNew && <p className="muted small" style={{ marginTop: 12 }}><Check size={12} /> Solo los administradores del grupo pueden editarlo y agregar personas.</p>}
    </Sheet>
  );
}
GroupSheet.propTypes = { group: PropTypes.object, onClose: PropTypes.func, onCreated: PropTypes.func, onLeft: PropTypes.func };
