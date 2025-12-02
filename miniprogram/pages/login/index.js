const app = getApp();
import request from '~/api/request';

Page({
  data: {
    isLogin: true, // true for login, false for register
    name: '',
    phone: '',
    password: ''
  },

  toggleMode() {
    this.setData({
      isLogin: !this.data.isLogin,
      name: '',
      phone: '',
      password: ''
    });
    
    wx.setNavigationBarTitle({
      title: this.data.isLogin ? '登录' : '注册'
    });
  },

  async handleSubmit() {
    const { isLogin, name, phone, password } = this.data;
    
    if (!phone || !password) {
      wx.showToast({
        title: '请填写完整信息',
        icon: 'none'
      });
      return;
    }

    if (!isLogin && !name) {
      wx.showToast({
        title: '请输入昵称',
        icon: 'none'
      });
      return;
    }

    if (!isLogin && password.length < 6) {
      wx.showToast({
        title: '密码至少6位',
        icon: 'none'
      });
      return;
    }

    try {
      wx.showLoading({ title: isLogin ? '登录中...' : '注册中...' });
      
      let res;
      if (isLogin) {
        res = await request('/user/login', 'POST', { phone, password });
      } else {
        res = await request('/user', 'POST', { name, phone, password });
      }
      
      wx.hideLoading();

      if (res.data.success) {
        if (isLogin) {
          const { token, user } = res.data.data;
          wx.setStorageSync('access_token', token);
          
          wx.showToast({
            title: '登录成功',
            icon: 'success'
          });

          setTimeout(() => {
            wx.navigateBack();
          }, 1500);
        } else {
          wx.showToast({
            title: '注册成功',
            icon: 'success'
          });
          
          // Switch to login mode after successful registration
          setTimeout(() => {
            this.toggleMode();
          }, 1500);
        }
      } else {
        wx.showToast({
          title: res.data.message || (isLogin ? '登录失败' : '注册失败'),
          icon: 'none'
        });
      }
    } catch (err) {
      wx.hideLoading();
      console.error(isLogin ? 'Login error' : 'Register error', err);
      wx.showToast({
        title: '请求失败',
        icon: 'none'
      });
    }
  }
})