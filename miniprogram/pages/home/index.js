import request from '~/api/request'

const app = getApp()

const deriveChildDisplayName = (child = {}) =>
  child._displayName || child.name || child.nickName || child.childName || '选择孩子'

const categoryLabelMap = {
  HEALTH: '健康',
  EDUCATION: '学习',
  ENTERTAINMENT: '娱乐',
  OTHER: '其他',
}

const formatDateToDay = (value) => {
  if (!value) return ''
  // Expect ISO string; fall back to raw date part
  const dateStr = typeof value === 'string' ? value : String(value)
  if (dateStr.includes('T')) return dateStr.split('T')[0]
  return dateStr.substring(0, 10)
}

Page({
  data: {
    child: null,
    childName: '选择孩子',
    childPoints: 0,
    workspace: null,
    projects: [],
    tasks: [],
    completedTasks: 0,
    loading: false,
    error: '',
  },

  onLoad() {
    this.bindEvents()
    this.syncChild()
    this.fetchChildrenIfNeeded()
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ value: 'home' })
    }
  },

  onUnload() {
    this.unbindEvents()
  },

  bindEvents() {
    this.childListener = (child) => {
      this.setChild(child || null, true)
    }
    if (app?.eventBus) {
      app.eventBus.on('current-child-updated', this.childListener)
    }
  },

  unbindEvents() {
    if (app?.eventBus && this.childListener) {
      app.eventBus.off('current-child-updated', this.childListener)
    }
  },

  syncChild() {
    const current = app?.globalData?.currentChild || null
    if (current) {
      this.setChild(current, true)
    } else if ((app?.globalData?.children || []).length) {
      const first = app.globalData.children[0]
      app.globalData.currentChild = first
      if (app?.eventBus) {
        app.eventBus.emit('current-child-updated', first)
      }
      this.setChild(first, true)
    } else {
      this.setData({
        child: null,
        childName: '选择孩子',
        workspace: null,
        projects: [],
        tasks: [],
      })
    }
  },

  async fetchChildrenIfNeeded() {
    const token = wx.getStorageSync('access_token')
    if (!token) return
    const existing = app?.globalData?.children || []
    if (existing.length) {
      // 如果已有children但没有currentChild，补齐
      if (!app.globalData.currentChild && existing.length) {
        const first = existing[0]
        app.globalData.currentChild = first
        if (app?.eventBus) {
          app.eventBus.emit('current-child-updated', first)
        }
        this.setChild(first, true)
      }
      return
    }
    try {
      const res = await request('/child', 'GET')
      const children = res?.data?.data?.list || []
      app.globalData.children = children
      if (app?.eventBus) {
        app.eventBus.emit('children-updated', children)
      }
      if (children.length) {
        const first = children[0]
        app.globalData.currentChild = first
        if (app?.eventBus) {
          app.eventBus.emit('current-child-updated', first)
        }
        this.setChild(first, true)
      }
    } catch (err) {
      const message = err?.data?.message || '获取孩子列表失败'
      this.setData({ error: message })
    }
  },

  setChild(child, shouldFetch = false) {
    const childName = deriveChildDisplayName(child)
    const childPoints = child?.points || 0
    this.setData({ child, childName, childPoints })
    if (child && shouldFetch) {
      this.fetchWorkspace(child.id)
    }
  },

  async fetchWorkspace(childId) {
    if (!childId) {
      this.setData({ error: '请选择孩子', workspace: null, projects: [], tasks: [] })
      return
    }
    this.setData({ loading: true, error: '', projects: [], tasks: [] })
    try {
      const res = await request(`/workspace/child/${childId}`, 'GET')
      const workspace = res?.data?.data || {}
      const projectsRaw = Array.isArray(workspace.projects) ? workspace.projects : []
      const projects = projectsRaw.map((project) => ({
        ...project,
        categoryLabel: categoryLabelMap[project.category] || '其他',
      }))
      const tasks = []
      projectsRaw.forEach((project) => {
        const projectTasks = Array.isArray(project.tasks) ? project.tasks : []
        projectTasks.forEach((task) => {
          tasks.push({
            ...task,
            projectTitle: project.title,
            projectCategory: project.category,
            projectCategoryLabel: categoryLabelMap[project.category] || '其他',
            dueDateText: formatDateToDay(task.dueTime),
          })
        })
      })

      this.setData({
        workspace,
        projects,
        tasks,
        completedTasks: tasks.filter((t) => t.status === 'DONE').length,
        loading: false,
      })
    } catch (err) {
      const message = err?.data?.message || '获取工作区失败'
      this.setData({ error: message, loading: false })
    }
  },
})
