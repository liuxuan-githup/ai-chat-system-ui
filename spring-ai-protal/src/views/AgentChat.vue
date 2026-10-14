<template>
  <div class="agent-chat" :class="{ 'dark': isDark }">
    <div class="chat-container">
      <!-- 左侧：执行历史 -->
      <div class="sidebar">
        <div class="history-header">
          <h2>Agent 记录</h2>
          <button class="new-chat" @click="startNewChat">
            <PlusIcon class="icon" />
            新对话
          </button>
        </div>
        <div class="history-list">
          <div
            v-for="chat in chatHistory"
            :key="chat.id"
            class="history-item"
            :class="{ 'active': currentChatId === chat.id }"
            @click="loadChat(chat.id)"
          >
            <BeakerIcon class="icon" />
            <span class="title">{{ chat.title || 'Agent 对话' }}</span>
            <button class="delete-btn" type="button" title="删除" @click.stop="deleteChat(chat.id)">
              <TrashIcon class="delete-icon" />
            </button>
          </div>
        </div>
        <!-- 统计信息 -->
        <div class="stats-panel" v-if="stats.totalRuns">
          <div class="stats-title">运行统计</div>
          <div class="stats-grid">
            <div class="stat-item">
              <span class="stat-value">{{ stats.totalRuns }}</span>
              <span class="stat-label">总执行</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">{{ stats.successRate ? stats.successRate.toFixed(0) : 0 }}%</span>
              <span class="stat-label">成功率</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">{{ stats.avgSteps ? stats.avgSteps.toFixed(1) : 0 }}</span>
              <span class="stat-label">平均步数</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">{{ stats.totalTokens || 0 }}</span>
              <span class="stat-label">总Token</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 中间：消息区 + 输入 -->
      <div class="chat-main">
        <div class="messages" ref="messagesRef">
          <div
            v-for="(message, index) in currentMessages"
            :key="index"
            class="message-wrapper"
          >
            <!-- 用户消息 -->
            <div v-if="message.role === 'user'" class="message user-message">
              <div class="avatar"><UserCircleIcon class="icon" /></div>
              <div class="bubble">{{ message.content }}</div>
            </div>

            <!-- Agent 消息 -->
            <div v-else class="message agent-message">
              <div class="avatar"><CpuChipIcon class="icon" /></div>
              <div class="bubble-wrap">
                <!-- 模式标签 -->
                <div class="message-meta">
                  <span class="mode-tag" :class="message.mode === 'supervisor' ? 'mode-supervisor' : 'mode-single'">
                    {{ message.mode === 'supervisor' ? '多Agent协作' : '单Agent' }}
                  </span>
                  <span v-if="message.steps && message.steps.length" class="step-count">
                    {{ message.steps.length }} 步
                  </span>
                  <span v-if="message.durationMs" class="duration">{{ (message.durationMs / 1000).toFixed(1) }}s</span>
                  <button
                    v-if="message.steps && message.steps.length"
                    class="toggle-steps"
                    @click="message.expanded = !message.expanded"
                  >
                    {{ message.expanded ? '收起过程' : '展开过程' }}
                    <ChevronDownIcon class="chevron" :class="{ 'rotated': message.expanded }" />
                  </button>
                </div>

                <!-- 最终答案 -->
                <div class="bubble markdown-content" v-html="renderMarkdown(message.content)"></div>

                <!-- 执行步骤时间线 -->
                <div v-if="message.expanded && message.steps && message.steps.length" class="steps-timeline">
                  <div
                    v-for="step in message.steps"
                    :key="step.stepNumber"
                    class="step-item"
                    :class="'step-' + step.type.toLowerCase()"
                  >
                    <div class="step-header">
                      <span class="step-badge" :class="'badge-' + step.type.toLowerCase()">
                        {{ stepTypeLabel(step.type) }}
                      </span>
                      <span class="step-num">#{{ step.stepNumber }}</span>
                      <span v-if="step.toolName" class="step-tool">
                        <WrenchIcon class="tool-icon" />
                        {{ step.toolName }}
                      </span>
                      <span v-if="step.durationMs" class="step-duration">{{ step.durationMs }}ms</span>
                    </div>
                    <div v-if="step.thought" class="step-thought">
                      <span class="step-label">思考</span>
                      <p>{{ step.thought }}</p>
                    </div>
                    <div v-if="step.toolInput" class="step-input">
                      <span class="step-label">参数</span>
                      <pre>{{ step.toolInput }}</pre>
                    </div>
                    <div v-if="step.observation && step.type !== 'FINAL'" class="step-observation">
                      <span class="step-label">观察</span>
                      <pre>{{ step.observation }}</pre>
                    </div>
                  </div>
                </div>

                <!-- 流式加载中 -->
                <div v-if="message.isStreaming" class="streaming-indicator">
                  <div class="typing-dots">
                    <span></span><span></span><span></span>
                  </div>
                  <span>Agent 思考中...</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 输入区 -->
        <div class="input-area">
          <div class="mode-selector">
            <button
              class="mode-btn"
              :class="{ active: mode === 'single' }"
              @click="mode = 'single'"
              :disabled="isStreaming"
            >
              <CpuChipIcon class="icon" />
              单 Agent
            </button>
            <button
              class="mode-btn"
              :class="{ active: mode === 'supervisor' }"
              @click="mode = 'supervisor'"
              :disabled="isStreaming"
            >
              <UserGroupIcon class="icon" />
              多 Agent 协作
            </button>
            <div class="user-id-input">
              <UserCircleIcon class="icon" />
              <input
                v-model="userId"
                type="text"
                placeholder="用户ID（可选，用于长期记忆）"
                :disabled="isStreaming"
              />
            </div>
          </div>

          <div class="input-row">
            <textarea
              v-model="userInput"
              @keydown.enter.prevent="sendMessage"
              placeholder="输入任务，Agent 会自主思考、调用工具、给出答案..."
              rows="1"
              ref="inputRef"
            ></textarea>
            <button
              class="send-button"
              @click="sendMessage"
              :disabled="isStreaming || !userInput.trim()"
            >
              <PaperAirplaneIcon class="icon" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick } from 'vue'
