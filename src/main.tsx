import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

declare const __SINGLE__: boolean;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline support when served from its own origin (not inside sandboxed previews)
if (!__SINGLE__ && "serviceWorker" in navigator && window.isSecureContext && window.self === window.top) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
