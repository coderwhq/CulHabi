import request from '~/api/request'
import { updateTaskStatus } from '../../api/project'

const dayjs = require('dayjs')

const app = getApp()

const deriveChildDisplayName = (child = {}) =>
  child._displayName || child.name || child.nickName || child.childName || '选择孩子'

const formatRepeatRule = (value) => {
  const map = app?.globalData?.repeatRuleLabelMap || {}
  return map[value] || '不重复'
}

const formatCategoryLabel = (value) => {
  const map = app?.globalData?.categoryLabelMap || {}
  return map[value] || '其他'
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
  },
  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ value: 'home' })
    }
    this.syncChild()
    this.setChild(app.globalData.currentChild || null, true)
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
        categoryLabel: formatCategoryLabel(project.category),
      }))
      const tasks = []
      projectsRaw.forEach((project) => {
        const projectTasks = Array.isArray(project.tasks) ? project.tasks : []
        projectTasks.forEach((task) => {
          tasks.push({
            ...task,
            scheduledDateDisplay: formatDateToDay(task.scheduledDate),
            repeatRuleLabel: formatRepeatRule(task.repeatRule),
            projectTitle: project.title,
            projectCategory: project.category,
            projectCategoryLabel: formatCategoryLabel(project.category),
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
    if (!taskId) return

    try {
      const newStatus = status === 'DONE' ? 'IN_PROGRESS' : 'DONE'
      await updateTaskStatus(taskId, newStatus)
      const updatedAll = (this.data.allTasks || []).map((task) =>
        task.id === taskId ? { ...task, status: newStatus } : task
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
