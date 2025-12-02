const app = getApp();

Component({
  data: {
    value: 'home', // 当前选中的标签页值
    unreadNum: 0, // 未读消息数量
    list: [
      {
        value: 'home',
        label: '首页',
        icon: 'home',
        url: '/pages/index/index'
      },
      {
        value: 'my',
        label: '我的',
        icon: 'user',
        url: '/pages/my/index'
      },
    ],
    showReviewTab: false, // 是否显示审核标签页
  },
  methods: {
    switchTab(e) {
      const data = e.currentTarget.dataset
      const url = data.path
      wx.switchTab({ url })
      this.setData({
        value: data.value
      })
    }
  }
});
