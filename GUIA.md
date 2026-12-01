# Guía de instalación · CREAR PHVA

## 0. Descomprimir en tu Codespace (raíz del repo CREARPHVA)

> El backend va aparte en **Code.gs** (un solo archivo con sus pasos arriba). Este zip es solo lo del Codespace.

Sube `crearphva.zip` a la raíz del repo (arrástralo al explorador de archivos) y en la terminal:

```bash
cd /workspaces/CREARPHVA
rm -rf src README.es.md learn.json 4geeks.ico package-lock.json   # quita el boilerplate
unzip -o crearphva.zip -d .
rm crearphva.zip
npm install
cp -n .env.example .env
```

Logo: descarga el logo del colegio y guárdalo como **`public/logo.png`** (si no existe, la app usa el enlace de Pinterest como respaldo).

---

## 1. Base de datos (Google Sheets + Apps Script)

1. Crea una Google Sheet llamada **CREAR PHVA** (con la cuenta del colegio).
2. **Extensiones → Apps Script**. Borra lo que haya en `Code.gs` y pega TODO el archivo **Code.gs** (el que va aparte del zip).
3. (Zona horaria) ⚙️ Configuración del proyecto → Zona horaria: **(GMT-05:00) Bogotá**.
4. Arriba elige la función **`setupCrearPhva`** → **Ejecutar** → acepta los permisos.
   Esto crea solas las 15 hojas con sus columnas, colores, validaciones y formato de texto en fechas/periodos.
   Usuario inicial: **admin@crear.edu.co / crear2027** (cámbialo desde la app → Ajustes).
5. **Implementar → Nueva implementación → Aplicación web**
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
6. Copia la URL que termina en **/exec**.

> ⚠️ Cada vez que cambies `Code.gs`: Implementar → Gestionar implementaciones → ✏️ → Versión: **Nueva versión** → Implementar. La URL no cambia.

### Hojas y columnas que se crean

| Hoja | Columnas |
|---|---|
| Users | User_Id, Nombre, Email, Password, Rol (admin · lider · miembro), Cargo, Gestion, Color, Activo, Ultimo_Login, Creado |
| Grupos | Id, Nombre, Descripcion, Color, Emoji, Admins, Miembros, Creador_Id, Creado, Actualizado |
| Mensajes | Id, Chat_Id (`g:grupo` o `d:usuario1\|usuario2`), De_Id, Texto, Tipo, Responde_A, Creado |
| Proyectos | Id, Nombre, Descripcion, Objetivo, Grupo_Id, Owner_Id, Miembros, Color, Estado, Creado, Actualizado |
| Sprints | Id, Proyecto_Id, Nombre, Meta, Inicio, Fin, Estado (planeado · activo · cerrado), Creado, Actualizado |
| Tareas | Id, Proyecto_Id, Sprint_Id, Titulo, Descripcion, Estado (backlog · todo · doing · review · done), Prioridad, Puntos, Responsables, Creador_Id, Fecha_Limite, Etiquetas, Checklist_JSON, Comentarios_JSON, Orden, Creado, Actualizado |
| Actividades | Id, Titulo, Descripcion, Fecha, Fecha_Fin, Hora_Inicio, Hora_Fin, Tipo (grupal · personal), Publica, Grupo_Id, Owner_Id, Responsables, Categoria, Lugar, Hecha, Creado, Actualizado |
| PHVA_Planes | Id, Owner_Id, Titulo, Gestion, Proceso, Objetivo, Anio, Grupo_Id, Planear, Hacer, Verificar, Actuar, Estado, Creado, Actualizado |
| PHVA_Metas | Id, Plan_Id, Meta, Indicador, Formula, Unidad, Linea_Base, Valor_Meta, Sentido (subir · bajar), Frecuencia, Peso, Responsable_Id, Orden, Creado, Actualizado |
| PHVA_Mediciones | Id, Meta_Id, Plan_Id, Periodo (ej. `2027-P1`, `2027-03`), Valor, Nota, User_Id, Creado, Actualizado |
| PHVA_Acciones | Id, Plan_Id, Meta_Id, Fase (P · H · V · A), Descripcion, Responsable_Id, Fecha_Limite, Estado, Evidencia, Creado, Actualizado |
| PHVA_Evaluaciones | Id, Plan_Id, Evaluador_Id, Tipo (auto · lider · par), Periodo, Puntaje (1–5), Fortalezas, Mejoras, Creado, Actualizado |
| Notificaciones | Id, User_Id, Titulo, Cuerpo, Url, Tipo, Leida, Creado |
| Push_Subs | Id, User_Id, Endpoint, Keys_JSON, Dispositivo, Creado |
| Config | Clave, Valor, Nota (Colegio, Anio_Actual, **Push_Relay_URL**, **Push_Relay_Secret**) |

