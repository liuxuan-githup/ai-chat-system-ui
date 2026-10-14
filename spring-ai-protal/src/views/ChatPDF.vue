<template>
  <div class="chat-pdf" :class="{ 'dark': isDark }">
    <div class="chat-container">
      <!-- 左侧边栏 -->
      <div class="sidebar">
        <div class="sidebar-header">
          <a href="#" class="logo-link" @click="handleLogoClick">
            <DocumentTextIcon class="logo" />
            <h1 class="title">ChatPDF</h1>
          </a>
        </div>

        <div class="history-list">
          <div class="history-header">
            <span>历史记录</span>
            <button class="new-chat-btn" @click="startNewChat">
              <PlusIcon class="icon" />
              新聊天
            </button>
          </div>
          <div 
            v-for="chat in chatHistory" 
            :key="chat.id"
            class="history-item"
            :class="{ 'active': currentChatId === chat.id }"
            @click="loadChat(chat.id)"
          >
            <DocumentTextIcon class="icon" />
            <span class="title">{{ chat.title || 'PDF对话' }}</span>
            <button 
              class="delete-btn" 
              title="删除该对话"
              @click.stop="deletePdfChat(chat.id)"
            >
              <TrashIcon class="icon" />
            </button>
          </div>
        </div>
      </div>
      
      <!-- 主要内容区域 -->
      <div class="chat-main">
        <!-- 隐藏的文件选择框：上传界面与分栏界面共用，便于入库失败后重新上传 -->
        <input
          ref="fileInputRef"
          type="file"
          accept=".pdf"
          @change="handleFileUpload"
          class="file-input"
        >

        <!-- 未上传文件时显示上传界面 -->
        <div v-if="!currentPdfName" class="upload-welcome">
          <h1 class="main-title">
            与任何 <span class="highlight">PDF</span> 对话
          </h1>
          <div 
            class="drop-zone"
            @dragover.prevent="handleDragOver"
            @dragleave.prevent="handleDragLeave"
            @drop.prevent="handleDrop"
            :class="{ 
              'dragging': isDragging,
              'uploading': isUploading 
            }"
          >
            <div class="upload-content">
              <!-- 添加上传状态显示 -->
              <div v-if="isUploading" class="upload-status">
                <div class="spinner"></div>
                <div class="upload-progress">
                  <p class="status-text">正在上传文件...</p>
                  <p class="filename">{{ uploadingFileName }}</p>
                </div>
              </div>
              <template v-else>
                <DocumentArrowUpIcon class="upload-icon" />
                <p class="upload-text">点击上传，或将PDF拖拽到此处</p>
                <button 
                  class="upload-button"
                  :class="{ 'uploading': isUploading }"
                  @click="triggerFileInput"
                >
                  <ArrowUpTrayIcon class="icon" />
                  上传PDF
                </button>
              </template>
            </div>
          </div>
        </div>

        <!-- 已上传文件时显示分栏界面 -->
        <div v-else class="split-view">
          <!-- PDF 预览组件 -->
          <PDFViewer 
            :file="pdfFile"
            :fileName="currentPdfName"
          />

          <!-- 聊天区域 -->
          <div class="chat-view">
            <div class="messages" ref="messagesRef">
              <ChatMessage
                v-for="(message, index) in currentMessages"
                :key="index"
                :message="message"
                :is-stream="isStreaming && index === currentMessages.length - 1"
              />
            </div>
            
            <!-- 入库进度提示（异步入库：进度中禁止提问，失败/取消可重新上传） -->
            <div
              v-if="ingestStatus && ingestChatId === currentChatId"
              class="ingest-status"
              :class="ingestStatus.toLowerCase()"
            >
              <div class="ingest-row">
                <ArrowPathIcon v-if="isIngesting" class="ingest-icon spinning" />
                <CheckCircleIcon v-else-if="ingestStatus === 'SUCCESS'" class="ingest-icon" />
                <XCircleIcon v-else class="ingest-icon" />
                <span class="ingest-text">
                  {{ ingestStage }}{{ isIngesting ? ` ${ingestPercent}%` : '' }} {{ ingestMessage }}
                </span>
                <button v-if="isIngesting" class="ingest-cancel" @click="cancelIngestTask">取消</button>
                <button
                  v-else-if="ingestStatus === 'FAILED' || ingestStatus === 'CANCELLED'"
                  class="ingest-retry"
                  @click="triggerFileInput"
                >
                  重新上传
                </button>
              </div>
              <div v-if="isIngesting" class="ingest-bar">
                <div class="ingest-bar-inner" :style="{ width: ingestPercent + '%' }"></div>
              </div>
            </div>

            <div class="input-area">
              <textarea
                v-model="userInput"
                @keydown.enter.prevent="sendMessage()"
                :placeholder="isIngesting ? '文档解析入库中，请稍候...' : '请输入您的问题...'"
                :disabled="isIngesting"
                rows="1"
                ref="inputRef"
              ></textarea>
              <button 
                class="send-button" 
                @click="sendMessage()"
                :disabled="isStreaming || !userInput.trim() || isIngesting"
              >
                <PaperAirplaneIcon class="icon" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick, watch, onUnmounted } from 'vue'
