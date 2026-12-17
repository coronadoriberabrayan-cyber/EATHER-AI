<script setup>
import { computed, nextTick, onMounted, ref } from 'vue';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001';
const STORAGE_KEY = 'p6-nexus-conversations';
const THEME_KEY = 'aether-ai-theme';
const MODEL_KEY = 'aether-ai-model';
const theme = ref('light');
const selectedModel = ref(localStorage.getItem(MODEL_KEY) || 'gemma3:1b');

function toggleTheme() {
  theme.value = theme.value === 'light' ? 'dark' : 'light';
  localStorage.setItem(THEME_KEY, theme.value);
}

const conversations = ref([]);
const activeId = ref(null);
const input = ref('');
const busy = ref(false);
const status = ref({
  backend: 'checking',
  ollama: 'checking',
  defaultModel: 'gemma3:1b',
  availableModels: []
});
const error = ref('');
const chatArea = ref(null);
const showSettings = ref(false);

const activeConversation = computed(() =>
  conversations.value.find(item => item.id === activeId.value) || null
);

const messages = computed(() => activeConversation.value?.messages || []);

const selectedModelInstalled = computed(() =>
  status.value.availableModels?.some(
    item => item.name === selectedModel.value && item.installed
  ) || false
);

const statusLabel = computed(() => {
  if (status.value.ollama !== 'online') return 'Ollama desconectado';
  return selectedModelInstalled.value ? 'Modelo conectado' : 'Modelo no instalado';
});

function changeModel() {
  localStorage.setItem(MODEL_KEY, selectedModel.value);
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations.value));
}

function newChat() {
  const item = {
    id: globalThis.crypto?.randomUUID?.() ||
      `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    title: 'Nueva conversación',
    messages: [],
    updatedAt: Date.now()
  };

  conversations.value.unshift(item);
  activeId.value = item.id;
  persist();

  nextTick(() => {
    document.querySelector('.message-input')?.focus();
  });
}

function selectChat(id) {
  activeId.value = id;
  error.value = '';
}

function deleteChat(id) {
  conversations.value = conversations.value.filter(item => item.id !== id);

  if (activeId.value === id) {
    activeId.value = conversations.value[0]?.id || null;
  }

  persist();
}

function formatTime(value) {
  return new Intl.DateTimeFormat('es', {
    hour: '2-digit',
    minute: '2-digit'
  }).format(value);
}

// Convierte Markdown (**negrita**, títulos, listas, tablas y código)
// a HTML seguro antes de mostrarlo en el chat.
marked.setOptions({
  gfm: true,
  breaks: true
});

function renderMarkdown(content) {
  const html = marked.parse(String(content || ''));
  return DOMPurify.sanitize(html);
}

async function checkStatus() {
  try {
    const response = await fetch(`${API}/api/status`);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    status.value = await response.json();
  } catch {
    status.value = {
      backend: 'offline',
      ollama: 'offline',
      defaultModel: 'gemma3:1b',
      availableModels: []
    };
  }
}

async function sendMessage() {
  const text = input.value.trim();

  if (!text || busy.value) return;

  if (!activeConversation.value) {
    newChat();
  }

  const conversation = activeConversation.value;

  if (!conversation) {
    error.value = 'No se pudo crear la conversación.';
    return;
  }

  conversation.messages.push({
    role: 'user',
    content: text,
    time: Date.now()
  });

  if (conversation.messages.length === 1) {
    conversation.title = text.length > 34
      ? `${text.slice(0, 34)}…`
      : text;
  }

  conversation.updatedAt = Date.now();
  input.value = '';
  error.value = '';
  busy.value = true;

  persist();
  await scrollToBottom();

  try {
    const payload = conversation.messages
      .filter(message =>
        ['user', 'assistant'].includes(message.role)
      )
      .map(message => ({
        role: message.role,
        content: message.content
      }));

    const response = await fetch(`${API}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messages: payload,
        model: selectedModel.value
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || `Error HTTP ${response.status}`);
    }

    if (!data.reply) {
      throw new Error('Gemma no devolvió una respuesta.');
    }

    conversation.messages.push({
      role: 'assistant',
      content: data.reply,
      time: Date.now()
    });

    conversation.updatedAt = Date.now();
    persist();

  } catch (err) {
    error.value = `Error al enviar: ${err.message}`;
  } finally {
    busy.value = false;
    await scrollToBottom();
  }
}

async function scrollToBottom() {
  await nextTick();

  if (chatArea.value) {
    chatArea.value.scrollTop = chatArea.value.scrollHeight;
  }
}

function usePrompt(prompt) {
  input.value = prompt;

  nextTick(() => {
    document.querySelector('.message-input')?.focus();
  });
}

