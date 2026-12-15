import { useLayoutEffect, useRef } from "react";
import PropTypes from "prop-types";
import { Bold, Italic, Underline, Highlighter, RemoveFormatting } from "lucide-react";
import { toHtml, fromDom, plain } from "../lib/rich";

/* Editor "lo que ves es lo que queda": escribes y ves la negrita, cursiva, subrayado y resaltado
   directamente. Por dentro se sigue guardando con marcas (**negrita**, _cursiva_, __subrayado__, ==resaltado==). */
export default function RichEditor({ value, onChange, minRows = 2, placeholder, disabled }) {
  const ref = useRef(null);
  const last = useRef(null); // último valor que emitimos (para no re-pintar mientras escribes)
  const v = value || "";

  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    if (v !== last.current) { el.innerHTML = toHtml(v); last.current = v; }
  }, [v]);

  const emit = () => {
    const el = ref.current; if (!el) return;
    const s = fromDom(el);
    last.current = s;
    if (s !== v) onChange(s);
  };

  const exec = (cmd) => {
    const el = ref.current; if (!el || disabled) return;
    el.focus();
    try { document.execCommand("styleWithCSS", false, false); } catch { /* ignore */ }
    document.execCommand(cmd, false, null);
    emit();
  };

  const sel = () => {
    const s = window.getSelection();
    if (!s || !s.rangeCount) return null;
    const r = s.getRangeAt(0);
    return ref.current && ref.current.contains(r.commonAncestorContainer) ? r : null;
  };

  const highlight = () => {
    const el = ref.current; if (!el || disabled) return;
    el.focus();
    const r = sel(); if (!r) return;
    let n = r.commonAncestorContainer;
    while (n && n !== el) { // ya está resaltado: quitar
      if (n.nodeName === "MARK") { const p = n.parentNode; while (n.firstChild) p.insertBefore(n.firstChild, n); p.removeChild(n); emit(); return; }
      n = n.parentNode;
    }
    if (r.collapsed) return;
    const mk = document.createElement("mark");
    mk.className = "rich-mark";
    mk.appendChild(r.extractContents());
    r.insertNode(mk);
    emit();
  };

  const clear = () => {
    const el = ref.current; if (!el || disabled) return;
    const r = sel();
    if (!r || r.collapsed) { const t = plain(fromDom(el)); el.innerHTML = toHtml(t); last.current = t; onChange(t); return; }
    const box = document.createElement("div");
    box.appendChild(r.extractContents());
    const t = plain(fromDom(box));
    const frag = document.createDocumentFragment();
    t.split("\n").forEach((line, i) => { if (i) frag.appendChild(document.createElement("br")); frag.appendChild(document.createTextNode(line)); });
    r.insertNode(frag);
    emit();
  };

  const onPaste = (e) => { // pegar siempre como texto (sin estilos raros de Word/Docs)
    e.preventDefault();
    const t = e.clipboardData.getData("text/plain");
    document.execCommand("insertText", false, t);
    emit();
  };

  const onKey = (e) => {
    if (!(e.metaKey || e.ctrlKey)) return;
    const k = { b: "bold", i: "italic", u: "underline" }[e.key.toLowerCase()];
    if (k) { e.preventDefault(); exec(k); }
  };

  const btn = (fn, Icon, title) => <button type="button" className="rich-btn" title={title} onMouseDown={(e) => e.preventDefault()} onClick={fn} disabled={disabled}><Icon size={15} /></button>;

  return (
    <div className="rich-ed">
      <div className="rich-bar">
        {btn(() => exec("bold"), Bold, "Negrita (⌘B)")}
        {btn(() => exec("italic"), Italic, "Cursiva (⌘I)")}
        {btn(() => exec("underline"), Underline, "Subrayado (⌘U)")}
        {btn(highlight, Highlighter, "Resaltar")}
        <span className="rich-sep" />
        {btn(clear, RemoveFormatting, "Quitar formato (de lo seleccionado o de todo)")}
        <span className="rich-help">Selecciona palabras y elige un estilo</span>
      </div>
      <div
        ref={ref}
        className="input rich-input"
        contentEditable={!disabled}
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        data-placeholder={placeholder || ""}
        style={{ minHeight: `${minRows * 1.5 + 1.2}em` }}
        onInput={emit}
        onBlur={emit}
        onPaste={onPaste}
        onKeyDown={onKey}
      />
    </div>
  );
}
RichEditor.propTypes = { value: PropTypes.string, onChange: PropTypes.func, minRows: PropTypes.number, placeholder: PropTypes.string, disabled: PropTypes.bool };
