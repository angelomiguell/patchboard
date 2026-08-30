import React from "react";

export function SwitchToggle({ on, onClick, title }) {
  return <div className={`switch ${on ? "on" : ""}`} onClick={onClick} title={title} />;
}
