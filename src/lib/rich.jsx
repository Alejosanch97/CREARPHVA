/* =====================================================================
   TEXTO CON ESTILO (sin HTML, seguro):
     **negrita**   _cursiva_   __subrayado__   ==resaltado==
   Se guarda tal cual en la hoja; la app lo dibuja con estilo.
   ===================================================================== */
import { Fragment } from "react";
import PropTypes from "prop-types";

export const MARKS = { b: "**", i: "_", u: "__", h: "==" };
const RE = /\*\*([\s\S]+?)\*\*|__([\s\S]+?)__|==([\s\S]+?)==|(?<![\p{L}\p{N}_])_(?!_)([\s\S]+?)(?<![_\s])_(?![\p{L}\p{N}_])/u;

function render(text, k = 0) {
  const out = [];
  let rest = String(text ?? ""), n = k;
  while (rest) {
    const m = RE.exec(rest);
    if (!m) { out.push(rest); break; }
    if (m.index) out.push(rest.slice(0, m.index));
    const key = `r${n++}`;
    if (m[1] != null) out.push(<strong key={key}>{render(m[1], n * 10)}</strong>);
    else if (m[2] != null) out.push(<u key={key}>{render(m[2], n * 10)}</u>);
    else if (m[3] != null) out.push(<mark key={key} className="rich-mark">{render(m[3], n * 10)}</mark>);
    else out.push(<em key={key}>{render(m[4], n * 10)}</em>);
    rest = rest.slice(m.index + m[0].length);
  }
  return out.map((x, i) => (typeof x === "string" ? <Fragment key={`t${k}-${i}`}>{x}</Fragment> : x));
}

/* muestra el texto con sus estilos */
export function Rich({ text }) { return <>{render(text)}</>; }
Rich.propTypes = { text: PropTypes.string };

/* el mismo texto sin marcas (para listas, exportar a CSV, buscar…) */
export const plain = (t) => {
  let s = String(t ?? ""), prev;
  do { prev = s; s = s.replace(/\*\*([\s\S]+?)\*\*/g, "$1").replace(/__([\s\S]+?)__/g, "$1").replace(/==([\s\S]+?)==/g, "$1").replace(/(?<![\p{L}\p{N}_])_(?!_)([\s\S]+?)(?<![_\s])_(?![\p{L}\p{N}_])/gu, "$1"); } while (s !== prev);
  return s;
};
export const hasMarks = (t) => plain(t) !== String(t ?? "");

/* ---------- para el editor visual ---------- */
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// marcas → HTML (lo que se ve dentro del editor)
export function toHtml(text) {
  const go = (t) => {
    let out = "", rest = String(t ?? "");
    while (rest) {
      const m = RE.exec(rest);
      if (!m) { out += esc(rest); break; }
      out += esc(rest.slice(0, m.index));
      if (m[1] != null) out += `<b>${go(m[1])}</b>`;
      else if (m[2] != null) out += `<u>${go(m[2])}</u>`;
      else if (m[3] != null) out += `<mark class="rich-mark">${go(m[3])}</mark>`;
      else out += `<i>${go(m[4])}</i>`;
      rest = rest.slice(m.index + m[0].length);
    }
    return out;
  };
  return go(text).replace(/\n/g, "<br>");
}

// HTML del editor → texto con marcas
const BLOCK = /^(DIV|P|LI|H[1-6])$/;
export function fromDom(root) {
  const segs = []; // [{t, s:{b,i,u,h}}]
  const push = (t, s) => { if (t) segs.push({ t, s }); };
  const nl = () => { if (segs.length && !segs[segs.length - 1].t.endsWith("\n")) segs.push({ t: "\n", s: {} }); };
  const walk = (n, s) => {
    n.childNodes.forEach((c) => {
      if (c.nodeType === 3) return push(c.nodeValue.replace(/ /g, " "), s);
      if (c.nodeType !== 1) return;
      const tag = c.nodeName;
      if (tag === "BR") return segs.push({ t: "\n", s: {} });
      const st = c.style || {};
      const bg = st.backgroundColor;
      const ns = {
        b: s.b || tag === "B" || tag === "STRONG" || /^(bold|[6-9]00)$/.test(st.fontWeight || ""),
        i: s.i || tag === "I" || tag === "EM" || st.fontStyle === "italic",
        u: s.u || tag === "U" || /underline/.test(st.textDecoration || st.textDecorationLine || ""),
        h: s.h || tag === "MARK" || (!!bg && bg !== "transparent" && !/rgba\(0, 0, 0, 0\)/.test(bg)),
      };
      if (BLOCK.test(tag)) nl();
      walk(c, ns);
      if (BLOCK.test(tag)) nl();
    });
  };
  walk(root, {});
  // espacios y saltos no llevan marcas propias: toman lo que comparten sus vecinos
  const pieces = [];
  segs.forEach(({ t, s }) => {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(t);
    if (m[1]) pieces.push({ t: m[1], ws: true, s });
    if (m[2]) pieces.push({ t: m[2], ws: false, s });
    if (m[3] && m[2]) pieces.push({ t: m[3], ws: true, s });
  });
  pieces.forEach((p, i) => {
    if (!p.ws) return;
    let a = i - 1; while (a >= 0 && pieces[a].ws) a--;
    let b = i + 1; while (b < pieces.length && pieces[b].ws) b++;
    const L = pieces[a]?.s || {}, R = pieces[b]?.s || {};
    p.s = p.t.includes("\n") ? {} : { b: L.b && R.b, i: L.i && R.i, u: L.u && R.u, h: L.h && R.h };
  });
  // emitir con una pila de marcas (orden estable: resaltado > subrayado > negrita > cursiva)
  const ORDER = ["h", "u", "b", "i"];
  let out = "", stack = [];
  pieces.forEach((p) => {
    const want = ORDER.filter((k) => p.s[k]);
    let keep = 0; while (keep < stack.length && keep < want.length && stack[keep] === want[keep]) keep++;
    while (stack.length > keep) out += MARKS[stack.pop()];
    want.slice(keep).forEach((k) => { out += MARKS[k]; stack.push(k); });
    out += p.t;
  });
  while (stack.length) out += MARKS[stack.pop()];
  return out.replace(/\n+$/, "");
}