import { useDark } from '@vueuse/core'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { 
  DocumentArrowUpIcon,
  DocumentTextIcon,
  PaperAirplaneIcon,
  ArrowUpTrayIcon,
  PlusIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  TrashIcon,
  CheckCircleIcon,
  XCircleIcon
} from '@heroicons/vue/24/outline'
import ChatMessage from '../components/ChatMessage.vue'
import { chatAPI } from '../services/api'
import { useRouter } from 'vue-router'
import PDFViewer from '../components/PDFViewer.vue'

const isDark = useDark()
const router = useRouter()
const messagesRef = ref(null)
const inputRef = ref(null)
const userInput = ref('')
const isStreaming = ref(false)
const isUploading = ref(false)
const currentChatId = ref(null)
const currentMessages = ref([])
const chatHistory = ref([])
const currentPdfName = ref('')
const isDragging = ref(false)
const BASE_URL = 'http://localhost:1111'

// PDF 异步入库状态（后端改异步后：上传返回 taskId，轮询进度，入库完成才能提问）
const ingestTaskId = ref('')
const ingestChatId = ref('')      // 入库任务所属对话，避免切换对话后误禁输入
const ingestStatus = ref('')      // PENDING / RUNNING / SUCCESS / FAILED / CANCELLED
const ingestPercent = ref(0)
const ingestStage = ref('')
const ingestMessage = ref('')
const ingestPollTimer = ref(null)
// 入库进行中（此时禁止提问）
const isIngesting = computed(() =>
  (ingestStatus.value === 'PENDING' || ingestStatus.value === 'RUNNING') &&
  ingestChatId.value === currentChatId.value
)

// 配置 marked
marked.setOptions({
  breaks: true,
  gfm: true,
  sanitize: false
})

// 自动调整输入框高度
const adjustTextareaHeight = () => {
  const textarea = inputRef.value
  if (textarea) {
    textarea.style.height = 'auto'
    textarea.style.height = textarea.scrollHeight + 'px'
  }
}

// 滚动到底部
const scrollToBottom = async () => {
  await nextTick()
  if (messagesRef.value) {
    messagesRef.value.scrollTop = messagesRef.value.scrollHeight
  }
}

// 添加下载状态
const isDownloadingPdf = ref(false)

// 添加 pdfFile ref
const pdfFile = ref(null)

// 修改资源清理函数
const cleanupResources = () => {
  currentPdfName.value = ''
  currentMessages.value = []
  pdfFile.value = null
  currentChatId.value = null
  isDownloadingPdf.value = false
  isUploading.value = false
  uploadingFileName.value = ''
  userInput.value = ''
  isStreaming.value = false
  
  // 重置输入框高度
  if (inputRef.value) {
    inputRef.value.style.height = 'auto'
  }
}

// 修改 logo 点击处理
const handleLogoClick = (event) => {
  event.preventDefault()
  cleanupResources()
  router.push('/')
}

// 修改 startNewChat 方法
const startNewChat = () => {
  try {
    // 清理所有状态
    cleanupResources()
    
    // 重置文件相关状态
    pdfFile.value = null
    currentPdfName.value = ''
    currentChatId.value = null
    
    // 重置消息
    currentMessages.value = []
    
    // 重置上传状态
    isUploading.value = false
    uploadingFileName.value = ''

    // 重置入库轮询状态
    resetIngestState()
    
    // 重置输入
    userInput.value = ''
    if (inputRef.value) {
      inputRef.value.style.height = 'auto'
    }
    
    // 重置滚动位置
    if (messagesRef.value) {
      messagesRef.value.scrollTop = 0
    }
  } catch (error) {
    console.error('开始新对话失败:', error)
  }
}

