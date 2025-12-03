import request from '~/api/request'

const dayjs = require('dayjs')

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

const allowedTaskStatuses = ['IN_PROGRESS', 'DONE']

Page({
  data: {
    child: null,
    childName: '选择孩子',
    childPoints: 0,
    workspace: null,
    projects: [],
    tasks: [],
    allTasks: [],
    selectedProjectId: '',
    todayTotalTasks: 0,
    todayCompletedTasks: 0,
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
        allTasks: [],
        selectedProjectId: '',
        todayTotalTasks: 0,
        todayCompletedTasks: 0,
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
      this.setData({
        error: '请选择孩子',
        workspace: null,
        projects: [],
        tasks: [],
        allTasks: [],
        selectedProjectId: '',
        todayTotalTasks: 0,
        todayCompletedTasks: 0,
      })
      return
    }
    this.setData({
      loading: true,
      error: '',
      projects: [],
      tasks: [],
      allTasks: [],
      selectedProjectId: '',
      todayTotalTasks: 0,
      todayCompletedTasks: 0,
    })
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
          })
        })
      })

      const firstProjectId = projects[0]?.id || ''
      const todaysTasks = firstProjectId ? this.getTodayTasksForProject(firstProjectId, tasks) : []
      const todayAll = this.getTodayTasksAcrossProjects(tasks)

      this.setData({
        workspace,
        projects,
        tasks: todaysTasks,
        allTasks: tasks,
        selectedProjectId: firstProjectId,
        todayTotalTasks: todayAll.length,
        todayCompletedTasks: todayAll.filter((t) => t.status === 'DONE').length,
        loading: false,
      })
    } catch (err) {
      const message = err?.data?.message || '获取工作区失败'
      this.setData({
        error: message,
        loading: false,
        tasks: [],
        allTasks: [],
        selectedProjectId: '',
        todayTotalTasks: 0,
        todayCompletedTasks: 0,
      })
    }
  },

  getTodayRepeatEnum() {
    const list = app?.globalData?.weekdayEnumList
    const todayIndex = dayjs().day()
    if (Array.isArray(list) && list[todayIndex]) return list[todayIndex]
    return 'SUN'
  },

  isTaskForToday(task) {
    if (!task) return false
    const rule = task.repeatRule
    if (!rule) return false
    if (rule === 'NONE' || rule === 'DAILY') return true
    return rule === this.getTodayRepeatEnum()
  },

  getTodayTasksForProject(projectId, sourceTasks) {
    if (!projectId) return []
    const base = Array.isArray(sourceTasks) ? sourceTasks : this.data.allTasks || []
    return base.filter((task) => {
      if (!task || task.projectId !== projectId) return false
      if (!allowedTaskStatuses.includes(task.status)) return false
      return this.isTaskForToday(task)
    })
  },

  getTodayTasksAcrossProjects(sourceTasks) {
    const base = Array.isArray(sourceTasks) ? sourceTasks : this.data.allTasks || []
    return base.filter((task) => {
      if (!task) return false
      if (!allowedTaskStatuses.includes(task.status)) return false
      return this.isTaskForToday(task)
    })
  },

  async onTaskCheckTap(event) {
    const taskId = event?.currentTarget?.dataset?.taskId
    const status = event?.currentTarget?.dataset?.taskStatus
    if (!taskId || status === 'DONE') return

    try {
      await request(`/project/tasks/${taskId}`, 'PATCH', { status: 'DONE' })
      const updatedAll = (this.data.allTasks || []).map((task) =>
        task.id === taskId ? { ...task, status: 'DONE' } : task
      )
      const tasks = this.getTodayTasksForProject(this.data.selectedProjectId, updatedAll)
      const todayAll = this.getTodayTasksAcrossProjects(updatedAll)
      this.setData({
        allTasks: updatedAll,
        tasks,
        todayTotalTasks: todayAll.length,
        todayCompletedTasks: todayAll.filter((t) => t.status === 'DONE').length,
      })
    } catch (err) {
      wx.showToast({ title: '更新任务失败', icon: 'none' })
    }
  },

  onProjectTap: function (event) {
    const projectId = event && event.currentTarget && event.currentTarget.dataset
      ? event.currentTarget.dataset.projectId
      : ''
    if (!projectId) return
    const tasks = this.getTodayTasksForProject(projectId)
    this.setData({
      selectedProjectId: projectId,
      tasks,
    })
  },
})
