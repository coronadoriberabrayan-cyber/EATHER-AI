# P6 — NEXUS AI

Proyecto base completo para ejecutar una interfaz de chat con Vue 3 y un backend Node.js/Express conectado a Ollama y Gemma 3 4B.

**No utiliza Python.**

## Requisitos
- Node.js 20.19+ o 22.12+ (Node 26 también sirve)
- npm
- Ollama instalado y funcionando
- Modelo `gemma3:4b` descargado

## Estructura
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
└── README.md
```

## 1. Preparar Ollama
En Debian, abre una terminal y ejecuta:
```bash
sudo systemctl status ollama
ollama list
```
Si el servicio no está activo:
```bash
sudo systemctl start ollama
```
Si Gemma todavía no aparece:
```bash
ollama pull gemma3:4b
```
Prueba el modelo:
```bash
ollama run gemma3:4b
```
Escribe un mensaje y sal con `/bye`.

## 2. Instalar el backend
Abre una terminal en la carpeta `P6`:
```bash
cd ~/Desktop/P6/backend
cp .env.example .env
npm install
npm start
```
El backend escucha en `http://localhost:3001`.

## 3. Instalar el frontend
Abre otra terminal:
```bash
cd ~/Desktop/P6/frontend
cp .env.example .env
npm install
npm run dev -- --host 0.0.0.0
```
Abre la dirección que Vite muestre, normalmente `http://localhost:5173`.

## 4. Cómo funciona
- Vue muestra la interfaz y envía mensajes al backend.
- Express recibe los mensajes y llama a la API local de Ollama.
- Ollama genera la respuesta con `gemma3:4b`.
- El backend devuelve la respuesta a Vue.
- El historial se conserva en el almacenamiento local del navegador.

## 5. Configuración
Backend: edita `backend/.env`:
```env
PORT=3001
OLLAMA_URL=http://127.0.0.1:11434
OLLAMA_MODEL=gemma3:4b
```

Frontend: `frontend/.env`:
```env
VITE_API_URL=http://localhost:3001
```

Si abres la web desde otro dispositivo, cambia `VITE_API_URL` por la IP de Debian y permite el acceso en la red local. Ollama, por defecto, queda escuchando en localhost.

## 6. Solución de problemas
**No conecta con Ollama**
```bash
sudo systemctl status ollama
curl http://127.0.0.1:11434/api/tags
```

**No encuentra Gemma**
```bash
ollama list
ollama pull gemma3:4b
```

**El frontend no conecta al backend**
- Comprueba que el backend muestre `P6 backend activo`.
- Comprueba que `frontend/.env` tenga `VITE_API_URL=http://localhost:3001`.
- Reinicia Vite después de cambiar `.env`.

## Nota sobre módulos
Esta entrega deja operativo el chat, el estado de conexión, ajustes básicos y el historial local. La búsqueda web real, lectura de PDF y módulos de estudio/código quedan como siguientes etapas; no se presentan como funciones ya implementadas.
