// app.js
import createBus from './utils/eventBus';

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
  },
  /** 全局事件总线 */
  eventBus: createBus(),
});
