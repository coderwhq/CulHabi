// index.js
const request = require('../../api/request');
Page({
  data: {
  },
  onLoad(){
  },
  onShow() {
    if (typeof this.getTabBar === 'function' &&
      this.getTabBar()) {
      this.getTabBar().setData({
        value: 'my'
      })
    }
  },
})