// 修改 loadChat 方法
const loadChat = async (chatId) => {
  if (!chatId) return
  
  cleanupResources()
  currentChatId.value = chatId
  
  try {
    // 加载消息历史
    const messages = await chatAPI.getChatMessages(chatId, 'pdf')
    currentMessages.value = messages.map(msg => ({
      ...msg,
      isMarkdown: msg.role === 'assistant'
    }))

    // 从服务器获取 PDF
    isDownloadingPdf.value = true
    const response = await fetch(`${BASE_URL}/ai/pdf/file/${chatId}`)
    if (!response.ok) throw new Error('获取 PDF 失败')
    
    // 获取文件名
    const contentDisposition = response.headers.get('content-disposition')
    let filename = 'document.pdf'
    if (contentDisposition) {
      const matches = contentDisposition.match(/filename=["']?([^"']+)["']?/)
      if (matches && matches[1]) {
        filename = decodeURIComponent(matches[1])
      }
    }
    
    // 更新当前文件名和历史记录中的标题
    currentPdfName.value = filename
    const chatIndex = chatHistory.value.findIndex(c => c.id === chatId)
    if (chatIndex !== -1) {
      chatHistory.value[chatIndex].title = filename
    }
    
    const blob = await response.blob()
    pdfFile.value = new File([blob], filename, { type: 'application/pdf' })
  } catch (error) {
    console.error('加载失败:', error)
    const errorMessage = {
      role: 'assistant',
      content: '加载失败，请重试。',
      timestamp: new Date(),
      isMarkdown: true
    }
    currentMessages.value.push(errorMessage)
  } finally {
    isDownloadingPdf.value = false
  }
}

// 加载聊天历史
const loadChatHistory = async () => {
  try {
    const history = await chatAPI.getChatHistory('pdf')
    chatHistory.value = history || []
    if (history && history.length > 0) {
      await loadChat(history[0].id)
    }
  } catch (error) {
    console.error('加载聊天历史失败:', error)
    chatHistory.value = []
  }
}

// 删除 PDF 对话
const deletePdfChat = async (chatId) => {
  if (!chatId) return
  if (!window.confirm('确定要删除该 PDF 对话吗？文件和聊天记录将一并删除。')) return

  try {
    await chatAPI.deletePdf(chatId)

    // 从历史记录中移除
    const index = chatHistory.value.findIndex(c => c.id === chatId)
    if (index !== -1) {
      chatHistory.value.splice(index, 1)
    }

    // 如果删除的是当前对话，重置界面
    if (currentChatId.value === chatId) {
      startNewChat()
      // 加载剩余的第一条记录
      if (chatHistory.value.length > 0) {
        await loadChat(chatHistory.value[0].id)
      }
    }
  } catch (error) {
    console.error('删除 PDF 对话失败:', error)
    alert('删除失败，请重试')
  }
}

// 停止入库轮询
const stopIngestPolling = () => {
  if (ingestPollTimer.value) {
    clearInterval(ingestPollTimer.value)
    ingestPollTimer.value = null
  }
}

// 重置入库状态
const resetIngestState = () => {
  stopIngestPolling()
  ingestTaskId.value = ''
  ingestChatId.value = ''
  ingestStatus.value = ''
  ingestPercent.value = 0
  ingestStage.value = ''
  ingestMessage.value = ''
}

// 取消入库任务
const cancelIngestTask = async () => {
  if (!ingestTaskId.value) return
  try {
    await chatAPI.cancelIngest(ingestTaskId.value)
    stopIngestPolling()
    ingestStatus.value = 'CANCELLED'
    ingestMessage.value = '已取消入库，可重新上传'
  } catch (error) {
    console.error('取消入库失败:', error)
    alert('取消失败，请重试')
  }
}

// 轮询入库进度（1.5s 一次，最长 5 分钟）
const startIngestWatch = (taskId) => {
  return new Promise((resolve) => {
    resetIngestState()
    ingestTaskId.value = taskId
    ingestChatId.value = currentChatId.value
    ingestStatus.value = 'PENDING'
    ingestStage.value = '入库中'
    ingestMessage.value = '已提交入库任务'
    ingestPercent.value = 0

    const startTime = Date.now()
    const MAX_DURATION = 5 * 60 * 1000

    const finish = (status, msg) => {
      stopIngestPolling()
      ingestStatus.value = status
      if (msg !== undefined) ingestMessage.value = msg
      resolve(status)
    }

    ingestPollTimer.value = setInterval(async () => {
      try {
        const res = await chatAPI.getIngestProgress(taskId)
        if (!res || res.ok !== 1) {
          finish('FAILED', res?.msg || '查询入库进度失败')
          return
        }

        const p = res.data
        if (!p) {
          finish('FAILED', '查询入库进度失败')
          return
        }

        ingestPercent.value = p.percent || 0
        ingestStage.value = p.stage || ''
        ingestMessage.value = p.message || ''

        if (p.status === 'SUCCESS') {
          ingestPercent.value = 100
          finish('SUCCESS', '解析完成，可以开始提问了')
          currentMessages.value.push({
            role: 'assistant',
            content: '解析完成，可以开始提问了。',
            timestamp: new Date(),
            isMarkdown: true
          })
          await scrollToBottom()
          return
        }
        if (p.status === 'FAILED') {
          finish('FAILED', p.message || '入库失败，请重新上传')
          return
        }
        if (p.status === 'CANCELLED') {
          finish('CANCELLED', '已取消入库，可重新上传')
          return
        }

        // 超时保护
        if (Date.now() - startTime > MAX_DURATION) {
          finish('FAILED', '入库超时，请重新上传')
        }
      } catch (error) {
        console.error('查询入库进度失败:', error)
        finish('FAILED', '查询入库进度失败，请重试')
      }
    }, 1500)
  })
}