Si algún día agregas columnas al código, vuelve a ejecutar `setupCrearPhva()`: agrega las que falten sin borrar datos.

---

## 2. Llaves privadas para el push (VAPID + secreto)

En la terminal del Codespace (ya tienes `web-push` instalado):

```bash
npx web-push generate-vapid-keys
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

El primer comando imprime **Public Key** y **Private Key**; el segundo imprime un texto aleatorio para **PUSH_SECRET**.
Usa llaves nuevas para esta app (no reutilices las de Stars Fashion).

### `.env` (local, Codespace)

```env
VITE_SCRIPT_URL=https://script.google.com/macros/s/XXXX/exec
VITE_VAPID_PUBLIC_KEY=<Public Key>
```

La llave privada y el secreto **nunca** van al `.env` del front (todo lo que empieza por `VITE_` queda visible en el navegador).

### Vercel → proyecto CREARPHVA → Settings → Environment Variables

| Nombre | Valor | Tipo | Entornos |
|---|---|---|---|
| `VITE_SCRIPT_URL` | URL /exec | Config | Production + Preview |
| `VITE_VAPID_PUBLIC_KEY` | Public Key | Config | Production + Preview |
| `VAPID_PRIVATE_KEY` | Private Key | **Secret / Sensitive** | Production + Preview |
| `PUSH_SECRET` | el texto aleatorio | **Secret / Sensitive** | Production + Preview |

Después de agregarlas: **Deployments → ⋯ → Redeploy** (las variables `VITE_` se meten en el build).

Comprueba abriendo `https://TU-APP.vercel.app/api/push` → debe decir `"ok": true, "hasPrivate": true, "hasSecret": true`.

### Conectar Apps Script con el relay

En la hoja **Config**:
- `Push_Relay_URL` → `https://TU-APP.vercel.app/api/push`
- `Push_Relay_Secret` → el **mismo** valor de `PUSH_SECRET`

En Apps Script ejecuta **`testPush`** una vez: te pedirá el permiso "Conectarse a un servicio externo" (sin ese permiso el push no sale). Luego publica **Nueva versión** de la implementación.

---

## 3. Probar

```bash
npm run dev
```

- Entra con `admin@crear.edu.co / crear2027` → **Equipo** → crea a los administrativos (rol, cargo, gestión y contraseña temporal).
- Push: el push real solo funciona en la URL de Vercel (en `npm run dev` no existe `/api/push`).
  - **Mac**: Safari o Chrome → Ajustes de la app → *Activar notificaciones* → *Enviarme una prueba*.
  - **iPad / iPhone**: Safari → Compartir → **Agregar a pantalla de inicio** → abre la app desde el ícono → Ajustes → Activar.

## 4. Cómo funciona

- **Optimistic first**: cada cambio se pinta al instante y se guarda en segundo plano. Sin señal, queda en la bandeja del equipo y se sube solo. El badge muestra *Sincronizado · Guardando… · N por subir · Sin conexión · Revisar*.
- **Latido**: cada 12 s (4 s con un chat abierto) la app pregunta si hay cambios. Si nadie cambió nada, la respuesta es inmediata; si hay mensajes nuevos llegan solos.
- **Roles**: `admin` ve y evalúa todo y gestiona usuarios · `lider` ve y evalúa los PHVA de las personas de sus grupos · `miembro` maneja su PHVA, tareas, cronograma y chats.
- **Visibilidad**: tablero sin grupo ni miembros = visible para todos; actividad *grupal* = la ve todo el equipo (o el grupo elegido); *personal* = solo tú, salvo que marques **Pública**. Los chats privados solo los ven sus dos participantes (ni el admin).
- **PHVA**: Índice = 70 % cumplimiento de metas (último periodo medido, ponderado por peso) + 30 % acciones hechas. Semáforo: verde ≥ 90 %, ámbar 70–89 %, rojo < 70 %.

### Utilidades en Apps Script
- `hashPasswords()` convierte contraseñas en texto plano a SHA‑256.
- `clearSessions()` cierra todas las sesiones.
- `limpiarCache()` si editaste la hoja a mano y quieres ver los cambios ya.
- `testCrearPhva()` cuenta filas de cada hoja.
