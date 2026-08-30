import React from "react";

export function Panel({ title, sub, className = "", style, children }) {
  return (
    <div className={`panel ${className}`.trim()} style={style}>
      {title && (
        <div className="panel-title">
          <h3>{title}</h3>
          {sub && (
            <span className="mono" style={{ fontSize: 10, color: "var(--text-dimmer)" }}>
              {sub}
            </span>
          )}
        </div>
      )}
      {children}
    </div>
  );
}
