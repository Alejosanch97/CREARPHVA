import PropTypes from "prop-types";
import { Link, useOutletContext } from "react-router-dom";
import { Bell } from "lucide-react";
import { Avatar, SyncBadge } from "./ui";
import { useApp } from "../lib/store";

export default function PageHead({ eyebrow, title, actions }) {
  const { openBell, unreadNotifs } = useOutletContext() || {};
  const { me } = useApp();
  return (
    <header className="topbar">
      <div className="grow">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1 className="ellipsis">{title}</h1>
      </div>
      {actions}
      <span className="top-mobile-brand"><SyncBadge compact /></span>
      <button className="icon-btn solid" onClick={openBell} aria-label="Notificaciones">
        <Bell size={18} />{unreadNotifs > 0 && <b className="pip">{unreadNotifs}</b>}
      </button>
      <Link to="/app/ajustes" className="top-mobile-brand" aria-label="Ajustes"><Avatar user={me} size={34} /></Link>
    </header>
  );
}
PageHead.propTypes = { eyebrow: PropTypes.node, title: PropTypes.node, actions: PropTypes.node };
