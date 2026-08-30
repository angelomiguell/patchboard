import React from "react";
import { NavLink } from "react-router-dom";
import logo from "../../assets/logo.png";

export function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">
          <img src={logo} alt="Patchboard logo" />
        </div>
        <div className="brand-text">
          <div className="display">Patchboard</div>
          <div className="sub">Trade Router</div>
        </div>
      </div>
      <nav>
        <NavItem to="/" end icon={<><path d="M3 11.5 12 4l9 7.5" /><path d="M5 10v10h14V10" /></>}>
          Home
        </NavItem>
        <NavItem to="/accounts" icon={<><path d="M9 17H7a5 5 0 1 1 0-10h2" /><path d="M15 7h2a5 5 0 1 1 0 10h-2" /><line x1="8" y1="12" x2="16" y2="12" /></>}>
          Connections
        </NavItem>
        <NavItem to="/fire" icon={<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3" /><line x1="12" y1="1" x2="12" y2="5" /><line x1="12" y1="19" x2="12" y2="23" /></>}>
          Cockpit
        </NavItem>
        <NavItem to="/risk" icon={<path d="M12 2 4 5v6c0 5 3.5 8.5 8 11 4.5-2.5 8-6 8-11V5l-8-3z" />}>
          Risk Management
        </NavItem>
        <NavItem to="/ledger" icon={<><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></>}>
          Journaling
        </NavItem>
        <NavItem to="/share" icon={<><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.6" y1="10.5" x2="15.4" y2="6.5" /><line x1="8.6" y1="13.5" x2="15.4" y2="17.5" /></>}>
          Share PnL
        </NavItem>
      </nav>
      <div className="sidebar-foot">
        <div className="mono">
          MANUAL + API MODE
          <br />
          LOCAL SESSION STORE
        </div>
      </div>
    </aside>
  );
}

function NavItem({ to, end, icon, children }) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {icon}
      </svg>
      {children}
    </NavLink>
  );
}