// 上传 PDF 并跟踪异步入库进度
const uploadPdfFile = async (file) => {
  console.log('[PDF上传] 选择的文件:', file.name, 'type:', file.type, 'size:', file.size)

  // 检查是否为 PDF 文件（部分来源的文件 type 可能为空，按扩展名兜底判断）
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  if (!isPdf) {
    alert('请上传 PDF 文件')
    return
  }

  isUploading.value = true
  uploadingFileName.value = file.name

  try {
    const formData = new FormData()
    formData.append('file', file)

    // 生成临时 chatId 或使用现有的
    const uploadChatId = currentChatId.value || `pdf_${Date.now()}`

    const response = await fetch(`${BASE_URL}/ai/pdf/upload/${uploadChatId}`, {
      method: 'POST',
      body: formData
    })

    // 业务失败可能返回 200 + ok:0，也可能是 4xx/5xx
    let data = null
    try {
      data = await response.json()
    } catch (e) {
      data = null
    }

    if (!response.ok || !data || data.ok !== 1) {
      const msg = (data && data.msg) || ''
      // 入库队列满：友好提示并允许重试，不提示“服务器错误”
      if (msg.includes('入库任务过多')) {
        resetIngestState()
        ingestStatus.value = 'FAILED'
        ingestMessage.value = msg
        alert(msg || '当前入库任务过多，请稍后重试')
        return
      }
      throw new Error(msg || `上传失败: ${response.status}`)
    }

    // 保存 chatId 与文件信息，立即展示 PDF 预览
    currentChatId.value = data.chatId || uploadChatId
    currentPdfName.value = file.name
    pdfFile.value = file

    // 更新聊天历史
    const newChat = {
      id: currentChatId.value,
      title: `PDF对话: ${file.name.slice(0, 20)}${file.name.length > 20 ? '...' : ''}`
    }
    if (!chatHistory.value.some(chat => chat.id === currentChatId.value)) {
      chatHistory.value = [newChat, ...chatHistory.value]
    }

    // 重置消息并提示正在入库
    currentMessages.value = [{
      role: 'assistant',
      content: `已上传 PDF 文件: ${file.name}，正在解析入库，请稍候...`,
      timestamp: new Date(),
      isMarkdown: true
    }]

    // 上传响应的 data 为 taskId，轮询入库进度，入库完成后才能提问
    const taskId = data.data
    if (taskId) {
      await startIngestWatch(taskId)
    } else {
      // 兼容旧逻辑：没有 taskId 时视为已完成
      resetIngestState()
      ingestStatus.value = 'SUCCESS'
    }
  } catch (error) {
    console.error('上传失败:', error)
    resetIngestState()
    ingestStatus.value = 'FAILED'
    ingestMessage.value = error.message || '文件上传失败'
    alert('文件上传失败，请重试')
  } finally {
    isUploading.value = false
    uploadingFileName.value = ''
  }
}

// 处理文件拖放
const handleDrop = async (event) => {
  event.preventDefault()
  isDragging.value = false
  
  const files = event.dataTransfer.files
  if (files.length === 0) return
  
  // 获取第一个文件
  const file = files[0]
  
  await uploadPdfFile(file)
}

// 处理拖拽悬停
const handleDragOver = (event) => {
  event.preventDefault()
  isDragging.value = true
}

// 处理拖拽离开
const handleDragLeave = (event) => {
  event.preventDefault()
  isDragging.value = false
}

const fileInputRef = ref(null)
const triggerFileInput = () => {
  console.log('[PDF上传] 触发文件选择')
  if (fileInputRef.value) {
    fileInputRef.value.click()
  }
}

// 添加上传文件名状态（如果还没有的话）
const uploadingFileName = ref('')

