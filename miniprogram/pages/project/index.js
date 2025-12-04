import { getWorkspaceByChildId } from '../../api/workspace'

const app = getApp()

Page({
  data: {
    projects: [],
    loading: false
  },
  onLoad() {
    this.childListener = (child) => {
      this.fetchProjects(child)
    }
    if (app.eventBus) {
      app.eventBus.on('current-child-updated', this.childListener)
    }
  },
  onUnload() {
    if (app.eventBus && this.childListener) {
      app.eventBus.off('current-child-updated', this.childListener)
    }
  },
  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        value: 'project'
      })
    }
    const currentChild = app.globalData.currentChild
    this.fetchProjects(currentChild)
  },
  async fetchProjects(child) {
    if (!child) {
      this.setData({ projects: [] })
      return
    }
    
    this.setData({ loading: true })
    try {
      const res = await getWorkspaceByChildId(child.id)
      if (res.data.success && res.data.data) {
        const workspace = res.data.data
        this.setData({
          projects: workspace.projects || []
        })
      }
    } catch (err) {
      console.error('Fetch projects failed', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    } finally {
      this.setData({ loading: false })
    }
  },
  handleCreate() {
    wx.showToast({
      title: 'Create New Project',
      icon: 'none'
    })
  },
  handleProjectClick(e) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({
      url: `/pages/project-detail/index?id=${id}`,
    })
  },
  handleUpgrade() {
    wx.showToast({
      title: 'Upgrade to Pro',
      icon: 'none'
    })
  }
})
