// app.js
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
  onLaunch() {
    const token = wx.getStorageSync('access_token')
    if (!token) {
      wx.switchTab({ url: '/pages/my/index' })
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
