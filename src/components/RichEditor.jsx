import { useRef } from "react";
import PropTypes from "prop-types";
import { Bold, Italic, Underline, Highlighter, RemoveFormatting } from "lucide-react";
import AutoText from "./AutoText";
import { MARKS, Rich, hasMarks, plain } from "../lib/rich";

/* caja de texto que crece + barra de estilos (negrita, cursiva, subrayado, resaltado) */
export default function RichEditor({ value, onChange, minRows = 2, placeholder, disabled }) {
  const ref = useRef(null);
  const v = value || "";

  const apply = (k) => {
    const el = ref.current; if (!el) return;
    const m = MARKS[k];
    let s = el.selectionStart, e = el.selectionEnd;
    while (e > s && /\s/.test(v[e - 1])) e--; // sin espacios al final de lo marcado
    while (s < e && /\s/.test(v[s])) s++;
    const sel = v.slice(s, e);
    let next, a, b;
    if (v.slice(s - m.length, s) === m && v.slice(e, e + m.length) === m) { // ya tenía el estilo: quitar
      next = v.slice(0, s - m.length) + sel + v.slice(e + m.length); a = s - m.length; b = e - m.length;
    } else if (sel.length > 2 * m.length && sel.startsWith(m) && sel.endsWith(m)) {
      next = v.slice(0, s) + sel.slice(m.length, -m.length) + v.slice(e); a = s; b = e - 2 * m.length;
    } else {
      next = v.slice(0, s) + m + sel + m + v.slice(e); a = s + m.length; b = e + m.length;
    }
    onChange(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a, b); });
  };
  const clear = () => {
    const el = ref.current; if (!el) return;
    const s = el.selectionStart, e = el.selectionEnd;
    onChange(s === e ? plain(v) : v.slice(0, s) + plain(v.slice(s, e)) + v.slice(e));
    requestAnimationFrame(() => el.focus());
  };
  const onKey = (ev) => {
    if (!(ev.metaKey || ev.ctrlKey)) return;
    const k = { b: "b", i: "i", u: "u" }[ev.key.toLowerCase()];
    if (k) { ev.preventDefault(); apply(k); }
  };
  const btn = (k, Icon, title) => <button type="button" className="rich-btn" title={title} onMouseDown={(e) => e.preventDefault()} onClick={() => apply(k)} disabled={disabled}><Icon size={15} /></button>;

  return (
    <div className="rich-ed">
      <div className="rich-bar">
        {btn("b", Bold, "Negrita (⌘B)")}
        {btn("i", Italic, "Cursiva (⌘I)")}
        {btn("u", Underline, "Subrayado (⌘U)")}
        {btn("h", Highlighter, "Resaltar")}
        <span className="rich-sep" />
        <button type="button" className="rich-btn" title="Quitar formato (de lo seleccionado o de todo)" onMouseDown={(e) => e.preventDefault()} onClick={clear} disabled={disabled}><RemoveFormatting size={15} /></button>
        <span className="rich-help">Selecciona palabras y elige un estilo</span>
      </div>
      <AutoText inputRef={ref} value={v} onChange={onChange} minRows={minRows} placeholder={placeholder} onKeyDown={onKey} disabled={disabled} />
      {hasMarks(v) && <div className="rich-preview"><span>Así se verá</span><p><Rich text={v} /></p></div>}
    </div>
  );
}
RichEditor.propTypes = { value: PropTypes.string, onChange: PropTypes.func, minRows: PropTypes.number, placeholder: PropTypes.string, disabled: PropTypes.bool };
