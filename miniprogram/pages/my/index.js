const app = getApp();
import request from '~/api/request';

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
      wx.showToast({
        title: res.data.message,
        icon: 'success'
      });
      this.setData({
        user: res.data.data
      }); 
    } catch (err) {
      wx.showToast({
        title: err.data.message,
        icon: 'error'
      });
    }
  },

  async fetchChildren() {
    try {
      const res = await request('/child', 'GET');
      wx.showToast({
        title: res.data.message,
        icon: 'success'
      });
      this.setData({
        children: res.data.data.list || []
      });
    } catch (err) {
      wx.showToast({
        title: err.data.message,
        icon: 'error'
      });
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

  onTapLogin() {
    if (!this.data.user) {
      wx.navigateTo({
        url: '/pages/login/index'
      });
    }
  },

})
