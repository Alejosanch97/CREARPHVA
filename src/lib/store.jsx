/* =====================================================================
   DATOS DE LA APP — optimistic first
   - Pinta al instante lo último guardado en el equipo (cache local)
   - "Latido" (pulse) barato cada pocos segundos: trae mensajes/avisos nuevos
     y solo descarga todo (bootstrap) si alguien cambió algo
   - Cada cambio se ve YA; sin señal queda en la bandeja (outbox) y se sube solo
   ===================================================================== */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { apiGet, apiPost, getSession, setSession } from "./api";
import { track, setQueued, markSynced } from "./sync";
import { localNotify } from "./push";
import { toast } from "../components/ui";
import { uid, list } from "./util";

const CACHE = "cp_data_v1";
const MSGS = "cp_msgs_v1";
const OUTBOX = "cp_outbox_v1";
const READS = "cp_reads_v1";
const Ctx = createContext(null);

export const TABLE_KEY = {
  Grupos: "grupos", Proyectos: "proyectos", Sprints: "sprints", Tareas: "tareas", Actividades: "actividades",
  PHVA_Planes: "planes", PHVA_Metas: "metas", PHVA_Mediciones: "mediciones", PHVA_Acciones: "acciones", PHVA_Evaluaciones: "evaluaciones",
  DOFA_Cambios: "dofa_cambios",
};
const CASCADE = {
  Proyectos: [["tareas", "Proyecto_Id"], ["sprints", "Proyecto_Id"]],
  PHVA_Planes: [["metas", "Plan_Id"], ["mediciones", "Plan_Id"], ["acciones", "Plan_Id"], ["evaluaciones", "Plan_Id"]],
  PHVA_Metas: [["mediciones", "Meta_Id"], ["metas", "Padre_Id"]],
};

const readJSON = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? fb; } catch { return fb; } };
const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* lleno */ } };
const byTime = (a, b) => new Date(a.Creado) - new Date(b.Creado);

function mergeMsgs(prev, incoming) {
  const map = new Map(prev.map((m) => [m.Id, m]));
  incoming.forEach((m) => map.set(m.Id, { ...map.get(m.Id), ...m, _pending: false, _failed: false }));
  return [...map.values()].sort(byTime).slice(-1500);
}