// 修改 sendMessage 方法
const sendMessage = async () => {
  if (!userInput.value.trim() || isStreaming.value || isIngesting.value) return
  
  // 添加用户消息到聊天记录
  const userMessage = {
    role: 'user',
    content: userInput.value,
    timestamp: new Date()
  }
  currentMessages.value.push(userMessage)
  
  // 清空输入框并调整高度
  const input = userInput.value
  userInput.value = ''
  if (inputRef.value) {
    inputRef.value.style.height = 'auto'
  }
  
  // 滚动到底部
  await scrollToBottom()
  
  // 添加一个空的助手消息作为流式响应的容器
  const assistantMessageIndex = currentMessages.value.length
  currentMessages.value.push({
    role: 'assistant',
    content: '',
    timestamp: new Date(),
    isMarkdown: true
  })
  
  try {
    isStreaming.value = true
    
    // 发送请求到服务器
    const reader = await chatAPI.sendPdfMessage(input, currentChatId.value)
    const decoder = new TextDecoder()
    let result = ''
    
    // 处理流式响应
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      
      const chunk = decoder.decode(value, { stream: true })
      console.log('收到流式响应块:', chunk)
      result += chunk
      
      // 使用索引直接替换整个消息对象，强制触发响应式更新
      currentMessages.value[assistantMessageIndex] = {
        role: 'assistant',
        content: result,
        timestamp: new Date(),
        isMarkdown: true
      }
      
      // 确保 DOM 更新并滚动到底部
      await nextTick()
      await scrollToBottom()
    }
    
  } catch (error) {
    console.error('发送消息失败:', error)
    currentMessages.value[assistantMessageIndex] = {
      role: 'assistant',
      content: '发送消息失败，请重试。',
      timestamp: new Date(),
      isMarkdown: true
    }
  } finally {
    isStreaming.value = false
    await scrollToBottom()
  }
}

// 处理文件选择上传
const handleFileUpload = async (event) => {
  const files = event.target.files
  if (files.length === 0) return

  await uploadPdfFile(files[0])

  // 清空文件输入，允许重新选择同一文件
  event.target.value = ''
}

// 监听清理事件
onMounted(() => {
  loadChatHistory()
  adjustTextareaHeight()
})

onUnmounted(() => {
  // 移除事件监听器
  window.removeEventListener('cleanupChatPDF', cleanupResources)
  // 停止入库轮询，避免组件卸载后仍发起请求
  stopIngestPolling()
})
</script>

