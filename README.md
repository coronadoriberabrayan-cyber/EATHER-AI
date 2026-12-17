# AETHER AI — Proyecto académico

**Materia:** Diseño Web 2  
**Docente:** Ing. Jared López Leaños  
**Fecha:** 17-12-2026  
**Estudiante:** Brayan Coronado Ribera

---

## 1. Descripción

AETHER AI es una aplicación web de chat con inteligencia artificial local. Su interfaz está desarrollada con Vue 3 y Vite; el servidor de aplicación utiliza Node.js y Express; y la generación de respuestas se realiza mediante Ollama con los modelos Gemma 3 1B y Gemma 3 4B.

La aplicación permite mantener conversaciones, consultar el estado de conexión, elegir el modelo instalado y conservar el historial en el almacenamiento local del navegador. Las respuestas se presentan con formato Markdown, incluyendo títulos, negritas y listas.

**Importante:** esta entrega documenta las funciones implementadas. La búsqueda web real, lectura de PDF, voz y otros módulos avanzados no se consideran terminados en esta versión.

## 2. Tecnologías utilizadas

- **Vue 3:** construcción de la interfaz reactiva.
- **Vite:** servidor de desarrollo y compilación del frontend.
- **JavaScript:** lógica del cliente y del servidor.
- **Node.js:** entorno de ejecución del backend.
- **Express:** creación de la API HTTP.
- **Ollama:** ejecución local de modelos de lenguaje.
- **Gemma 3 1B y 4B:** modelos disponibles para generar respuestas.
- **Marked:** conversión de Markdown a HTML.
- **DOMPurify:** saneamiento del HTML generado por Markdown.
- **Docker y Nginx:** publicación opcional del frontend por el puerto 8080.

No se utiliza Python.

## 3. Funciones implementadas

1. Chat con el modelo local de Ollama.
2. Selector entre `gemma3:1b` y `gemma3:4b` cuando estén instalados.
3. Indicador del estado del backend y de Ollama.
4. Historial de conversaciones guardado en `localStorage`.
5. Crear, seleccionar y eliminar conversaciones.
6. Modo claro y modo oscuro, con preferencia guardada.
7. Renderizado seguro de respuestas Markdown.
8. Interfaz adaptable a pantallas pequeñas.
9. API con rutas de salud, estado y chat.

Las respuestas se generan de forma completa (no streaming token a token) en esta versión.

## 4. Arquitectura y funcionamiento

```text
Navegador
  └── Vue 3 + Vite (puerto 3000 o 5173)
        └── API HTTP (puerto 3001)
              └── Express / Node.js
                    └── Ollama (127.0.0.1:11434)
                          ├── gemma3:1b
                          └── gemma3:4b
```

- Vue muestra la interfaz y administra el estado del chat.
- El frontend envía el historial reciente y el modelo seleccionado a `/api/chat`.
- Express valida los mensajes y verifica que el modelo esté instalado.
- El backend consulta Ollama en `127.0.0.1:11434`.
- Ollama genera la respuesta y Express la devuelve al navegador.
- El historial y el tema visual se guardan en `localStorage`.

## 5. Requisitos

- Debian o una distribución Linux compatible.
- Node.js y npm.
- Ollama instalado y activo.
- Los modelos Gemma 3 descargados.
- Navegador moderno.

Verificar Ollama y modelos:

```bash
sudo systemctl status ollama
ollama list
```

Si faltan los modelos:

```bash
ollama pull gemma3:1b
ollama pull gemma3:4b
```

## 6. Instalación

Extrae el ZIP. En los siguientes comandos se supone que la carpeta extraída se llama `P6`.

### Backend

```bash
cd P6/backend
cp .env.example .env
npm install
npm start
```

El backend queda escuchando en `http://localhost:3001`.

### Frontend

Abre otra terminal:

```bash
cd P6/frontend
cp .env.example .env
npm install
npm run dev:3000
```

Para iniciar una segunda instancia de Vite en el puerto 5173, abre otra terminal:

