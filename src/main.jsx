import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { router } from "./routes";
import { registerSW } from "./lib/push";
import { SCRIPT_URL } from "./config";
import "./styles/app.css";

// si cambia el backend (otra hoja), limpiamos lo guardado del anterior
const BACKEND = SCRIPT_URL || "none";
if (localStorage.getItem("cp_backend") !== BACKEND) {
  Object.keys(localStorage).filter((k) => k.startsWith("cp_")).forEach((k) => localStorage.removeItem(k));
  localStorage.setItem("cp_backend", BACKEND);
}

registerSW();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
);