<style scoped lang="scss">
.chat-pdf {
  position: fixed;
  top: 64px;
  left: var(--sidebar-width);
  right: 0;
  bottom: 0;
  display: flex;
  background: var(--bg-color);
  overflow: hidden;

  .chat-container {
    flex: 1;
    display: flex;
    max-width: 1800px;
    width: 100%;
    margin: 0 auto;
    padding: 1.5rem 2rem;
    gap: 1.5rem;
    height: 100%;
    overflow: hidden;
  }

  .sidebar {
    width: 300px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
    
    .sidebar-header {
      padding: 1.5rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      border-bottom: 1px solid var(--border);

      .logo-link {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        text-decoration: none;
        color: inherit;
        transition: opacity 0.2s;
        
        &:hover {
          opacity: 0.8;
        }
      }

      .logo {
        width: 2rem;
        height: 2rem;
        color: var(--primary);
      }

      .title {
        font-size: 1.5rem;
        font-weight: bold;
        color: var(--primary);
      }
    }
    
    .history-list {
      flex: 1;
      overflow-y: auto;
      padding: 1rem 0;
      
      .history-header {
        padding: 0.5rem 1.5rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        
        span {
          font-size: 0.875rem;
          font-weight: 500;
          color: #666;
          text-transform: uppercase;
        }

        .new-chat-btn {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.5rem 0.75rem;
          border: none;
          border-radius: 10px;
          background: var(--primary);
          color: white;
          font-size: 0.875rem;
          cursor: pointer;
          transition: all 0.2s;

          &:hover {
            background: var(--primary-hover);
          }

          .icon {
            width: 1rem;
            height: 1rem;
          }
        }
      }
      
      .history-item {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.75rem 1.5rem;
        cursor: pointer;
        transition: background-color 0.2s;
        
        &:hover {
          background: rgba(0, 0, 0, 0.05);
        }
        
        &.active {
          background: rgba(180, 83, 9, 0.12);
          
          .icon {
            color: var(--primary);
          }
          
          .title {
            color: var(--primary);
          }
        }
        
        .icon {
          width: 1.25rem;
          height: 1.25rem;
          color: var(--text-color);
          opacity: 0.7;
        }
        
        .title {
          flex: 1;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          color: var(--text-color);
        }

        .delete-btn {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 1.75rem;
          height: 1.75rem;
          border: none;
          border-radius: 6px;
          background: transparent;
          color: var(--text-color);
          opacity: 0;
          cursor: pointer;
          transition: all 0.2s;

          .icon {
            width: 1rem;
            height: 1rem;
          }

          &:hover {
            background: rgba(220, 38, 38, 0.12);
            color: #dc2626;
            opacity: 1;
          }
        }

        &:hover .delete-btn {
          opacity: 0.7;
        }
      }
    }
  }

  .chat-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    overflow: hidden;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);

    // 隐藏的文件选择框，由“上传PDF”/“重新上传”按钮触发
    .file-input {
      display: none;
    }

    .pdf-header {
      flex-shrink: 0;
      padding: 1rem 2rem;
      border-bottom: 1px solid var(--border);
      background: var(--surface);
      display: flex;
      align-items: center;
      gap: 0.75rem;

      .icon {
        width: 1.5rem;
        height: 1.5rem;
        color: var(--primary);
      }

      .filename {
        font-size: 1rem;
        color: var(--text-color);
      }
    }
    
    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 2rem;

      .empty-state {
        height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        color: #999;
        gap: 1rem;

        .big-icon {
          width: 4rem;
          height: 4rem;
          color: #ccc;
        }
      }
    }

    .ingest-status {
      flex-shrink: 0;
      padding: 0.75rem 2rem;
      border-top: 1px solid var(--border);
      background: var(--surface);

      .ingest-row {
        display: flex;
        align-items: center;
        gap: 0.5rem;

        .ingest-icon {
          width: 1.25rem;
          height: 1.25rem;
          flex-shrink: 0;
        }

        .ingest-text {
          flex: 1;
          font-size: 0.875rem;
          color: var(--text-color);
        }

        .ingest-cancel,
        .ingest-retry {
          flex-shrink: 0;
          border: 1px solid var(--border);
          background: transparent;
          color: inherit;
          border-radius: 8px;
          padding: 0.25rem 0.75rem;
          font-size: 0.8125rem;
          cursor: pointer;
          transition: all 0.2s;

          &:hover {
            border-color: var(--primary);
            color: var(--primary);
          }
        }
      }

      .ingest-bar {
        margin-top: 0.5rem;
        height: 4px;
        border-radius: 2px;
        background: var(--border);
        overflow: hidden;

        .ingest-bar-inner {
          height: 100%;
          border-radius: 2px;
          background: var(--primary);
          transition: width 0.3s ease;
        }
      }

      &.pending .ingest-icon,
      &.running .ingest-icon {
        color: var(--primary);
      }

      &.success .ingest-icon,
      &.success .ingest-text {
        color: #16a34a;
      }

      &.failed .ingest-icon,
      &.failed .ingest-text {
        color: #dc2626;
      }

      &.cancelled .ingest-icon,
      &.cancelled .ingest-text {
        color: #999;
      }

      .spinning {
        animation: spin 1s linear infinite;
      }
    }
    
    .input-area {
      flex-shrink: 0;
      padding: 1.5rem 2rem;
      background: var(--surface);
      border-top: 1px solid var(--border);
      display: flex;
      gap: 1rem;
      align-items: flex-end;
      
      textarea {
        flex: 1;
        resize: none;
        border: 1px solid var(--border);
        background: var(--bg-color);
        border-radius: 12px;
        padding: 1rem;
        color: inherit;
        font-family: inherit;
        font-size: 1rem;
        line-height: 1.5;
        max-height: 150px;

        &:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        
        &:focus {
          outline: none;
          border-color: var(--primary);
          box-shadow: 0 0 0 2px rgba(180, 83, 9, 0.15);
        }

        &:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }
      }
      
      .send-button {
        background: var(--primary);
        color: white;
        border: none;
        border-radius: 10px;
        width: 2.5rem;
        height: 2.5rem;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background-color 0.2s;
        
        &:hover:not(:disabled) {
          background: var(--primary-hover);
        }
        
        &:disabled {
          background: var(--border);
          cursor: not-allowed;
          opacity: 0.7;
        }
        
        .icon {
          width: 1.25rem;
          height: 1.25rem;
        }
      }
    }
  }
}

