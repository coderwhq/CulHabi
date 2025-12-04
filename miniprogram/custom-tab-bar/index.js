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
        url: '/pages/home/index'
      },
      {
        value: 'project',
        label: '项目',
        icon: 'layers',
        url: '/pages/project/index'
      },
      {
        value: 'chat',
        label: '消息',
        icon: 'chat',
        url: '/pages/chat/index'
      },
      {
        value: 'my',
        label: '我的',
        icon: 'user-circle',
        url: '/pages/my/index'
      }
    ]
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