onMounted(() => {
  try {
    conversations.value = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || '[]'
    );
  } catch {
    conversations.value = [];
  }

  activeId.value = conversations.value[0]?.id || null;
  theme.value = localStorage.getItem(THEME_KEY) || 'light';
  checkStatus().then(() => {
    const savedModel = localStorage.getItem(MODEL_KEY);
    const selectedIsInstalled = status.value.availableModels?.some(
      item => item.name === selectedModel.value && item.installed
    );
    if (!savedModel && status.value.defaultModel) {
      selectedModel.value = status.value.defaultModel;
    } else if (!selectedIsInstalled) {
      const firstInstalled = status.value.availableModels?.find(item => item.installed);
      if (firstInstalled) selectedModel.value = firstInstalled.name;
    }
    changeModel();
  });
});
</script>

<template>
  <div class="app-shell" :class="`theme-${theme}`">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-mark" aria-hidden="true">
          <span class="brand-core">A</span>
          <i></i><i></i><i></i>
        </div>
        <div>
          <strong>AETHER<span> AI</span></strong>
          <small>INTELLIGENCE, REIMAGINED</small>
        </div>
      </div>

      <button class="new-chat" @click="newChat">
        <span class="plus">＋</span>
        Nueva conversación
        <kbd>⌘ K</kbd>
      </button>

      <div class="side-label">ESPACIO DE TRABAJO</div>

      <button class="nav-item active">
        <span class="nav-icon">◈</span>
        Asistente IA
      </button>

      <button class="nav-item" @click="showSettings = true">
        <span class="nav-icon">⚙</span>
        Configuración
      </button>

      <div class="history-heading">
        <span>RECIENTES</span>
        <span class="history-count">{{ conversations.length }}</span>
      </div>

      <div class="history-list">
        <div
          v-for="chat in conversations"
          :key="chat.id"
          class="history-item"
          :class="{ selected: activeId === chat.id }"
        >
          <button
            class="history-select"
            @click="selectChat(chat.id)"
          >
            <span class="history-dot"></span>
            <span class="history-title">{{ chat.title }}</span>
          </button>

          <button
            class="delete-chat"
            title="Eliminar conversación"
            @click="deleteChat(chat.id)"
          >×</button>
        </div>

        <p v-if="!conversations.length" class="empty-history">
          Tus conversaciones aparecerán aquí.
        </p>
      </div>

      <div class="sidebar-bottom">
        <div class="model-card">
          <div class="model-orb">✳</div>
          <div class="model-info">
            <strong>{{ selectedModel }}</strong>
            <small>Modelo local · Ollama</small>
          </div>
          <span
            class="live-dot"
            :class="{ online: selectedModelInstalled }"
          ></span>
        </div>

        <div class="profile">
          <div class="avatar">A</div>
          <div>
            <strong>AETHER User</strong>
            <small>Espacio personal</small>
          </div>
          <span class="more">···</span>
        </div>
      </div>
    </aside>

    <main class="main-panel">
      <header class="topbar">
        <div class="breadcrumb">
          <span>Workspace</span>
          <b>/</b>
          <strong>Asistente IA</strong>
        </div>

        <div class="top-actions">
          <div
            class="connection"
            :class="{ connected: selectedModelInstalled }"
          >
            <i></i>{{ statusLabel }}
          </div>

          <button
            class="icon-button"
            title="Actualizar conexión"
            @click="checkStatus"
          >↻</button>

          <button
            class="theme-toggle"
            :aria-label="theme === 'light' ? 'Activar modo oscuro' : 'Activar modo claro'"
            :title="theme === 'light' ? 'Activar modo oscuro' : 'Activar modo claro'"
            @click="toggleTheme"
          >
            <span>{{ theme === 'light' ? '☾' : '☀' }}</span>
            <span class="theme-toggle-label">{{ theme === 'light' ? 'Modo oscuro' : 'Modo claro' }}</span>
          </button>

          <button
            class="settings-button"
            @click="showSettings = true"
          >
            ⚙ <span>Ajustes</span>
          </button>
        </div>
      </header>

      <section class="chat-stage" ref="chatArea">
        <div v-if="!messages.length" class="welcome">
          <div class="welcome-symbol">
            <div class="symbol-core">✳</div>
            <div class="orbit orbit-one"></div>
            <div class="orbit orbit-two"></div>
          </div>

          <div class="eyebrow">
            <span></span>
            INTELIGENCIA LOCAL · PRIVADA
          </div>

          <h1>
            Piensa más allá.<br />
            <em>Descubre AETHER.</em>
          </h1>

          <p class="welcome-copy">
            Tu espacio de inteligencia personal. Pregunta, crea,
            analiza y descubre nuevas posibilidades con Gemma 3.
          </p>

          <div class="suggestions">
            <button
              class="suggestion"
              @click="usePrompt('Explícame qué puedes hacer y cómo puedes ayudarme.')"
            >
              <span>✧</span>
              <div>
                <strong>Conoce AETHER</strong>
                <small>Descubre cómo puedo ayudarte</small>
              </div>
              <b>↗</b>
            </button>

            <button
              class="suggestion"
              @click="usePrompt('Ayúdame a crear un plan para aprender JavaScript desde cero.')"
            >
              <span>⌘</span>
              <div>
                <strong>Aprender algo nuevo</strong>
                <small>Organiza un plan de aprendizaje</small>
              </div>
              <b>↗</b>
            </button>

            <button
              class="suggestion"
              @click="usePrompt('Dame ideas creativas para un proyecto tecnológico.')"
            >
              <span>✳</span>
              <div>
                <strong>Explorar ideas</strong>
                <small>Convierte ideas en proyectos</small>
              </div>
              <b>↗</b>
            </button>
          </div>
        </div>

        <div v-else class="message-list">
          <div class="conversation-heading">
            <span class="heading-line"></span>
            <span>CONVERSACIÓN ACTUAL</span>
            <span class="heading-line"></span>
          </div>

          <article
            v-for="(message, index) in messages"
            :key="index"
            class="message-row"
            :class="message.role"
          >
            <div class="message-avatar">
              {{ message.role === 'user' ? 'TÚ' : '✳' }}
            </div>

            <div class="message-content">
              <div class="message-meta">
                <strong>
                  {{ message.role === 'user' ? 'Tú' : 'AETHER AI' }}
                </strong>
                <time>{{ formatTime(message.time || Date.now()) }}</time>
              </div>

              <div class="markdown-body" v-html="renderMarkdown(message.content)"></div>
            </div>
          </article>

          <article v-if="busy" class="message-row assistant">
            <div class="message-avatar">✳</div>
            <div class="message-content">
              <div class="message-meta">
                <strong>AETHER AI</strong>
                <span class="thinking-label">Gemma está pensando</span>
              </div>
              <div class="typing">
                <i></i><i></i><i></i>
              </div>
            </div>
          </article>

          <div v-if="error" class="error-message">
            ⚠ {{ error }}
          </div>
        </div>
      </section>

      <footer class="composer-area">
        <div class="composer">
          <textarea
            class="message-input"
            v-model="input"
            rows="1"
            placeholder="Escribe tu mensaje a AETHER..."
            @keydown.enter.exact.prevent="sendMessage"
          ></textarea>

          <div class="composer-bottom">
            <div class="composer-tools">
              <span class="secure-label">
                <span>⌑</span> Sesión local y privada
              </span>
              <label class="model-picker">
                <span>✳ Modelo</span>
                <select
                  v-model="selectedModel"
                  @change="changeModel"
                  :disabled="busy"
                  aria-label="Seleccionar modelo de inteligencia artificial"
                >
                  <option
                    v-for="item in status.availableModels || []"
                    :key="item.name"
                    :value="item.name"
                    :disabled="!item.installed"
                  >
                    {{ item.name }}{{ item.installed ? '' : ' (no instalado)' }}
                  </option>
                </select>
              </label>
            </div>

            <button
              type="button"
              class="send-button"
              :disabled="!input.trim() || busy"
              @click="sendMessage"
            >
              Enviar <span>↑</span>
            </button>
          </div>
        </div>

        <p class="disclaimer">
          AETHER AI puede cometer errores. Verifica la información importante.
        </p>
      </footer>
    </main>

    <div
      v-if="showSettings"
      class="modal-backdrop"
      @click.self="showSettings = false"
    >
      <section class="settings-modal">
        <button
          class="modal-close"
          @click="showSettings = false"
        >×</button>

        <div class="eyebrow">
          <span></span> SISTEMA
        </div>

        <h2>Configuración</h2>
        <p class="modal-subtitle">
          Estado de los servicios de inteligencia.
        </p>

        <div class="status-row">
          <span>Backend P6</span>
          <strong :class="{ good: status.backend === 'online' }">
            {{ status.backend === 'online' ? 'En línea' : 'Sin conexión' }}
          </strong>
        </div>

        <div class="status-row">
          <span>Ollama</span>
          <strong :class="{ good: status.ollama === 'online' }">
            {{ status.ollama === 'online' ? 'En línea' : 'Sin conexión' }}
          </strong>
        </div>

        <div
          v-for="item in status.availableModels || []"
          :key="item.name"
          class="status-row"
        >
          <span>{{ item.name }}</span>
          <strong :class="{ good: item.installed }">
            {{ item.installed ? 'Instalado' : 'No detectado' }}
          </strong>
        </div>

        <div class="settings-note">
          Modelo seleccionado: <code>{{ selectedModel }}</code><br />
          Dirección de Ollama: <code>127.0.0.1:11434</code>
        </div>

        <button class="refresh-button" @click="checkStatus">
          ↻ Comprobar conexión
        </button>
      </section>
    </div>
  </div>
</template>