.dark {
  .sidebar {
    background: var(--surface);

    .sidebar-header {
      border-bottom-color: var(--border);
    }

    .history-list {
      .history-header {
        span {
          opacity: 0.8;
        }

        .new-chat-btn {
          background: var(--primary);

          &:hover {
            background: var(--primary-hover);
          }
        }
      }

      .history-item {
        &:hover {
          background: rgba(255, 255, 255, 0.06);
        }

        &.active {
          background: rgba(245, 158, 11, 0.15);
        }

        .icon {
          opacity: 0.8;
        }

        .title {
          color: var(--text-color);
        }
      }
    }
  }
  
  .chat-main {
    background: var(--surface);
    
    .pdf-header {
      background: rgba(30, 30, 30, 0.98);
      border-bottom-color: rgba(255, 255, 255, 0.05);

      .icon {
        color: #999;
      }

      .filename {
        color: #fff;
      }
    }

    .messages {
      .empty-state {
        color: #666;

        .big-icon {
          color: #444;
        }
      }
    }

    .input-area {
      background: rgba(30, 30, 30, 0.98);
      border-top-color: rgba(255, 255, 255, 0.05);
      
      textarea {
        background: rgba(50, 50, 50, 0.95);
        border-color: rgba(255, 255, 255, 0.1);
        color: white;
        
        &:focus {
          border-color: #666;
          box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.1);
        }

        &:disabled {
          background: rgba(30, 30, 30, 0.95);
        }
      }
    }
  }
}

.upload-welcome {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  gap: 3rem;

  .main-title {
    font-size: 3rem;
    font-weight: bold;
    text-align: center;
    color: var(--text-color);

    .highlight {
      color: var(--primary);
    }
  }

  .drop-zone {
    width: 100%;
    max-width: 600px;
    min-height: 300px;
    border: 2px dashed var(--border);
    border-radius: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.3s ease;
    background: var(--bg-color);

    &.dragging {
      border-color: var(--primary);
      background: rgba(180, 83, 9, 0.06);
    }

    &.uploading {
      border-style: dashed;
      border-color: var(--primary);
      background: rgba(180, 83, 9, 0.06);
    }

    .upload-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1rem;
      padding: 2rem;

      .upload-status {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1.5rem;

        .spinner {
          width: 48px;
          height: 48px;
          border: 4px solid rgba(180, 83, 9, 0.15);
          border-left-color: var(--primary);
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        .upload-progress {
          text-align: center;

          .status-text {
            font-size: 1.25rem;
            color: var(--primary);
            margin-bottom: 0.5rem;
          }

          .filename {
            font-size: 0.875rem;
            color: var(--text-color);
            opacity: 0.8;
            max-width: 300px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }
        }
      }

      .upload-icon {
        width: 4rem;
        height: 4rem;
        color: var(--primary);
      }

      .upload-text {
        font-size: 1.25rem;
        color: var(--text-color);
        opacity: 0.8;
      }

      .file-input {
        display: none;
      }

      .upload-button {
        background: var(--primary);
        color: white;
        border: none;
        padding: 0.75rem 2rem;
        border-radius: 12px;
        font-size: 1rem;
        font-weight: 500;
        display: flex;
        align-items: center;
        gap: 0.5rem;
        cursor: pointer;
        transition: all 0.2s ease;

        &:hover {
          background: var(--primary-hover);
        }

        &.uploading {
          opacity: 0.7;
          cursor: not-allowed;
        }

        .icon {
          width: 1.25rem;
          height: 1.25rem;
        }
      }
    }
  }
}

.dark {
  .upload-welcome {
    .drop-zone {
      border-color: var(--border);
      background: var(--bg-color);

      &.dragging {
        border-color: var(--primary);
        background: rgba(245, 158, 11, 0.08);
      }

      &.uploading {
        border-color: var(--primary);
        background: rgba(245, 158, 11, 0.08);
      }

      .upload-content {
        .upload-status {
          .spinner {
            border-color: rgba(245, 158, 11, 0.2);
            border-left-color: var(--primary);
          }

          .upload-progress {
            .status-text {
              color: var(--primary);
            }

            .filename {
              opacity: 0.8;
            }
          }
        }
      }
    }
  }
}

