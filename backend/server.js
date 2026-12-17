
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3001);

const OLLAMA_URL = (
  process.env.OLLAMA_URL || 'http://127.0.0.1:11434'
).replace(/\/$/, '');

const DEFAULT_MODEL = process.env.OLLAMA_MODEL || 'gemma3:1b';

const ALLOWED_MODELS = [
  'gemma3:1b',
  'gemma3:4b'
];


const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://localhost:8080',
  'http://172.25.4.222:3000',
  'http://172.25.4.222:5173',
  'http://172.25.4.222:8080'
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error('Origen no permitido por CORS'));
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    name: 'AETHER AI backend'
  });
});

app.get('/api/status', async (_req, res) => {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`, {
      signal: AbortSignal.timeout(10000)
    });

    if (!response.ok) {
      throw new Error(`Ollama respondió HTTP ${response.status}`);
    }

    const data = await response.json();
    const installedModels = (data.models || []).map(item => item.name);

    const availableModels = ALLOWED_MODELS.map(model => ({
      name: model,
      installed: installedModels.some(name =>
        name === model || name.startsWith(`${model}:`)
      )
    }));

    res.json({
      backend: 'online',
      ollama: 'online',
      defaultModel: DEFAULT_MODEL,
      availableModels
    });

  } catch (error) {
    res.status(503).json({
      backend: 'online',
      ollama: 'offline',
      error: error.message
    });
  }
});

app.post('/api/chat', async (req, res) => {
  const startedAt = Date.now();

  try {
    const { messages, model } = req.body || {};

    const selectedModel = model || DEFAULT_MODEL;

    if (!ALLOWED_MODELS.includes(selectedModel)) {
      return res.status(400).json({
        error: 'Modelo no permitido.'
      });
    }

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: 'Envía al menos un mensaje.'
      });
    }

    const safeMessages = messages
      .filter(item =>
        item &&
        ['user', 'assistant'].includes(item.role) &&
        typeof item.content === 'string'
      )
      .slice(-12)
      .map(item => ({
        role: item.role,
        content: item.content.slice(0, 6000)
      }));

    if (
      !safeMessages.length ||
      safeMessages[safeMessages.length - 1].role !== 'user'
    ) {
      return res.status(400).json({
        error: 'El último mensaje debe ser del usuario.'
      });
    }

    const tagsResponse = await fetch(`${OLLAMA_URL}/api/tags`, {
      signal: AbortSignal.timeout(10000)
    });

    if (!tagsResponse.ok) {
      throw new Error('No se pudo consultar los modelos de Ollama.');
    }

    const tagsData = await tagsResponse.json();

    const installed = (tagsData.models || []).some(item =>
      item.name === selectedModel
    );

    if (!installed) {
      return res.status(400).json({
        error: `El modelo ${selectedModel} no está instalado en Ollama.`
      });
    }

    console.log(
      `AETHER AI: consulta recibida usando ${selectedModel}`
    );

    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: selectedModel,
        messages: [
          {
            role: 'system',
            content: 'Eres AETHER AI, un asistente inteligente, útil y amable. Responde en español cuando el usuario escriba en español. Organiza las respuestas con títulos, subtítulos, negritas y listas Markdown cuando sea conveniente. Explica paso a paso y con claridad.'
          },
          ...safeMessages
        ],
        stream: false,
        keep_alive: '10m',
        options: {
          num_ctx: 4096,
          num_predict: 2048
        }
      }),
      signal: AbortSignal.timeout(600000)
    });

    if (!response.ok) {
      const detail = await response.text();

      throw new Error(
        `Ollama respondió HTTP ${response.status}: ${detail.slice(0, 300)}`
      );
    }

    const data = await response.json();

    const elapsed = Math.round((Date.now() - startedAt) / 1000);

    console.log(
      `AETHER AI: respuesta generada con ${selectedModel} en ${elapsed} segundos`
    );

    res.json({
      reply: data.message?.content ||
        'No se recibió una respuesta del modelo.',
      model: selectedModel,
      done: data.done ?? true
    });

  } catch (error) {
    const timeout =
      error.name === 'TimeoutError' ||
      error.name === 'AbortError';

    console.error('AETHER AI error:', error.message);

    res.status(timeout ? 504 : 502).json({
      error: timeout
        ? 'El modelo superó el límite de espera de 10 minutos.'
        : error.message || 'No se pudo conectar con Ollama.'
    });
  }
});

// Iniciar servidor
app.listen(PORT, '0.0.0.0', () => {
  console.log(`AETHER AI backend activo en puerto ${PORT}`);
  console.log('Puertos frontend permitidos: 3000, 5173 y 8080');
  console.log(`Modelo predeterminado: ${DEFAULT_MODEL}`);
  console.log(`Ollama: ${OLLAMA_URL}`);
});
