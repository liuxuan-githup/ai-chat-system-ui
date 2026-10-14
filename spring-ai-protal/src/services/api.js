const BASE_URL = 'http://localhost:1111'

export const chatAPI = {
  // 发送聊天消息
  async sendMessage(data, chatId) {
    try {
      const url = new URL(`${BASE_URL}/ai/chat`)
      if (chatId) {
        url.searchParams.append('chatId', chatId)
      }
      
      const response = await fetch(url, {
        method: 'POST',
        body: data instanceof FormData ? data : 
          new URLSearchParams({ prompt: data })
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      return response.body.getReader()
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 获取聊天历史列表
  async getChatHistory(type = 'chat') {  // 添加类型参数
    try {
      const response = await fetch(`${BASE_URL}/ai/history/${type}`)
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      const chatIds = await response.json()
      // 转换为前端需要的格式
      return chatIds.map(id => ({
        id,
        title: type === 'pdf' ? `PDF对话 ${id.slice(-6)}` : 
               type === 'service' ? `咨询 ${id.slice(-6)}` :
               `对话 ${id.slice(-6)}`
      }))
    } catch (error) {
      console.error('API Error:', error)
      return []
    }
  },

  // 获取特定对话的消息历史
  async getChatMessages(chatId, type = 'chat') {  // 添加类型参数
    try {
      const response = await fetch(`${BASE_URL}/ai/history/${type}/${chatId}`)
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      const messages = await response.json()
      // 添加时间戳
      return messages.map(msg => ({
        ...msg,
        timestamp: new Date() // 由于后端没有提供时间戳，这里临时使用当前时间
      }))
    } catch (error) {
      console.error('API Error:', error)
      return []
    }
  },

  // 删除某条历史记录（若后端不支持，调用方可忽略失败）
  async deleteChat(chatId, type = 'chat') {
    const response = await fetch(`${BASE_URL}/ai/history/${type}/${chatId}`, {
      method: 'DELETE'
    })
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }
    return true
  },

  // 发送面试消息
  async sendGameMessage(prompt, chatId) {
    try {
      const response = await fetch(`${BASE_URL}/ai/game?prompt=${encodeURIComponent(prompt)}&chatId=${chatId}`, {
        method: 'GET',
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      return response.body.getReader()
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 发送客服消息
  async sendServiceMessage(prompt, chatId) {
    try {
      const response = await fetch(`${BASE_URL}/ai/service?prompt=${encodeURIComponent(prompt)}&chatId=${chatId}`, {
        method: 'GET',
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      return response.body.getReader()
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 查询 PDF 入库进度
  async getIngestProgress(taskId) {
    try {
      const response = await fetch(`${BASE_URL}/ai/pdf/ingest/${taskId}`)
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      return response.json()
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 取消 PDF 入库任务
  async cancelIngest(taskId) {
    try {
      const response = await fetch(`${BASE_URL}/ai/pdf/ingest/${taskId}`, {
        method: 'DELETE'
      })
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      return true
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 删除 PDF 对话（含文件与消息）
  async deletePdf(chatId) {
    try {
      const response = await fetch(`${BASE_URL}/ai/pdf/${chatId}`, {
        method: 'DELETE'
      })
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      return true
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 发送 PDF 问答消息
  async sendPdfMessage(prompt, chatId) {
    try {
      const response = await fetch(`${BASE_URL}/ai/pdf/chat?prompt=${encodeURIComponent(prompt)}&chatId=${chatId}`, {
        method: 'GET',
        // 确保使用流式响应
        signal: AbortSignal.timeout(30000) // 30秒超时
      })

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      // 返回可读流
      return response.body.getReader()
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  }
}

// ==================== Agent API ====================
export const agentAPI = {
  /** 单 Agent 同步执行：返回完整结果（含执行轨迹 steps） */
  async execute(prompt, chatId, userId, maxSteps = 15) {
    try {
      const params = new URLSearchParams({ prompt, chatId, maxSteps })
      if (userId) params.append('userId', userId)
      const response = await fetch(`${BASE_URL}/agent/execute?${params}`, { method: 'POST' })
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)
      return response.json()
    } catch (error) {
      console.error('Agent execute error:', error)
      throw error
    }
  },

  /**
   * 单 Agent 流式执行（SSE named events: step/final/error）
   */
  async stream(prompt, chatId, userId, maxSteps = 15) {
    try {
      const params = new URLSearchParams({ prompt, chatId, maxSteps })
      if (userId) params.append('userId', userId)
      const response = await fetch(`${BASE_URL}/agent/stream?${params}`, { method: 'POST' })
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)
      return response.body.getReader()
    } catch (error) {
      console.error('Agent stream error:', error)
      throw error
    }
  },

  /** 多 Agent 协作执行（主管Agent + 子Agent） */
  async supervisor(prompt, chatId, userId) {
    try {
      const params = new URLSearchParams({ prompt, chatId })
      if (userId) params.append('userId', userId)
      const response = await fetch(`${BASE_URL}/agent/supervisor?${params}`, { method: 'POST' })
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)
      return response.json()
    } catch (error) {
      console.error('Agent supervisor error:', error)
      throw error
    }
  },

  /** 查询某个会话的 Agent 执行历史 */
  async listTraces(chatId, limit = 20) {
    try {
      const response = await fetch(`${BASE_URL}/agent/traces/${chatId}?limit=${limit}`)
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)
      const result = await response.json()
      return result.data || []
    } catch (error) {
      console.error('Agent listTraces error:', error)
      return []
    }
  },

  /** 查询某次 Agent 执行的完整步骤 */
  async getTraceSteps(traceId) {
    try {
      const response = await fetch(`${BASE_URL}/agent/trace/${traceId}`)
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)
      const result = await response.json()
      return result.data || []
    } catch (error) {
      console.error('Agent getTraceSteps error:', error)
      return []
    }
  },

  /** 查询某个会话的 Agent 统计指标 */
  async getStats(chatId) {
    try {
      const response = await fetch(`${BASE_URL}/agent/stats/${chatId}`)
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)
      const result = await response.json()
      return result.data || {}
    } catch (error) {
      console.error('Agent getStats error:', error)
      return {}
    }
  },

  /** 获取用户画像 */
  async getProfile(userId) {
    try {
      const response = await fetch(`${BASE_URL}/agent/memory/profile/${userId}`)
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)
      const result = await response.json()
      return result.data || {}
    } catch (error) {
      console.error('Agent getProfile error:', error)
      return {}
    }
  },

  /** 更新用户画像字段 */
  async updateProfile(userId, field, value) {
    try {
      const params = new URLSearchParams({ field, value })
      const response = await fetch(`${BASE_URL}/agent/memory/profile/${userId}?${params}`, { method: 'POST' })
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)
      return true
    } catch (error) {
      console.error('Agent updateProfile error:', error)
      return false
    }
  },

  /** 获取用户实体记忆 */
  async getEntities(userId) {
    try {
      const response = await fetch(`${BASE_URL}/agent/memory/entities/${userId}`)
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)
      const result = await response.json()
      return result.data || {}
    } catch (error) {
      console.error('Agent getEntities error:', error)
      return {}
    }
  },

  /** 清除用户长期记忆 */
  async clearMemory(userId) {
    try {
      const response = await fetch(`${BASE_URL}/agent/memory/${userId}`, { method: 'DELETE' })
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)
      return true
    } catch (error) {
      console.error('Agent clearMemory error:', error)
      return false
    }
  }
}