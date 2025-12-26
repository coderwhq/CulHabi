import request from '~/api/request';
import config from '~/config';

const app = getApp();
const { asrUrl } = config;

Page({
  data: {
    messages: [],
    inputValue: '',
    isInputEmpty: true,
    isLoading: false,
    isStreaming: false, // true if receiving SSE events
    workspaceId: '',
    chatId: '', // Session ID for the current chat
    scrollIntoView: '',
    bottomAnchorId: 'bottom-anchor',
    isIphoneX: false,
    expandedBlocks: {},
    isRecording: false,
    isRecognizing: false,
    voiceMode: false
  },

  onLoad() {
    this.checkIphoneX();
    this.bindEvents();
    this.initRecorder();
    this.initWorkspace();
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        value: 'chat'
      })
    }
  },

  checkIphoneX() {
    const sysInfo = wx.getSystemInfoSync();
    if (sysInfo.model.includes('iPhone X') || sysInfo.model.includes('iPhone 1') || sysInfo.model.includes('iPhone 1')) {
      this.setData({ isIphoneX: true });
    }
  },

  toggleVoiceMode() {
    this.setData({
      voiceMode: !this.data.voiceMode
    })
  },

  async initWorkspace() {
    const currentChild = app.globalData.currentChild;
    if (!currentChild) {
      // If no child selected, maybe redirect or show error? 
      // For now, try to fetch children if not present, similar to home page
      await app.fetchChildrenOnLaunch();
    }
    
    const child = app.globalData.currentChild;
    if (child) {
      this.fetchWorkspace(child.id);
    } else {
      wx.showToast({
        title: '请先选择孩子',
        icon: 'none'
      });
    }
  },

  async fetchWorkspace(childId) {
    try {
      const res = await request(`/workspace/child/${childId}`, 'GET');
      if (res.data && res.data.data) {
        this.setData({ workspaceId: res.data.data.id });
      }
    } catch (err) {
      console.error('Fetch workspace failed', err);
    }
  },

  onInput(e) {
    const value = e.detail.value || ''
    this.setData({ 
      inputValue: value,
      isInputEmpty: !value.trim()
    });
  },

  initRecorder() {
    if (this.recorderManager) return

    const recorderManager = wx.getRecorderManager()
    recorderManager.onStop((res) => {
      if (this.ignoreRecordStop) {
        this.ignoreRecordStop = false
        return
      }
      this.handleRecordStop(res)
    })
    recorderManager.onError((err) => {
      console.error('Recorder error', err)
      this.setData({ isRecording: false })
      wx.showToast({
        title: '录音失败，请重试',
        icon: 'none'
      })
    })

    this.recorderManager = recorderManager
  },

  ensureRecordPermission() {
    return new Promise((resolve, reject) => {
      wx.getSetting({
        success: (res) => {
          if (res.authSetting && res.authSetting['scope.record']) {
            resolve(true)
            return
          }
          wx.authorize({
            scope: 'scope.record',
            success: () => resolve(true),
            fail: () => {
              wx.showModal({
                title: '需要录音权限',
                content: '请在设置中允许录音权限，用于语音输入',
                confirmText: '去设置',
                success: (modalRes) => {
                  if (modalRes.confirm) {
                    wx.openSetting()
                  }
                }
              })
              reject(new Error('record permission denied'))
            }
          })
        },
        fail: (err) => reject(err)
      })
    })
  },

  async startRecording() {
    const { isRecording, isRecognizing, isLoading, isStreaming } = this.data
    if (isRecording || isRecognizing || isLoading || isStreaming) return

    this.initRecorder()

    try {
      await this.ensureRecordPermission()
    } catch (err) {
      return
    }

    this.setData({ isRecording: true })
    this.recorderManager.start({
      duration: 60000,
      format: 'mp3'
    })
  },

  stopRecording() {
    if (!this.data.isRecording || !this.recorderManager) return
    this.setData({ isRecording: false })
    this.recorderManager.stop()
  },

  handleRecordStop(res = {}) {
    if (this.data.isRecording) {
      this.setData({ isRecording: false })
    }

    const tempFilePath = res.tempFilePath
    if (!tempFilePath) {
      wx.showToast({
        title: '录音失败，请重试',
        icon: 'error'
      })
      return
    }

    if (res.duration && res.duration < 500) {
      wx.showToast({
        title: '录音时间太短',
        icon: 'none'
      })
      return
    }

    this.recognizeAudio(tempFilePath)
  },

  recognizeAudio(filePath) {
    this.setData({ isRecognizing: true })
    wx.showLoading({ title: '识别中，请稍后...', mask: true })
    wx.uploadFile({
      url: `${asrUrl}/offline/recognize`,
      filePath,
      name: 'file',
      success: (res) => {
        res.data = JSON.parse(res.data || '{}')
        if (res.statusCode !== 200 || !res.data || res.data.success !== true) {
          wx.showToast({
            title: '识别失败，请稍后再试',
            icon: 'error'
          })
          return
        }

        const recognizedText = res.data.results[0]?.text || ''
        if (!recognizedText) {
          wx.showToast({
            title: '未识别到内容',
            icon: 'error'
          })
          return
        }

        this.setData({
          inputValue: recognizedText,
          isInputEmpty: !recognizedText.trim(),
          voiceMode: false // Switch back to keyboard mode to show text
        })
      },
      fail: (err) => {
        console.error('ASR request failed', err)
        wx.showToast({
          title: '识别失败，请检查网络',
          icon: 'error'
        })
      },
      complete: () => {
        wx.hideLoading()
        this.setData({ isRecognizing: false })
      }
    })
  },

  async sendMessage() {
    const { inputValue, workspaceId, chatId, isLoading, isRecording, isRecognizing } = this.data;
    const queryText = (inputValue || '').trim()
    
    if (!queryText || isLoading || this.data.isStreaming || isRecording || isRecognizing) return;
    if (!workspaceId) {
      wx.showToast({ title: '未找到工作区信息', icon: 'none' });
      return;
    }

    const now = Date.now()
    // Optimistic更新保持与后端消息结构一致
    const optimisticMessage = {
      id: `local-${now}`,
      role: 'user',
      alignRight: true,
      blocks: [this.createTextBlock(queryText, `local-${now}-text`)]
    }

    const newMessages = [...this.data.messages, optimisticMessage];
    this.setData({
      messages: newMessages,
      inputValue: '',
      isInputEmpty: true,
      isLoading: true,
    }, () => {
      this.scrollToBottom()
    });

    try {
      // 1. Initiate Chat
      const payload = {
        query: queryText,
        workspaceId,
        id: chatId || undefined // If we have a chat ID, send it to continue session
      };

      const res = await request('/agent/chat', 'POST', payload);
      
      if (res.data && res.data.success) {
        const { id } = res.data.data;
        // Update chatID if it's new
        if (!chatId) {
          this.setData({ chatId: id });
        }
        
        // 2. Start SSE
        this.startSSE(id);
      } else {
        throw new Error(res.data.message || 'Failed to start chat');
      }

    } catch (err) {
      console.error('Chat error', err);
      this.setData({ isLoading: false });
      wx.showToast({ title: '发送失败，请重试', icon: 'none' });
      // Remove the optimistic message? Or let user retry? 
      // For now, keep it but user can't retry easily without retyping.
    }
  },

  startSSE(id) {
    const { baseUrl } = config;
    const token = wx.getStorageSync('access_token');
    
    this.buffer = ''
    this.textDecoder = undefined
    this.pendingBytes = []
    this.setData({ isStreaming: true });

    const requestTask = wx.request({
      url: `${baseUrl}/agent/chat/${id}`,
      method: 'GET',
      enableChunked: true, // Enable streaming
      header: {
        'content-type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : ''
      },
      success: (res) => {
        console.log('SSE connection closed', res);
        this.setData({ isLoading: false, isStreaming: false });
      },
      fail: (err) => {
        console.error('SSE connection failed', err);
        this.setData({ isLoading: false, isStreaming: false });
      }
    });

    requestTask.onChunkReceived((response) => {
      const arrayBuffer = response.data
      if (!arrayBuffer) return

      // TextDecoder 更稳，避免 escape 造成乱码
      if (!this.textDecoder && typeof TextDecoder !== 'undefined') {
        this.textDecoder = new TextDecoder('utf-8')
      }

      let chunk = ''
      if (this.textDecoder) {
        chunk = this.textDecoder.decode(new Uint8Array(arrayBuffer), { stream: true })
      } else {
        // Fallback for environments without TextDecoder
        if (!this.pendingBytes) this.pendingBytes = []
        const newBytes = Array.from(new Uint8Array(arrayBuffer))
        const allBytes = this.pendingBytes.concat(newBytes)
        const { text, remaining } = this.manualDecodeUTF8(allBytes)
        chunk = text
        this.pendingBytes = remaining
      }

      this.processSSEChunk(chunk)
    });
    
    this.requestTask = requestTask
  },

  processSSEChunk(chunk) {
    // SSE 事件格式: event: xxx\r?\n data: {...}\r?\n\r?\n
    if (!this.buffer) this.buffer = ''
    this.buffer += chunk

    const events = this.buffer.split(/\r?\n\r?\n/)
    this.buffer = events.pop() || ''

    events.forEach((eventStr) => {
      const lines = eventStr.split(/\r?\n/)
      const dataLines = lines
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.replace(/^data:\s?/, '').trim())

      if (!dataLines.length) return

      const jsonStr = dataLines.join('\n')
      if (jsonStr === '[DONE]') {
        this.setData({ isLoading: false, isStreaming: false })
        return
      }
      // console.log(jsonStr)
      try {
        const data = JSON.parse(jsonStr)
        this.handleAgentUpdate(data)
      } catch (e) {
        console.error('JSON parse error', e)
      }
    })
  },

  handleAgentUpdate(data) {
    // data structure from agent.worker.ts:
    // { type, id, sessionId, messages, status, error }
    
    if (data.status) {
      const status = data.status.toString().toUpperCase()
      const isRunning = status === 'RUNNING'
      const isFinished = status === 'COMPLETED' || status === 'FAILED'
      if (isRunning !== this.data.isLoading || isFinished) {
        this.setData({
          isLoading: isRunning && !isFinished,
          isStreaming: isRunning && !isFinished
        })
      }
    }

    if (data.messages) {
      const formattedMessages = this.normalizeMessages(data.messages)
      // console.log('Updated messages from SSE:', formattedMessages)
      this.setData({
        messages: formattedMessages
      }, () => {
        this.scrollToBottom()
      })
    }

    if (['completed', 'failed', 'COMPLETED', 'FAILED'].includes(data.status)) {
       this.setData({ isLoading: false, isStreaming: false });
    }
  },

  bindEvents() {
    if (app && app.eventBus) {
      this.childListener = (child) => {
        this.handleChildChange(child);
      };
      app.eventBus.on('current-child-updated', this.childListener);
    }
  },

  unbindEvents() {
    if (app && app.eventBus && this.childListener) {
      app.eventBus.off('current-child-updated', this.childListener);
    }
  },

  handleChildChange(child) {
    if (this.requestTask) {
       this.requestTask.abort();
       this.requestTask = null;
    }

    if (this.recorderManager && this.data.isRecording) {
      this.ignoreRecordStop = true
      this.recorderManager.stop()
    }
    
    this.setData({
      messages: [],
      chatId: '',
      workspaceId: '',
      inputValue: '',
      isInputEmpty: true,
      isLoading: false,
      isStreaming: false,
      isRecording: false,
      isRecognizing: false
    });
    
    if (child) {
      this.fetchWorkspace(child.id);
    }
  },

  handleNewChat() {
    if (this.requestTask) {
       this.requestTask.abort();
       this.requestTask = null;
    }

    if (this.recorderManager && this.data.isRecording) {
      this.ignoreRecordStop = true
      this.recorderManager.stop()
    }
    
    this.setData({
      messages: [],
      chatId: '',
      inputValue: '',
      isInputEmpty: true,
      isLoading: false,
      isStreaming: false,
      isRecording: false,
      isRecognizing: false
    });
    
    wx.showToast({
      title: '已开启新对话',
      icon: 'none'
    });
  },
  
  onUnload() {
      this.unbindEvents();
      if (this.requestTask) {
          this.requestTask.abort();
      }
      if (this.recorderManager && this.data.isRecording) {
          this.ignoreRecordStop = true
          this.recorderManager.stop()
      }
  },

  normalizeMessages(sdkMessages = []) {
    const output = []
    let toolGroup = null

    ;(sdkMessages || [])
      .filter((msg) => msg && (msg.type === 'user' || msg.type === 'assistant' || msg.type === 'result'))
      .forEach((msg, index) => {
        // Handle result message type with structured_output
        if (msg.type === 'result') {
           if (msg.structured_output) {
            if (toolGroup) {
              output.push(toolGroup)
              toolGroup = null
            }
            output.push({
              id: msg.id || `result-${index}`,
              role: 'agent',
              alignRight: false,
              blocks: [{
                id: `plan-form-${index}`,
                type: 'plan-link',
                data: msg.structured_output
              }]
            })
           }
           return
        }

        const contentSource = msg.message?.content ?? msg.content ?? ''
        const msgKeyBase = msg.id || msg.message?.id || `${msg.type}-${index}`
        const role = msg.type === 'assistant' ? 'agent' : 'user'
        const alignRight = role === 'user'

        // 用户文本或字符串助手文本：单独气泡
        if (typeof contentSource === 'string') {
          if (toolGroup) {
            output.push(toolGroup)
            toolGroup = null
          }
          output.push({
            id: msgKeyBase,
            role,
            alignRight,
            blocks: [this.createTextBlock(contentSource, `${msgKeyBase}-text`)]
          })
          return
        }

        // 数组内容：拆分 text 与工具
        if (Array.isArray(contentSource)) {
          const textBlocks = contentSource
            .filter((b) => b && b.type === 'text')
            .map((b, idx) => this.createTextBlock(b.text || '', `${msgKeyBase}-text-${idx}`))

          const toolItems = contentSource
            .filter((b) => b && b.type === 'tool_use')
            .map((b, idx) => this.mapToolCall(b, msgKeyBase, idx))
            .filter(Boolean)

          // 先输出文本气泡
          if (textBlocks.length) {
            if (toolGroup) {
              output.push(toolGroup)
              toolGroup = null
            }
            output.push({
              id: `${msgKeyBase}-text-bubble`,
              role: 'agent',
              alignRight: false,
              blocks: textBlocks
            })
          }

          // 工具内容进入当前工具组
          if (toolItems.length) {
            if (!toolGroup) {
              toolGroup = {
                id: `${msgKeyBase}-tool-group`,
                role: 'agent',
                alignRight: false,
                blocks: [{
                  id: `${msgKeyBase}-tools`,
                  type: 'tool-group',
                  items: []
                }]
              }
            }
            toolGroup.blocks[0].items = [...(toolGroup.blocks[0].items || []), ...toolItems]
          }

          return
        }

        // 单个 tool_result 对象
        if (contentSource && contentSource.type === 'tool_result') {
          return
        }

        // 兜底：当作文本
        if (toolGroup) {
          output.push(toolGroup)
          toolGroup = null
        }
        output.push({
          id: msgKeyBase,
          role,
          alignRight,
          blocks: [this.createTextBlock(this.stringifyContent(contentSource), `${msgKeyBase}-text`)]
        })
      })

    if (toolGroup) {
      output.push(toolGroup)
    }

    return output
  },

  mapToolCall(tool, msgKey, idx) {
    const toolName = (tool.name || tool.tool || '').toLowerCase()
    const input = (tool.input && typeof tool.input === 'object') ? tool.input : {}
    const filePath = input.file_path || ''
    const fileName = this.getFileName(filePath)

    let name = tool.name || '工具调用'
    let params = ''
    let content = ''
    let hasContent = false

    switch (toolName) {
      case 'write':
        name = 'Write'
        params = fileName ? `(${fileName})` : ''
        content = `File: ${filePath}\n\n${this.stringifyContent(input.content || '')}`
        hasContent = true
        break
      case 'read':
        name = 'Read'
        params = fileName ? `(${fileName})` : ''
        break
      case 'edit':
        name = 'Edit'
        params = fileName ? `(${fileName})` : ''
        content = `${this.stringifyContent(input.old_string || '')}\n\n${this.stringifyContent(input.new_string || '')}`
        hasContent = true
        break
      case 'glob':
        name = 'Glob'
        params = input.pattern ? `(${input.pattern})` : ''
        break
      case 'bash':
        name = 'Bash'
        params = input.command ? `(${input.command})` : ''
        break
      case 'webfetch':
        name = 'WebFetch'
        params = input.url ? `(${input.url})` : ''
        content = `Prompt: ${input.prompt || '无'}\n\nURL: ${input.url || ''}`
        hasContent = true
        break
      case 'todowrite': {
        name = 'TodoWrite'
        const todos = Array.isArray(input.todos) ? input.todos : []
        params = `(${todos.length} items)`
        content = todos.length
          ? todos
              .map((todo) => {
                const status = todo.status || 'pending'
                const contentText = todo.content || ''
                const icon = status === 'completed' ? '✓' : '○'
                return `${icon} ${contentText}`
              })
              .join('\n')
          : 'No todos available'
        hasContent = true
        break
      }
      default:
        name = tool.name || '工具调用'
        params = ''
    }

    return {
      id: `${msgKey}-tool-${idx}`,
      type: 'tool-call',
      name,
      params,
      content,
      hasContent,
      expandable: hasContent
    }
  },

  mapToolResult(block, msgKey, idx) {
    const content = this.stringifyContent(block.content)
    if (!content || !content.trim()) return null

    const count = Array.isArray(block.content) ? block.content.length : undefined

    return {
      id: `${msgKey}-tool-result-${idx}`,
      type: 'tool-result',
      name: '工具结果',
      params: count ? ` (${count})` : '',
      content,
      count
    }
  },

  isToolResultMessage(contentSource) {
    if (!contentSource) return false
    if (contentSource.type === 'tool_result') return true
    if (Array.isArray(contentSource)) {
      return contentSource.some((item) => item && item.type === 'tool_result')
    }
    return false
  },

  stringifyContent(content) {
    if (content === null || content === undefined) return ''
    if (typeof content === 'string') return content
    if (Array.isArray(content)) {
      return content
        .map((item) => this.stringifyContent(item))
        .filter(Boolean)
        .join('\n')
    }
    if (typeof content === 'object') {
      try {
        return JSON.stringify(content, null, 2)
      } catch (e) {
        return String(content)
      }
    }
    return String(content)
  },

  createTextBlock(text, id) {
    return {
      id,
      type: 'text',
      text: text || '',
      nodes: this.buildTowxmlNodes(text || '')
    }
  },

  buildTowxmlNodes(text) {
    if (!text) return []

    if (app && typeof app.towxml === 'function') {
      try {
        return app.towxml(text, 'markdown', {
          theme: 'light'
        })
      } catch (err) {
        console.error('towxml markdown parse failed', err)
        try {
          const safeHtml = this.formatTextForRichText(text)
          return app.towxml(safeHtml, 'html', {
            theme: 'light'
          })
        } catch (htmlErr) {
          console.error('towxml html parse failed', htmlErr)
        }
      }
    }

    return []
  },

  formatTextForRichText(text) {
    const escaped = this.escapeHTML(text)
    return `<p>${escaped.replace(/\n/g, '<br/>')}</p>`
  },

  escapeHTML(str) {
    return (str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
  },

  getFileName(path) {
    if (!path || typeof path !== 'string') return ''
    const parts = path.split('/')
    return parts[parts.length - 1] || path
  },

  toggleBlock(e) {
    const { id, expandable } = e.currentTarget.dataset
    if (!expandable || !id) return

    const current = this.data.expandedBlocks[id]
    const next = current === false

    this.setData({
      expandedBlocks: {
        ...this.data.expandedBlocks,
        [id]: next
      }
    })
  },

  onViewPlan(e) {
      const { data } = e.currentTarget.dataset;
      if (!data) return;
      
      const { workspaceId } = this.data;
      wx.navigateTo({
        url: '/pages/plan-detail/index',
        success: (res) => {
          res.eventChannel.emit('acceptPlanData', {
            ...data,
            workspaceId
          })
        }
      })
  },

  scrollToBottom() {
    this.scrollSeq = (this.scrollSeq || 0) + 1
    const newId = `bottom-${Date.now()}-${this.scrollSeq}`
    this.setData({ bottomAnchorId: newId }, () => {
      const triggerScroll = () => {
        this.setData({ scrollIntoView: newId })
      }
      if (typeof wx.nextTick === 'function') {
        wx.nextTick(triggerScroll)
      } else {
        setTimeout(triggerScroll, 0)
      }
    })
  },

  manualDecodeUTF8(bytes) {
    let out = ''
    let i = 0
    while (i < bytes.length) {
      const c = bytes[i]
      if (c < 128) {
        out += String.fromCharCode(c)
        i++
      } else if (c >= 192 && c < 224) {
        if (i + 1 >= bytes.length) break
        out += String.fromCharCode(((c & 31) << 6) | (bytes[i + 1] & 63))
        i += 2
      } else if (c >= 224 && c < 240) {
        if (i + 2 >= bytes.length) break
        out += String.fromCharCode(((c & 15) << 12) | ((bytes[i + 1] & 63) << 6) | (bytes[i + 2] & 63))
        i += 3
      } else if (c >= 240 && c < 248) {
        if (i + 3 >= bytes.length) break
        const u = ((c & 7) << 18) | ((bytes[i + 1] & 63) << 12) | ((bytes[i + 2] & 63) << 6) | (bytes[i + 3] & 63)
        i += 4
        const u2 = u - 0x10000
        out += String.fromCharCode(0xd800 + (u2 >> 10))
        out += String.fromCharCode(0xdc00 + (u2 & 1023))
      } else {
        // Invalid or unexpected byte, skip it to prevent infinite loop
        i++
      }
    }
    return { text: out, remaining: bytes.slice(i) }
  }
})
