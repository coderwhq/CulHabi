import request from '~/api/request';
import config from '~/config';

const app = getApp();

Page({
  data: {
    messages: [], // Array of { role: 'user' | 'agent', content: string }
    inputValue: '',
    isInputEmpty: true,
    isLoading: false,
    isStreaming: false, // true if receiving SSE events
    workspaceId: '',
    chatId: '', // Session ID for the current chat
    scrollIntoView: '',
    isIphoneX: false
  },

  onLoad() {
    this.checkIphoneX();
    this.bindEvents();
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

  async sendMessage() {
    const { inputValue, workspaceId, chatId, isLoading } = this.data;
    
    if (!inputValue.trim() || isLoading) return;
    if (!workspaceId) {
      wx.showToast({ title: '未找到工作区信息', icon: 'none' });
      return;
    }

    const userMsg = { role: 'user', content: inputValue };
    
    // Optimistic update
    const newMessages = [...this.data.messages, userMsg];
    this.setData({
      messages: newMessages,
      inputValue: '',
      isInputEmpty: true,
      isLoading: true,
      scrollIntoView: `msg-${newMessages.length - 1}`
    });

    try {
      // 1. Initiate Chat
      const payload = {
        query: userMsg.content,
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
      const arrayBuffer = response.data;
      const uint8Array = new Uint8Array(arrayBuffer);
      let text = wx.arrayBufferToBase64(arrayBuffer);
      // Decode base64 to string (微信小程序 arrayBufferToBase64 之后需要 decode)
      // Actually, we can parse Uint8Array directly to string if supports TextDecoder
      // But standard way is usually:
      const str = String.fromCharCode.apply(null, uint8Array);
      // Note: String.fromCharCode might fail for large chunks or multi-byte chars split across chunks.
      // Better to use TextDecoder if available, but compatibility...
      // Let's use a simpler approach for UTF-8 decoding if possible.
      // Since `wx.arrayBufferToBase64` is available, we can use that if we had a base64 decoder.
      // Or just try: 
      const chunk = decodeURIComponent(escape(str)); 
      
      this.processSSEChunk(chunk);
    });
    
    this.requestTask = requestTask;
  },

  processSSEChunk(chunk) {
    // SSE format: "data: {...}\n\n"
    // Chunks might be incomplete or contain multiple lines.
    // For simplicity, we assume we can split by "\n\n" or "data: "
    // A robust parser buffers incomplete lines.
    
    if (!this.buffer) this.buffer = '';
    this.buffer += chunk;
    
    const lines = this.buffer.split('\n');
    // Keep the last line if it's not empty (incomplete)
    // Actually SSE events end with \n\n. 
    // Let's try splitting by 'data: '
    
    // Reset buffer to the last incomplete part
    // This is a naive implementation. 
    // Let's refine:
    
    let processedIndex = 0;
    const regex = /data: (.*?)\n\n/gs;
    let match;
    
    // We need to handle the buffer carefully.
    // Because regex in JS with /g is stateful if used on same instance, but here we create new.
    // But `.` does not match newlines usually, unless `s` flag.
    
    // Alternative: Split by \n, look for lines starting with 'data:'
    
    // process all complete lines
    for (let i = 0; i < lines.length - 1; i++) {
        const line = lines[i].trim();
        if (line.startsWith('data:')) {
            const jsonStr = line.substring(5).trim();
            if (jsonStr === '[DONE]') {
                // stream end
                this.setData({ isLoading: false, isStreaming: false });
                return;
            }
            try {
                const data = JSON.parse(jsonStr);
                this.handleAgentUpdate(data);
            } catch (e) {
                console.error('JSON parse error', e);
            }
        }
    }
    
    // Keep the last line in buffer
    this.buffer = lines[lines.length - 1];
  },

  handleAgentUpdate(data) {
    // data structure from agent.worker.ts:
    // { type, id, sessionId, messages, status, error }
    
    if (data.messages) {
      const formattedMessages = data.messages.map(msg => {
        let content = '';
        if (typeof msg.content === 'string') {
          content = msg.content;
        } else if (Array.isArray(msg.content)) {
            // Handle content blocks
            content = msg.content
                .filter(block => block.type === 'text')
                .map(block => block.text)
                .join('');
        }
        
        // Map 'assistant' to 'agent' for our UI
        const role = msg.role === 'assistant' ? 'agent' : msg.role;
        return {
          role,
          content
        };
      });

      this.setData({
        messages: formattedMessages,
        scrollIntoView: `msg-${formattedMessages.length - 1}`
      });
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
    
    this.setData({
      messages: [],
      chatId: '',
      workspaceId: '',
      inputValue: '',
      isInputEmpty: true,
      isLoading: false,
      isStreaming: false
    });
    
    if (child) {
      this.fetchWorkspace(child.id);
    }
  },
  
  onUnload() {
      this.unbindEvents();
      if (this.requestTask) {
          this.requestTask.abort();
      }
  }
})