import { useDark } from '@vueuse/core'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import {
  UserCircleIcon,
  CpuChipIcon,
  PlusIcon,
  TrashIcon,
  PaperAirplaneIcon,
  ChevronDownIcon,
  WrenchIcon,
  BeakerIcon,
  UserGroupIcon
} from '@heroicons/vue/24/outline'
import { agentAPI } from '../services/api'

const isDark = useDark()
const messagesRef = ref(null)
const inputRef = ref(null)
const userInput = ref('')
const isStreaming = ref(false)
const currentChatId = ref(null)
const currentMessages = ref([])
const chatHistory = ref([])
const mode = ref('single')
const userId = ref('')
const stats = ref({})

marked.setOptions({ breaks: true, gfm: true })

const renderMarkdown = (content) => {
  if (!content) return ''
  return DOMPurify.sanitize(marked.parse(content))
}

const stepTypeLabel = (type) => {
  const map = { THOUGHT: '思考', ACTION: '行动', OBSERVATION: '观察', FINAL: '答案' }
  return map[type] || type
}

const scrollToBottom = async () => {
  await nextTick()
  if (messagesRef.value) {
    messagesRef.value.scrollTop = messagesRef.value.scrollHeight
  }
}

const adjustTextareaHeight = () => {
  const ta = inputRef.value
  if (ta) {
    ta.style.height = 'auto'
    ta.style.height = ta.scrollHeight + 'px'
  }
}

// 发送消息
const sendMessage = async () => {
  if (isStreaming.value || !userInput.value.trim()) return

  const prompt = userInput.value.trim()
  userInput.value = ''
  adjustTextareaHeight()

  // 用户消息
  currentMessages.value.push({ role: 'user', content: prompt })
  await scrollToBottom()

  // Agent 消息占位
  const agentMsg = {
    role: 'assistant',
    content: '',
    steps: [],
    isStreaming: true,
    expanded: false,
    mode: mode.value,
    durationMs: 0
  }
  currentMessages.value.push(agentMsg)
  isStreaming.value = true

  const startTime = Date.now()

  try {
    if (mode.value === 'supervisor') {
      // 多 Agent 协作：同步调用
      const result = await agentAPI.supervisor(prompt, currentChatId.value, userId.value || undefined)
      agentMsg.content = result.data?.answer || result.answer || '（无返回）'
      agentMsg.steps = result.data?.steps || result.steps || []
      agentMsg.durationMs = result.data?.totalDurationMs || result.totalDurationMs || (Date.now() - startTime)
    } else {
      // 单 Agent：SSE 流式
      const reader = await agentAPI.stream(prompt, currentChatId.value, userId.value || undefined)
      const decoder = new TextDecoder('utf-8')
      let buffer = ''
      let currentEvent = ''

      while (true) {
        const { value, done } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed) continue

          if (trimmed.startsWith('event:')) {
            currentEvent = trimmed.replace(/^event:\s*/, '').trim()
          } else if (trimmed.startsWith('data:')) {
            const dataStr = trimmed.replace(/^data:\s*/, '').trim()
            if (!dataStr) continue

            try {
              const data = JSON.parse(dataStr)
              if (currentEvent === 'step') {
                agentMsg.steps.push(data)
              } else if (currentEvent === 'final') {
                agentMsg.content = data.answer || ''
                agentMsg.durationMs = data.totalDurationMs || (Date.now() - startTime)
              } else if (currentEvent === 'error') {
                agentMsg.content = '错误：' + (data.message || '未知错误')
              }
            } catch (e) {
              // 非 JSON 数据，忽略
            }
          }
        }
        await scrollToBottom()
      }
    }
  } catch (error) {
    console.error('Agent 执行失败:', error)
    agentMsg.content = '执行失败：' + error.message
  } finally {
    agentMsg.isStreaming = false
    isStreaming.value = false
    agentMsg.expanded = true // 执行完自动展开过程
    await scrollToBottom()
    // 刷新统计
    loadStats()
  }
}

