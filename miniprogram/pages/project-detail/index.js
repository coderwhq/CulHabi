import { getProjectById, updateTaskStatus } from '../../api/project'
import dayjs from 'dayjs'

const app = getApp()

const formatRepeatRule = (value) => {
  const map = app?.globalData?.repeatRuleLabelMap || {}
  return map[value] || '不重复'
}

Page({
  data: {
    project: null,
    tasks: [],
    loading: true,
    progress: 0,
    totalPoints: 0,
    earnedPoints: 0
  },
  onLoad(options) {
    const { id } = options
    if (id) {
      this.projectId = id
      this.fetchProjectDetails(id)
    }

    this.taskCreatedListener = () => {
      if (this.projectId) {
        this.fetchProjectDetails(this.projectId, true)
      }
    }
    if (app.eventBus) {
      app.eventBus.on('task-created', this.taskCreatedListener)
    }
  },
  onUnload() {
    if (app.eventBus && this.taskCreatedListener) {
      app.eventBus.off('task-created', this.taskCreatedListener)
    }
  },
  async fetchProjectDetails(id, silent = false) {
    if (!silent) {
      this.setData({ loading: true })
    }
    try {
      const res = await getProjectById(id)
      if (res.data.success && res.data.data) {
        const project = res.data.data
        const tasks = this.processTasks(project.tasks || [])
        this.setData({
          project,
          tasks
        })
        this.calculateStats(tasks)
      }
    } catch (err) {
      console.error('Fetch project details failed', err)
      if (!silent) {
        wx.showToast({
          title: '加载失败',
          icon: 'none'
        })
      }
    } finally {
      if (!silent) {
        this.setData({ loading: false })
      }
    }
  },
  processTasks(tasks) {
    return tasks.map(task => {
      let scheduledDateDisplay = ''
      if (task.scheduledDate) {
        const parsed = dayjs(task.scheduledDate)
        scheduledDateDisplay = parsed.isValid() ? parsed.format('YYYY-MM-DD') : String(task.scheduledDate).slice(0, 10)
      }
      return {
        ...task,
        scheduledDateDisplay,
        repeatRuleLabel: formatRepeatRule(task.repeatRule)
      }
    })
  },
  calculateStats(tasks) {
    const totalPoints = tasks.reduce((acc, curr) => acc + curr.points, 0)
    const earnedPoints = tasks.filter(t => t.status === 'DONE').reduce((acc, curr) => acc + curr.points, 0)
    const completedCount = tasks.filter(t => t.status === 'DONE').length
    const progress = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0

    this.setData({
      totalPoints,
      earnedPoints,
      progress
    })
  },
  handleBack() {
    wx.navigateBack()
  },
  async handleToggleTask(e) {
    const { id } = e.currentTarget.dataset
    const task = this.data.tasks.find(t => t.id === id)
    if (!task) return

    const newStatus = task.status === 'DONE' ? 'IN_PROGRESS' : 'DONE'
    
    // Optimistic update
    const updatedTasks = this.data.tasks.map(t => {
      if (t.id === id) {
        return { ...t, status: newStatus }
      }
      return t
    })
    this.setData({ tasks: updatedTasks })
    this.calculateStats(updatedTasks)

    try {
      await updateTaskStatus(id, newStatus)
      this.fetchProjectDetails(this.projectId, true)
    } catch (err) {
      console.error('Update task status failed', err)
      // Revert on failure
      const revertedTasks = this.data.tasks.map(t => {
        if (t.id === id) {
          return { ...t, status: task.status }
        }
        return t
      })
      this.setData({ tasks: revertedTasks })
      this.calculateStats(revertedTasks)
      wx.showToast({
        title: '更新失败',
        icon: 'none'
      })
    }
  },
  handleAddTask() {
    wx.navigateTo({
      url: `/pages/task-create/index?projectId=${this.projectId}`,
    })
  }
})