```bash
cd P6/frontend
npm run dev:5173
```

No es necesario ejecutar ambas instancias al mismo tiempo; son dos direcciones alternativas para la misma aplicación.

## 7. Puertos y direcciones

La configuración utilizada en el entorno Debian del proyecto fue:

| Puerto | Servicio | Dirección |
|---|---|---|
| 3000 | Frontend Vite | `http://172.25.4.222:3000` |
| 5173 | Frontend Vite (segunda instancia) | `http://172.25.4.222:5173` |
| 8080 | Nginx Docker como proxy hacia Vite 3000 | `http://172.25.4.222:8080` |
| 3001 | Backend Express | `http://172.25.4.222:3001` |
| 11434 | Ollama (local en Debian) | `http://127.0.0.1:11434` |

La IP `172.25.4.222` corresponde al entorno de desarrollo utilizado al preparar esta entrega. Si cambia la IP de la máquina Debian, actualiza `frontend/.env` y las direcciones permitidas en `backend/server.js`. Después de modificar el `.env` del frontend, reinicia Vite.

### Sobre el puerto 8080

En este entorno el puerto 8080 ya estaba ocupado por un contenedor Nginx compartido con otros proyectos. Por eso AETHER AI se publica mediante un proxy inverso: el puerto del host `8080` se redirige al puerto `8081` dentro del contenedor Nginx y Nginx reenvía las solicitudes al frontend Vite del host en `172.17.0.1:3000`.

El archivo `deployment/aether-proxy.conf` contiene el bloque de servidor utilizado. El archivo `deployment/compose.nginx.example.yml` es solo una referencia. **No reemplaces el `compose.yml` compartido de otros proyectos sin revisar y combinar sus servicios y volúmenes.**

## 8. Rutas de la API

- `GET /api/health`: comprueba que el backend esté activo.
- `GET /api/status`: consulta Ollama y devuelve la disponibilidad de los dos modelos permitidos.
- `POST /api/chat`: recibe `{ "messages": [...], "model": "gemma3:1b" }` o `gemma3:4b` y devuelve `{ "reply": "...", "model": "...", "done": true }`.

Pruebas rápidas:

```bash
curl http://localhost:3001/api/health
curl http://localhost:3001/api/status
```

## 9. Estructura del proyecto

```text
P6/
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.vue
│       ├── main.js
│       └── style.css
├── deployment/
│   ├── aether-proxy.conf
│   └── compose.nginx.example.yml
├── .gitignore
└── README.md
```

## 10. Solución de problemas

**Ollama aparece desconectado**

```bash
sudo systemctl start ollama
curl http://127.0.0.1:11434/api/tags
```

**Un modelo no aparece en el selector**

```bash
ollama list
ollama pull gemma3:1b
ollama pull gemma3:4b
```

**El frontend no conecta al backend**

- Verifica que el backend esté activo en el puerto 3001.
- Revisa `frontend/.env` y que `VITE_API_URL` apunte a la IP correcta de Debian.
- Comprueba que la IP y el puerto de origen del navegador estén incluidos en `allowedOrigins` de `backend/server.js`.
- Reinicia el backend y Vite después de cambiar sus configuraciones.

**El puerto 8080 muestra 403 o una página de Nginx**

- Comprueba `sudo docker ps` y confirma qué contenedor publica el puerto 8080.
- Revisa que el proxy de Nginx incluya `deployment/aether-proxy.conf`.
- Comprueba que Vite esté escuchando en el puerto 3000.
- No detengas ni elimines el contenedor compartido sin revisar qué otros proyectos dependen de él.

## 11. Datos académicos

- **Proyecto:** AETHER AI — Asistente de inteligencia artificial local.
- **Materia:** Diseño Web 2.
- **Docente:** Ing. Jared López Leaños.
- **Fecha:** 17 de diciembre de 2026.
- **Estudiante:** Brayan Coronado Ribera.

---

**AETHER AI — Inteligencia local, conversaciones claras.**