// 加载历史
const loadChatHistory = async () => {
  // Agent 历史存在 localStorage（后端轨迹按 chatId 查询，这里简化管理）
  const saved = localStorage.getItem('agent-chat-history')
  if (saved) {
    try {
      chatHistory.value = JSON.parse(saved)
    } catch { chatHistory.value = [] }
  }
  if (chatHistory.value.length > 0) {
    await loadChat(chatHistory.value[0].id)
  } else {
    startNewChat()
  }
}

const saveHistory = () => {
  localStorage.setItem('agent-chat-history', JSON.stringify(chatHistory.value))
}

const loadChat = async (chatId) => {
  currentChatId.value = chatId
  currentMessages.value = []
  // 从后端轨迹加载历史消息
  try {
    const traces = await agentAPI.listTraces(chatId, 10)
    for (const trace of traces.reverse()) {
      if (trace.userInput) {
        currentMessages.value.push({ role: 'user', content: trace.userInput })
        const steps = await agentAPI.getTraceSteps(trace.traceId)
        currentMessages.value.push({
          role: 'assistant',
          content: '',
          steps: steps || [],
          isStreaming: false,
          expanded: false,
          mode: 'single',
          durationMs: trace.totalDurationMs || 0
        })
      }
    }
  } catch (e) {
    console.error('加载历史失败:', e)
  }
  loadStats()
}

const loadStats = async () => {
  if (currentChatId.value) {
    stats.value = await agentAPI.getStats(currentChatId.value)
  }
}

const deleteChat = async (chatId) => {
  if (!window.confirm('确定删除该 Agent 对话记录吗？')) return
  const idx = chatHistory.value.findIndex(c => c.id === chatId)
  if (idx !== -1) chatHistory.value.splice(idx, 1)
  saveHistory()
  if (currentChatId.value === chatId) {
    if (chatHistory.value.length > 0) loadChat(chatHistory.value[0].id)
    else startNewChat()
  }
}

const startNewChat = () => {
  const newId = 'agent-' + Date.now()
  currentChatId.value = newId
  currentMessages.value = []
  stats.value = {}
  const newChat = { id: newId, title: `Agent ${newId.slice(-6)}` }
  chatHistory.value = [newChat, ...chatHistory.value]
  saveHistory()
}

onMounted(() => {
  loadChatHistory()
  adjustTextareaHeight()
})
</script>

