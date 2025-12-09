import { createProject } from '../../api/project'
import { getWorkspaceByChildId } from '../../api/workspace'
import dayjs from 'dayjs'

const app = getApp()

Page({
  data: {
    workspaceId: '',
    title: '',
    description: '',
    category: 'OTHER',
    categoryLabel: '其他',
    startDate: dayjs().format('YYYY-MM-DD'),
    endDate: '',
    categoryVisible: false,
    startDateVisible: false,
    endDateVisible: false,
    submitting: false,
    categories: [
      { label: '健康', value: 'HEALTH' },
      { label: '教育', value: 'EDUCATION' },
      { label: '娱乐', value: 'ENTERTAINMENT' },
      { label: '其他', value: 'OTHER' },
    ],
  },

  onLoad(options) {
    if (options.workspaceId) {
      this.setData({ workspaceId: options.workspaceId })
    }
  },

  onTitleChange(e) {
    this.setData({ title: e.detail.value })
  },

  onDescriptionChange(e) {
    this.setData({ description: e.detail.value })
  },

  onCategoryPicker() {
    this.setData({ categoryVisible: true })
  },

  onCategoryChange(e) {
    const { value, label } = e.detail
    this.setData({
      category: value[0],
      categoryLabel: label[0],
    })
  },

  onCategoryCancel() {
    this.setData({ categoryVisible: false })
  },

  onStartDatePicker() {
    this.setData({ startDateVisible: true })
  },

  onStartDateChange(e) {
    this.setData({ startDate: e.detail.value })
  },

  hideStartDatePicker() {
    this.setData({ startDateVisible: false })
  },

  onEndDatePicker() {
    this.setData({ endDateVisible: true })
  },

  onEndDateChange(e) {
    this.setData({ endDate: e.detail.value })
  },

  hideEndDatePicker() {
    this.setData({ endDateVisible: false })
  },

  async handleSubmit() {
    const { title, description, category, startDate, endDate } = this.data
    
    if (!title) {
      wx.showToast({ title: '请输入计划名称', icon: 'none' })
      return
    }

    let { workspaceId } = this.data
    const currentChild = app.globalData.currentChild

    this.setData({ submitting: true })

    try {
      if (!workspaceId) {
        if (!currentChild) {
          throw new Error('未选择孩子')
        }
        // Fallback: Get Workspace ID if not passed
        const wsRes = await getWorkspaceByChildId(currentChild.id)
        if (!wsRes.data.success || !wsRes.data.data) {
          throw new Error('获取工作区失败')
        }
        workspaceId = wsRes.data.data.id
      }

      // 2. Create Project
      const payload = {
        workspaceId,
        title,
        description,
        category,
        startDate: dayjs(startDate).startOf('day').toISOString(),
        endDate: endDate ? dayjs(endDate).endOf('day').toISOString() : undefined,
      }

      const res = await createProject(payload)
      if (res.data.success) {
        wx.showToast({ title: '创建成功', icon: 'success' })
        setTimeout(() => {
          wx.navigateBack()
          // Trigger refresh in previous page
          if (app.eventBus) {
            app.eventBus.emit('project-created')
          }
        }, 200)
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