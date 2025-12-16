import { createTask } from '../../api/project'
import dayjs from 'dayjs'

const app = getApp()

Page({
  data: {
    projectId: '',
    title: '',
    description: '',
    points: 0,
    scheduledDate: dayjs().format('YYYY-MM-DD'),
    repeatRule: 'NONE',
    repeatRuleLabel: '不重复',
    scheduledDateVisible: false,
    repeatRuleVisible: false,
    submitting: false,
    repeatRules: [
      { label: '不重复', value: 'NONE' },
      { label: '每天', value: 'DAILY' },
      { label: '每周一', value: 'MON' },
      { label: '每周二', value: 'TUE' },
      { label: '每周三', value: 'WED' },
      { label: '每周四', value: 'THU' },
      { label: '每周五', value: 'FRI' },
      { label: '每周六', value: 'SAT' },
      { label: '每周日', value: 'SUN' },
    ],
  },

  onLoad(options) {
    if (options.projectId) {
      this.setData({ projectId: options.projectId })
    }
  },

  onTitleChange(e) {
    this.setData({ title: e.detail.value })
  },

  onDescriptionChange(e) {
    this.setData({ description: e.detail.value })
  },

  onPointsChange(e) {
    this.setData({ points: e.detail.value })
  },

  onScheduledDatePicker() {
    this.setData({ scheduledDateVisible: true })
  },

  onScheduledDateChange(e) {
    this.setData({ scheduledDate: e.detail.value })
  },

  hideScheduledDatePicker() {
    this.setData({ scheduledDateVisible: false })
  },

  onRepeatRulePicker() {
    this.setData({ repeatRuleVisible: true })
  },

  onRepeatRuleChange(e) {
    const { value, label } = e.detail
    this.setData({
      repeatRule: value[0],
      repeatRuleLabel: label[0],
    })
  },

  onRepeatRuleCancel() {
    this.setData({ repeatRuleVisible: false })
  },

  async handleSubmit() {
    const { projectId, title, description, points, scheduledDate, repeatRule } = this.data
    
    if (!title) {
      wx.showToast({ title: '请输入任务名称', icon: 'none' })
      return
    }

    this.setData({ submitting: true })

    try {
      const payload = {
        title,
        description,
        points: Number(points),
        scheduledDate: scheduledDate ? dayjs(scheduledDate).startOf('day').toISOString() : undefined,
        repeatRule,
      }

      const res = await createTask(projectId, payload)
      if (res.data.success) {
        wx.showToast({ title: '创建成功', icon: 'success' })
        setTimeout(() => {
          wx.navigateBack()
          // Trigger refresh in previous page
          if (app.eventBus) {
            app.eventBus.emit('task-created')
          }
        }, 1500)
      } else {
        throw new Error(res.data.message || '创建失败')
      }
    } catch (err) {
      console.error(err)
      wx.showToast({ title: err.message || '创建失败', icon: 'none' })
    } finally {
      this.setData({ submitting: false })
    }
  }
})