.split-view {
  flex: 1;
  display: flex;
  overflow: hidden;

  .pdf-view {
    flex: 1;
    max-width: 50%;
    display: flex;
    flex-direction: column;
    border-right: 1px solid rgba(0, 0, 0, 0.1);
    background: #fff;

    .pdf-header {
      padding: 1rem 1.5rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      background: #f8f9fa;
      border-bottom: 1px solid rgba(0, 0, 0, 0.1);

      .icon {
        width: 1.5rem;
        height: 1.5rem;
        color: #666;
      }

      .filename {
        flex: 1;
        font-weight: 500;
        color: #333;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .page-control {
        display: flex;
        align-items: center;
        gap: 0.5rem;

        .page-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 2rem;
          height: 2rem;
          border: none;
          border-radius: 0.375rem;
          background: #fff;
          color: #666;
          cursor: pointer;
          transition: all 0.2s;

          &:hover:not(:disabled) {
            background: #f0f0f0;
            color: #333;
          }

          &:disabled {
            opacity: 0.5;
            cursor: not-allowed;
          }

          .icon {
            width: 1.25rem;
            height: 1.25rem;
          }
        }

        .page-info {
          font-size: 0.875rem;
          color: #666;
          min-width: 4rem;
          text-align: center;
        }
      }
    }

    .pdf-content {
      position: relative;  // 添加相对定位
      flex: 1;
      overflow-y: auto;
      background: #f1f1f1;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1rem;

      .pdf-loading {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1rem;
        z-index: 10;  // 确保加载提示在最上层
        background: rgba(255, 255, 255, 0.9);  // 添加半透明背景
        padding: 2rem;
        border-radius: 1rem;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);

        .loading-spinner {
          width: 48px;
          height: 48px;
          border: 4px solid rgba(0, 124, 240, 0.1);
          border-left-color: #007CF0;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        .loading-text {
          color: #666;
          font-size: 1rem;
          font-weight: 500;
        }
      }

      canvas {
        background: #fff;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
        max-width: 100%;
        height: auto !important;
        flex-shrink: 0;
      }
    }
  }

  .chat-view {
    flex: 1;
    min-width: 400px;
    max-width: 50%;
    display: flex;
    flex-direction: column;
    background: var(--surface);

    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 1.5rem;
    }

    .input-area {
      flex-shrink: 0;
      padding: 1.5rem 2rem;
      background: var(--surface);
      border-top: 1px solid var(--border);
      display: flex;
      gap: 1rem;
      align-items: flex-end;
      
      textarea {
        flex: 1;
        resize: none;
        border: 1px solid var(--border);
        background: var(--bg-color);
        border-radius: 12px;
        padding: 1rem;
        color: inherit;
        font-family: inherit;
        font-size: 1rem;
        line-height: 1.5;
        max-height: 150px;
        
        &:focus {
          outline: none;
          border-color: var(--primary);
          box-shadow: 0 0 0 2px rgba(180, 83, 9, 0.15);
        }

        &:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }
      }
      
      .send-button {
        background: var(--primary);
        color: white;
        border: none;
        border-radius: 10px;
        width: 2.5rem;
        height: 2.5rem;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background-color 0.2s;
        
        &:hover:not(:disabled) {
          background: var(--primary-hover);
        }
        
        &:disabled {
          background: var(--border);
          cursor: not-allowed;
          opacity: 0.7;
        }
        
        .icon {
          width: 1.25rem;
          height: 1.25rem;
        }
      }
    }
  }
}

.dark {
  .split-view {
    .pdf-view {
      border-right-color: rgba(255, 255, 255, 0.1);
      background: #1a1a1a;

      .pdf-header {
        background: rgba(30, 30, 30, 0.98);
        border-bottom-color: rgba(255, 255, 255, 0.1);

        .icon {
          color: #999;
        }

        .filename {
          color: #fff;
        }

        .page-control {
          .page-btn {
            background: rgba(255, 255, 255, 0.1);
            color: #999;

            &:hover:not(:disabled) {
              background: rgba(255, 255, 255, 0.2);
              color: #fff;
            }
          }

          .page-info {
            color: #999;
          }
        }
      }

      .pdf-content {
        background: #0d0d0d;

        .pdf-loading {
          .loading-spinner {
            border-color: rgba(0, 124, 240, 0.2);
            border-left-color: #007CF0;
          }

          .loading-text {
            color: #999;
          }
        }

        canvas {
          background: #1a1a1a;
        }
      }
    }

    .chat-view {
      background: #1a1a1a;
    }
  }
}

@media (max-width: 1024px) {
  .split-view {
    flex-direction: column;

    .pdf-view {
      height: 50vh;
      border-right: none;
      border-bottom: 1px solid rgba(0, 0, 0, 0.1);
    }

    .chat-view {
      width: 100%;
      min-width: 0;
      height: 50vh;
    }
  }

  .dark .split-view .pdf-view {
    border-bottom-color: rgba(255, 255, 255, 0.1);
  }
}

@media (max-width: 768px) {
  .chat-pdf {
    .chat-container {
      padding: 0;
    }
    
    .sidebar {
      display: none;
    }
    
    .chat-main {
      border-radius: 0;
    }
  }
}

// 添加动画
@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
</style> 