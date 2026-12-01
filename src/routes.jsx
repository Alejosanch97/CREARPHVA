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
      { path: "equipo", element: <Equipo /> },
      { path: "ajustes", element: <Ajustes /> },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);
