import React, { useEffect, useRef } from "react";
import INDEX_HTML from "./index-body.html?raw";
import LOGIN_HTML from "./login-body.html?raw";
import INDEX_CSS from "./index.css?raw";
import LOGIN_CSS from "./login.css?raw";
import INDEX_AUTH from "./index-auth.module.js?raw";
import INDEX_APP from "./index-app.js?raw";
import LOGIN_AUTH from "./login-auth.module.js?raw";

function appendScript(code, type = "text/javascript") {
  const script = document.createElement("script");
  script.type = type;
  script.textContent = code;
  document.body.appendChild(script);
  return script;
}

function appendExternalScript(src) {
  const script = document.createElement("script");
  script.src = src;
  script.async = false;
  document.body.appendChild(script);
  return script;
}

function appendPageStyles(css) {
  const style = document.createElement("style");
  style.setAttribute("data-patchboard-page-style", "true");
  style.textContent = css;
  document.head.appendChild(style);
  return style;
}

function PatchboardPage({ page }) {
  const rootRef = useRef(null);

  useEffect(() => {
    const isLogin = page === "login";
    document.title = isLogin ? "Patchboard — Sign In" : "Patchboard — Trade Copier";

    const root = rootRef.current;
    root.innerHTML = isLogin ? LOGIN_HTML : INDEX_HTML;

    const style = appendPageStyles(isLogin ? LOGIN_CSS : INDEX_CSS);
    const scripts = [];

    if (!isLogin) {
      scripts.push(appendExternalScript("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"));
      scripts.push(appendScript(INDEX_AUTH, "module"));
      scripts.push(appendScript(INDEX_APP));
    } else {
      scripts.push(appendScript(LOGIN_AUTH, "module"));
    }

    return () => {
      scripts.forEach((script) => script?.remove());
      style.remove();
      root.innerHTML = "";
    };
  }, [page]);

  return <div ref={rootRef} />;
}

export default function App() {
  const path = window.location.pathname.toLowerCase();
  const isLogin = path.endsWith("/login.html") || new URLSearchParams(window.location.search).get("page") === "login";
  return <PatchboardPage page={isLogin ? "login" : "index"} />;
}
