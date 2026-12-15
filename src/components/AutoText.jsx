import { useEffect, useRef } from "react";
import PropTypes from "prop-types";

/* textarea que crece con el texto: se lee todo, sin scroll interno */
export default function AutoText({ value, onChange, minRows = 3, inputRef, ...rest }) {
  const own = useRef(null);
  const ref = inputRef || own;
  const fit = () => { const el = ref.current; if (!el) return; el.style.height = "auto"; el.style.height = `${el.scrollHeight + 2}px`; };
  useEffect(fit, [value]);
  useEffect(() => { window.addEventListener("resize", fit); return () => window.removeEventListener("resize", fit); }, []);
  return <textarea ref={ref} rows={minRows} value={value} onChange={(e) => onChange(e.target.value)} className="autotext" {...rest} />;
}
AutoText.propTypes = { value: PropTypes.string, onChange: PropTypes.func, minRows: PropTypes.number, inputRef: PropTypes.object };