export function AppDataProvider({ children }) {
  const [data, setData] = useState(() => readJSON(CACHE, null));
  const [msgs, setMsgs] = useState(() => readJSON(MSGS, []));
  const [reads, setReads] = useState(() => readJSON(READS, {}));
  const [loading, setLoading] = useState(!readJSON(CACHE, null));
  const [error, setError] = useState("");
  const dataRef = useRef(data); dataRef.current = data;
  const busyRef = useRef(0);
  const verRef = useRef(data?.ver || 0);
  const msgTsRef = useRef(data?.msgTs || 0);
  const notifTsRef = useRef(data?.notifTs || 0);
  const activeChat = useRef("");
  const fastRef = useRef(false);

  const commit = useCallback((fn) => {
    setData((prev) => {
      const next = typeof fn === "function" ? fn(prev) : fn;
      writeJSON(CACHE, next);
      return next;
    });
  }, []);
  const commitMsgs = useCallback((fn) => {
    setMsgs((prev) => { const next = fn(prev); writeJSON(MSGS, next.slice(-1500)); return next; });
  }, []);

  const meId = data?.me?.User_Id || getSession()?.user?.User_Id;

  /* avisos de mensajes nuevos de otros (toast si estás en otra pantalla) */
  const announce = useCallback((incoming) => {
    const d = dataRef.current;
    incoming.filter((m) => m.De_Id !== meId && m.Chat_Id !== activeChat.current && Date.now() - new Date(m.Creado) < 120000).slice(-2).forEach((m) => {
      const who = d?.users?.find((u) => u.User_Id === m.De_Id)?.Nombre || "Alguien";
      const g = m.Chat_Id.startsWith("g:") ? d?.grupos?.find((x) => `g:${x.Id}` === m.Chat_Id) : null;
      toast(`${g ? `${g.Nombre} · ` : ""}${who.split(" ")[0]}: ${m.Texto.slice(0, 70)}`, "msg");
      if (document.visibilityState !== "visible") localNotify(g ? g.Nombre : who, m.Texto.slice(0, 120), `/app/mensajes?c=${encodeURIComponent(m.Chat_Id)}`, m.Chat_Id);
    });
  }, [meId]);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading((l) => l || !dataRef.current);
    try {
      const res = await (silent ? apiGet("bootstrap") : track(apiGet("bootstrap")));
      if (busyRef.current > 0) return;            // hay cambios en vuelo: no pisarlos
      const { mensajes, ...rest } = res;
      verRef.current = res.ver; msgTsRef.current = res.msgTs; notifTsRef.current = res.notifTs;
      const s = getSession();
      if (s && res.me) setSession({ ...s, user: res.me });
      commit({ ...rest, loadedAt: Date.now() });
      commitMsgs((prev) => mergeMsgs(prev.filter((m) => m._pending || m._failed), mensajes || []));
      markSynced();
      setError("");
    } catch (e) {
      if (!dataRef.current) setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [commit, commitMsgs]);

  /* ---------- latido ---------- */
  const pulsing = useRef(false);
  const pulse = useCallback(async () => {
    if (pulsing.current || !dataRef.current) return;
    pulsing.current = true;
    try {
      const r = await apiGet("pulse", { v: verRef.current, m: msgTsRef.current, n: notifTsRef.current });
      if (r.messages?.length) {
        const known = new Set(msgs.map((m) => m.Id));
        commitMsgs((prev) => mergeMsgs(prev, r.messages));
        announce(r.messages.filter((m) => !known.has(m.Id)));
      }
      msgTsRef.current = r.msgTs;
      if (r.notificaciones?.length) {
        const have = new Set((dataRef.current?.notificaciones || []).map((n) => n.Id));
        const fresh = r.notificaciones.filter((n) => !have.has(n.Id));
        if (fresh.length) {
          commit((d) => ({ ...d, notificaciones: [...(d.notificaciones || []), ...fresh].slice(-80) }));
          fresh.slice(-2).forEach((n) => toast(`${n.Titulo} · ${n.Cuerpo}`, "gold"));
        }
      }
      notifTsRef.current = r.notifTs;
      if (r.ver !== verRef.current && busyRef.current === 0) await load({ silent: true });
    } catch { /* silencio: el badge muestra si no hay red */ } finally { pulsing.current = false; }
  }, [msgs, commit, commitMsgs, announce, load]);
  const pulseRef = useRef(pulse); pulseRef.current = pulse;

  /* ---------- bandeja de salida ---------- */
  const flushing = useRef(false);
  const flush = useCallback(async () => {
    if (flushing.current) return;
    let box = readJSON(OUTBOX, []);
    if (!box.length) return;
    flushing.current = true;
    try {
      while (box.length) {
        const item = box[0];
        try {
          const res = await track(apiPost(item.action, item.body));
          if (item.action === "send" && res.message) commitMsgs((prev) => mergeMsgs(prev, [res.message]));
        } catch (e) {
          if (e.network) break;
          toast(`No se guardó: ${e.message}`, "error");
          if (item.action === "send") commitMsgs((prev) => prev.map((m) => (m.Id === item.body.id ? { ...m, _pending: false, _failed: true } : m)));
        }
        box = box.slice(1);
        writeJSON(OUTBOX, box);
        setQueued(box.length);
      }
    } finally {
      flushing.current = false;
      if (!box.length) load({ silent: true });
    }
  }, [load, commitMsgs]);

  /**
   * mutate: aplica el cambio en pantalla YA y lo manda al backend.
   *  apply(data) → data nueva (optimistic) · done(res, data) → ajuste con la respuesta
   */
  const mutate = useCallback(async (action, body, { apply, done, okMsg, queue = true } = {}) => {
    if (apply) commit((d) => apply(d));
    busyRef.current++;
    try {
      const res = await track(apiPost(action, body));
      if (done) commit((d) => done(res, d));
      if (okMsg) toast(okMsg, "ok");
      return res;
    } catch (e) {
      if (e.network && queue) {
        const box = [...readJSON(OUTBOX, []), { action, body, at: Date.now() }];
        writeJSON(OUTBOX, box);
        setQueued(box.length);
        toast("Sin señal: quedó guardado en este equipo y se sube solo ✦", "info");
        return null;
      }
      toast(e.message, "error");
      busyRef.current--;
      await load({ silent: true });                // vuelve a la verdad del servidor
      busyRef.current++;
      throw e;
    } finally {
      busyRef.current--;
    }
  }, [commit, load]);

  /* ---------- helpers de alto nivel ---------- */
  const save = useCallback((table, row, opts = {}) => {
    const key = TABLE_KEY[table];
    const now = new Date().toISOString();
    const full = { ...row, Id: row.Id || uid(table.charAt(0)) };
    const exists = (dataRef.current?.[key] || []).some((x) => x.Id === full.Id);
    const meIdNow = dataRef.current?.me?.User_Id;
    const optimistic = exists ? { ...full, Actualizado: now } : {
      ...full, Creado: now, Actualizado: now,
      ...(["Proyectos", "Actividades", "PHVA_Planes"].includes(table) && !full.Owner_Id ? { Owner_Id: meIdNow } : {}),
      ...(table === "Tareas" ? { Creador_Id: meIdNow, Comentarios_JSON: full.Comentarios_JSON || [] } : {}),
      ...(table === "Grupos" ? { Creador_Id: meIdNow, Admins: list(full.Admins).length ? list(full.Admins) : [meIdNow] } : {}),
      ...(table === "PHVA_Evaluaciones" ? { Evaluador_Id: meIdNow } : {}),
    };
    const body = { ...full }; delete body.Comentarios_JSON; // los comentarios van por task_comment
    mutate("save", { table, row: table === "Tareas" ? body : full }, {
      apply: (d) => {
        const arr = d[key] || [];
        return { ...d, [key]: exists ? arr.map((x) => (x.Id === full.Id ? { ...x, ...optimistic } : x)) : [...arr, optimistic] };
      },
      okMsg: opts.okMsg,
    }).catch(() => {});
    return full.Id;
  }, [mutate]);

  /** guarda varias filas de la misma tabla en UNA llamada (cambios parciales por Id) */
  const saveMany = useCallback((table, rows, opts = {}) => {
    const key = TABLE_KEY[table];
    if (!rows.length) return;
    const byId = new Map(rows.map((r) => [r.Id, r]));
    const now = new Date().toISOString();
    mutate("save_many", { table, rows }, {
      apply: (d) => ({ ...d, [key]: (d[key] || []).map((x) => (byId.has(x.Id) ? { ...x, ...byId.get(x.Id), Actualizado: now } : x)) }),
      okMsg: opts.okMsg,
    }).catch(() => {});
  }, [mutate]);

  const remove = useCallback((table, id, opts = {}) => {
    const key = TABLE_KEY[table];
    return mutate("delete", { table, id }, {
      apply: (d) => {
        let next = { ...d, [key]: (d[key] || []).filter((x) => x.Id !== id) };
        (CASCADE[table] || []).forEach(([k, f]) => { next = { ...next, [k]: (next[k] || []).filter((x) => x[f] !== id) }; });
        if (table === "Sprints") next = { ...next, tareas: next.tareas.map((t) => (t.Sprint_Id === id ? { ...t, Sprint_Id: "" } : t)) };
        return next;
      },
      okMsg: opts.okMsg,
    }).catch(() => {});
  }, [mutate]);

  const comment = useCallback((taskId, texto) => {
    const c = { id: uid("K"), de: dataRef.current?.me?.User_Id, txt: texto, at: new Date().toISOString() };
    mutate("task_comment", { taskId, id: c.id, texto }, {
      apply: (d) => ({ ...d, tareas: d.tareas.map((t) => (t.Id === taskId ? { ...t, Comentarios_JSON: [...(t.Comentarios_JSON || []), c] } : t)) }),
    }).catch(() => {});
  }, [mutate]);

  const send = useCallback(async (chat, texto, reply = "") => {
    const id = uid("M");
    const m = { Id: id, Chat_Id: chat, De_Id: dataRef.current?.me?.User_Id, Texto: texto, Tipo: "texto", Responde_A: reply, Creado: new Date().toISOString(), _pending: true };
    commitMsgs((prev) => [...prev, m]);
    setReads((r) => { const n = { ...r, [chat]: Date.now() + 1000 }; writeJSON(READS, n); return n; });
    try {
      const res = await track(apiPost("send", { chat, texto, id, reply }));
      msgTsRef.current = Math.max(msgTsRef.current, res.msgTs || 0);
      commitMsgs((prev) => mergeMsgs(prev, [res.message]));
    } catch (e) {
      if (e.network) {
        const box = [...readJSON(OUTBOX, []), { action: "send", body: { chat, texto, id, reply }, at: Date.now() }];
        writeJSON(OUTBOX, box); setQueued(box.length);
      } else {
        toast(e.message, "error");
        commitMsgs((prev) => prev.map((x) => (x.Id === id ? { ...x, _pending: false, _failed: true } : x)));
      }
    }
  }, [commitMsgs]);

  const retryMsg = useCallback((m) => {
    commitMsgs((prev) => prev.filter((x) => x.Id !== m.Id));
    send(m.Chat_Id, m.Texto, m.Responde_A);
  }, [commitMsgs, send]);

  const markRead = useCallback((chat) => {
    setReads((r) => {
      if (r[chat] && Date.now() - r[chat] < 1500) return r;
      const n = { ...r, [chat]: Date.now() }; writeJSON(READS, n); return n;
    });
  }, []);

  const readNotifs = useCallback((ids = "all") => {
    mutate("notif_read", { ids }, {
      apply: (d) => ({ ...d, notificaciones: (d.notificaciones || []).map((n) => (ids === "all" || ids.includes(n.Id) ? { ...n, Leida: true } : n)) }),
      queue: true,
    }).catch(() => {});
  }, [mutate]);

  const loadOlder = useCallback(async (chat) => {
    const mine = msgs.filter((m) => m.Chat_Id === chat);
    const before = mine.length ? new Date(mine[0].Creado).getTime() : Date.now();
    const r = await apiGet("chat", { chat, before });
    commitMsgs((prev) => mergeMsgs(prev, r.messages || []));
    return (r.messages || []).length;
  }, [msgs, commitMsgs]);

  const setActiveChat = useCallback((c) => { activeChat.current = c || ""; fastRef.current = !!c; }, []);

  /* ---------- ciclo de vida ---------- */
  useEffect(() => {
    setQueued(readJSON(OUTBOX, []).length);
    load();
    flush();
    const onOnline = () => flush();
    const onVis = () => { if (document.visibilityState === "visible") pulseRef.current(); };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVis);
    let n = 0;
    const tick = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      n++;
      if (fastRef.current || n % 3 === 0) pulseRef.current();   // chat abierto: cada 4 s · resto: cada 12 s
      if (n % 15 === 0) flush();
    }, 4000);
    return () => { window.removeEventListener("online", onOnline); document.removeEventListener("visibilitychange", onVis); clearInterval(tick); };
  }, [load, flush]);

  /* chats no leídos */
  const unread = useMemo(() => {
    const out = {};
    msgs.forEach((m) => {
      if (m.De_Id === meId) return;
      if (new Date(m.Creado).getTime() > (reads[m.Chat_Id] || 0)) out[m.Chat_Id] = (out[m.Chat_Id] || 0) + 1;
    });
    return out;
  }, [msgs, reads, meId]);

  const value = useMemo(() => ({
    data, msgs, loading, error, load, mutate, commit, save, saveMany, remove, comment, send, retryMsg, markRead, readNotifs, setActiveChat, loadOlder, unread, reads,
    me: data?.me || getSession()?.user || null,
  }), [data, msgs, loading, error, load, mutate, commit, save, saveMany, remove, comment, send, retryMsg, markRead, readNotifs, setActiveChat, loadOlder, unread, reads]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
AppDataProvider.propTypes = { children: PropTypes.node };

export const useApp = () => useContext(Ctx);

/* selectores comunes */
export const userById = (d, id) => d?.users?.find((u) => u.User_Id === id);
export const userName = (d, id) => userById(d, id)?.Nombre || "Usuario";
export const isAdmin = (me) => String(me?.Rol || "").toLowerCase() === "admin";
export const isLeader = (me) => ["admin", "lider"].includes(String(me?.Rol || "").toLowerCase());
