import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import AppShell from "./pages/AppShell";
import Home from "./pages/Home";
import Tareas from "./pages/Tareas";
import Cronograma from "./pages/Cronograma";
import Mensajes from "./pages/Mensajes";
import Phva from "./pages/Phva";
import PhvaPlan from "./pages/PhvaPlan";
import Equipo from "./pages/Equipo";
import Ajustes from "./pages/Ajustes";
import { Spinner } from "./components/ui";

// el DOFA trae muchos textos: se descarga solo al abrirlo
const Dofa = lazy(() => import("./pages/Dofa"));
const Wait = () => <div className="page" style={{ display: "grid", placeItems: "center", minHeight: 300 }}><Spinner /></div>;

export const router = createBrowserRouter([
  { path: "/", element: <Login /> },
  {
    path: "/app",
    element: <AppShell />,
    children: [
      { index: true, element: <Home /> },
      { path: "tareas", element: <Tareas /> },
      { path: "cronograma", element: <Cronograma /> },
      { path: "mensajes", element: <Mensajes /> },
      { path: "phva", element: <Phva /> },
      { path: "phva/:id", element: <PhvaPlan /> },
      { path: "dofa", element: <Suspense fallback={<Wait />}><Dofa /></Suspense> },
      { path: "equipo", element: <Equipo /> },
      { path: "ajustes", element: <Ajustes /> },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);
