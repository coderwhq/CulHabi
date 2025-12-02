const request = require('../../api/request');
const app = getApp();

Page({
  data: {
    user: null,
    children: [],
  },

  onLoad() {
    
  },

  onShow() {
    if (typeof this.getTabBar === 'function' &&
      this.getTabBar()) {
      this.getTabBar().setData({
        value: 'my'
      })
    }
    this.fetchUserProfile();
    this.fetchChildren();
  },

  async fetchUserProfile() {
    try {
      const res = await request('/user/me', 'GET');
      if (res.data.success) {
        this.setData({
          user: res.data.data
        });
      }
    } catch (err) {
      console.error('Failed to fetch user profile', err);
      // If unauthorized, maybe redirect to login? For now just log.
    }
  },

  async fetchChildren() {
    try {
      const res = await request('/child', 'GET');
      if (res.data.success) {
        this.setData({
          children: res.data.data.list || []
        });
      }
    } catch (err) {
      console.error('Failed to fetch children', err);
    }
  },

  handleLogout() {
    wx.showModal({
      title: '退出登录',
      content: '确定要退出登录吗？',
      confirmText: '退出',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          wx.removeStorageSync('access_token');
          this.setData({
            user: null,
            children: []
          });
          // Redirect to login page or index
          // wx.reLaunch({ url: '/pages/index/index' });
          // For now, maybe just show a toast
          wx.showToast({
            title: '已退出登录',
            icon: 'success'
          });
        }
      }
    });
  },

  onManageFamily() {
    wx.showToast({
      title: '管理家庭',
      icon: 'none'
    });
  },

  onAddChild() {
    wx.showToast({
      title: '添加孩子',
      icon: 'none'
    });
  },

})
