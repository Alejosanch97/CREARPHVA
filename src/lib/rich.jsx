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