<style scoped lang="scss">
.agent-chat {
  position: fixed;
  top: 64px; left: var(--sidebar-width); right: 0; bottom: 0;
  display: flex;
  background: var(--bg-color);
  overflow: hidden;

  .chat-container {
    flex: 1; display: flex; max-width: 1800px; width: 100%;
    margin: 0 auto; padding: 1.5rem 2rem; gap: 1.5rem; height: 100%; overflow: hidden;
  }

  .sidebar {
    width: 300px; display: flex; flex-direction: column;
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 14px; overflow: hidden;

    .history-header {
      flex-shrink: 0; padding: 1rem; display: flex;
      justify-content: space-between; align-items: center;
      h2 { font-size: 1.1rem; }
      .new-chat {
        display: flex; align-items: center; gap: 0.4rem;
        padding: 0.4rem 0.8rem; border-radius: 8px;
        background: var(--primary); color: white; border: none; cursor: pointer;
        .icon { width: 1rem; height: 1rem; }
      }
    }

    .history-list {
      flex: 1; overflow-y: auto; padding: 0 0.75rem 0.75rem;
      .history-item {
        display: flex; align-items: center; gap: 0.5rem;
        padding: 0.65rem; border-radius: 8px; cursor: pointer;
        transition: background 0.2s;
        &:hover { background: rgba(255,255,255,0.06); }
        &.active { background: rgba(180,83,9,0.15); }
        .icon { width: 1.1rem; height: 1.1rem; flex-shrink: 0; }
        .title { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; }
        .delete-btn {
          flex-shrink: 0; width: 1.5rem; height: 1.5rem; display: flex;
          align-items: center; justify-content: center; border: none;
          background: transparent; color: inherit; opacity: 0; cursor: pointer;
          border-radius: 4px; transition: all 0.2s;
          .delete-icon { width: 0.85rem; height: 0.85rem; }
          &:hover { background: rgba(220,38,38,0.15); color: #dc2626; opacity: 1; }
        }
        &:hover .delete-btn { opacity: 0.7; }
      }
    }

    .stats-panel {
      flex-shrink: 0; padding: 0.75rem 1rem; border-top: 1px solid var(--border);
      .stats-title { font-size: 0.75rem; opacity: 0.6; margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 0.05em; }
      .stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; }
      .stat-item { display: flex; flex-direction: column; gap: 0.1rem; }
      .stat-value { font-size: 1rem; font-weight: 600; color: var(--primary); }
      .stat-label { font-size: 0.7rem; opacity: 0.5; }
    }
  }

  .chat-main {
    flex: 1; display: flex; flex-direction: column;
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 14px; overflow: hidden;

    .messages {
      flex: 1; overflow-y: auto; padding: 1.5rem 2rem;
    }

    .message-wrapper { margin-bottom: 1.25rem; }

    .message {
      display: flex; gap: 0.75rem;
      .avatar {
        width: 36px; height: 36px; border-radius: 50%;
        display: flex; align-items: center; justify-content: center;
        flex-shrink: 0;
        .icon { width: 22px; height: 22px; }
      }
      &.user-message {
        flex-direction: row-reverse;
        .avatar { background: rgba(180,83,9,0.15); color: var(--primary); }
        .bubble { background: var(--primary); color: white; border-radius: 14px 14px 4px 14px; }
      }
      &.agent-message {
        .avatar { background: rgba(59,130,246,0.15); color: #3b82f6; }
      }
    }

    .bubble-wrap { flex: 1; min-width: 0; }
    .bubble {
      display: inline-block; padding: 0.75rem 1rem; border-radius: 14px 14px 14px 4px;
      background: rgba(0,0,0,0.03); max-width: 100%; word-break: break-word;
      line-height: 1.6;
    }

    .message-meta {
      display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.4rem; flex-wrap: wrap;
      .mode-tag {
        font-size: 0.7rem; padding: 0.15rem 0.5rem; border-radius: 4px; font-weight: 500;
        &.mode-single { background: rgba(59,130,246,0.12); color: #3b82f6; }
        &.mode-supervisor { background: rgba(168,85,247,0.12); color: #a855f7; }
      }
      .step-count, .duration { font-size: 0.7rem; opacity: 0.5; }
      .toggle-steps {
        display: flex; align-items: center; gap: 0.25rem;
        font-size: 0.75rem; padding: 0.2rem 0.5rem; border-radius: 4px;
        border: 1px solid var(--border); background: transparent; color: inherit; cursor: pointer;
        transition: all 0.2s;
        &:hover { background: rgba(0,0,0,0.05); }
        .chevron { width: 0.8rem; height: 0.8rem; transition: transform 0.2s; &.rotated { transform: rotate(180deg); } }
      }
    }

    .steps-timeline {
      margin-top: 0.75rem; padding: 0.75rem; border-radius: 10px;
      background: rgba(0,0,0,0.02); border: 1px solid var(--border);
      .step-item {
        padding: 0.6rem 0; border-bottom: 1px dashed var(--border);
        &:last-child { border-bottom: none; }
        .step-header {
          display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.35rem; flex-wrap: wrap;
          .step-badge {
            font-size: 0.65rem; padding: 0.1rem 0.4rem; border-radius: 3px; font-weight: 600; text-transform: uppercase;
            &.badge-thought { background: rgba(59,130,246,0.12); color: #3b82f6; }
            &.badge-action { background: rgba(245,158,11,0.15); color: #f59e0b; }
            &.badge-observation { background: rgba(16,185,129,0.12); color: #10b981; }
            &.badge-final { background: rgba(168,85,247,0.12); color: #a855f7; }
          }
          .step-num { font-size: 0.7rem; opacity: 0.4; font-weight: 600; }
          .step-tool { display: flex; align-items: center; gap: 0.2rem; font-size: 0.75rem; color: #f59e0b; font-weight: 500;
            .tool-icon { width: 0.8rem; height: 0.8rem; }
          }
          .step-duration { font-size: 0.65rem; opacity: 0.4; margin-left: auto; }
        }
        .step-thought, .step-input, .step-observation {
          margin-left: 0.5rem; padding-left: 0.6rem; border-left: 2px solid var(--border);
          .step-label { font-size: 0.65rem; opacity: 0.4; text-transform: uppercase; letter-spacing: 0.05em; }
          p { margin: 0.2rem 0 0; font-size: 0.8rem; line-height: 1.5; opacity: 0.85; }
          pre {
            margin: 0.2rem 0 0; padding: 0.5rem; border-radius: 6px;
            background: rgba(0,0,0,0.04); font-size: 0.75rem; overflow-x: auto;
            white-space: pre-wrap; word-break: break-word; max-height: 200px; overflow-y: auto;
          }
        }
      }
    }

    .streaming-indicator {
      display: flex; align-items: center; gap: 0.5rem; margin-top: 0.5rem;
      font-size: 0.8rem; opacity: 0.6;
      .typing-dots { display: flex; gap: 3px;
        span { width: 6px; height: 6px; border-radius: 50%; background: var(--primary); animation: bounce 1.4s infinite ease-in-out both;
          &:nth-child(1) { animation-delay: -0.32s; }
          &:nth-child(2) { animation-delay: -0.16s; }
        }
      }
    }

    .input-area {
      flex-shrink: 0; padding: 1rem 1.5rem; border-top: 1px solid var(--border);
      display: flex; flex-direction: column; gap: 0.75rem;

      .mode-selector {
        display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;
        .mode-btn {
          display: flex; align-items: center; gap: 0.35rem;
          padding: 0.35rem 0.75rem; border-radius: 8px; border: 1px solid var(--border);
          background: transparent; color: inherit; cursor: pointer; font-size: 0.8rem;
          transition: all 0.2s;
          .icon { width: 0.9rem; height: 0.9rem; }
          &:hover:not(:disabled) { border-color: var(--primary); }
          &.active { background: var(--primary); color: white; border-color: var(--primary); }
          &:disabled { opacity: 0.5; cursor: not-allowed; }
        }
        .user-id-input {
          display: flex; align-items: center; gap: 0.35rem; margin-left: auto;
          padding: 0.3rem 0.6rem; border-radius: 8px; border: 1px solid var(--border);
          .icon { width: 0.85rem; height: 0.85rem; opacity: 0.5; }
          input { border: none; background: transparent; outline: none; font-size: 0.8rem; color: inherit; width: 180px; }
        }
      }

      .input-row {
        display: flex; gap: 0.75rem; align-items: flex-end;
        padding: 0.6rem; border-radius: 12px; border: 1px solid var(--border);
        textarea {
          flex: 1; resize: none; border: none; background: transparent; outline: none;
          padding: 0.4rem; font-size: 0.95rem; color: inherit; font-family: inherit;
          max-height: 120px; line-height: 1.5;
        }
        .send-button {
          width: 2.25rem; height: 2.25rem; display: flex; align-items: center; justify-content: center;
          border: none; border-radius: 8px; background: var(--primary); color: white; cursor: pointer;
          transition: all 0.2s;
          &:hover:not(:disabled) { transform: translateY(-1px); }
          &:disabled { opacity: 0.5; cursor: not-allowed; }
          .icon { width: 1.1rem; height: 1.1rem; }
        }
      }
    }
  }
}

@keyframes bounce {
  0%, 80%, 100% { transform: scale(0); }
  40% { transform: scale(1); }
}

.dark {
  .bubble { background: rgba(255,255,255,0.05); }
  .steps-timeline { background: rgba(255,255,255,0.02); }
  .step-item pre { background: rgba(255,255,255,0.05); }
  .input-row, .user-id-input { background: rgba(255,255,255,0.03); }
}

@media (max-width: 768px) {
  .agent-chat { .chat-container { padding: 0; } .sidebar { display: none; } .chat-main { border-radius: 0; } }
}
</style>
