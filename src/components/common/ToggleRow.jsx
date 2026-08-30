import React from "react";

export function ToggleRow({ options, value, onChange, style }) {
  return (
    <div className="toggle-row" style={style}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={`toggle-opt ${value === opt.value ? "sel" : ""}`}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
