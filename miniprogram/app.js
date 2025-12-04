// app.js
import request from '~/api/request'
import createBus from './utils/eventBus'

const weekdayEnumList = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const weekdayLabelMap = {
  SUN: '星期日',
  MON: '星期一',
  TUE: '星期二',
  WED: '星期三',
  THU: '星期四',
  FRI: '星期五',
  SAT: '星期六',
}

App({
  async onLaunch() {
    const token = wx.getStorageSync('access_token')
    if (!token) {
      wx.switchTab({ url: '/pages/my/index' })
      return
    } else {
      await this.fetchChildrenOnLaunch()
    }
  },
  async fetchChildrenOnLaunch() {
    try {
      const res = await request('/child', 'GET')
      const children = res?.data?.data?.list || []
      this.globalData.children = children
      if (this.eventBus) {
        this.eventBus.emit('children-updated', children)
      }
      if (children.length) {
        const first = children[0]
        this.globalData.currentChild = first
        if (this.eventBus) {
          this.eventBus.emit('current-child-updated', first)
        }
      } else {
        this.globalData.currentChild = null
        if (this.eventBus) {
          this.eventBus.emit('current-child-updated', null)
        }
      }
    } catch (err) {
      console.error('获取孩子列表失败', err)
    }
  },
  globalData: {
    userInfo: null,
    children: [],
    currentChild: null,
    weekdayEnumList,
    weekdayLabelMap,
  },
  /** 全局事件总线 */
  eventBus: createBus(),
})
