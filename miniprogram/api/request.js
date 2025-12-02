const config = require('../config');

const { baseUrl } = config;

function request(url, method = 'GET', data = {}) {
  const header = {
    'content-type': 'application/json',
    // 有其他content-type需求加点逻辑判断处理即可
  };
  // 获取token，有就丢进请求头
  const tokenString = wx.getStorageSync('access_token');
  if (tokenString) {
    header.Authorization = `Bearer ${tokenString}`;
  }
  return new Promise((resolve, reject) => {
    // 确保 URL 构建正确，避免双斜杠
    const fullUrl = baseUrl.endsWith('/') && url.startsWith('/') 
      ? baseUrl + url.substring(1) 
      : baseUrl + url;
    
    wx.request({
      url: fullUrl,
      method,
      data,
      dataType: 'json', // 微信官方文档中介绍会对数据进行一次JSON.parse
      header,
      success(res) {
        console.log('API请求响应:', {
            url: fullUrl,
            method: method,
            statusCode: res.statusCode,
            data: res.data
        });
        // wx.request的特性，只要有响应就会走success回调
        if (res.data.success) {
            resolve(res);
        } else {
            console.error('API请求失败:', {
                url: fullUrl,
                method: method,
                statusCode: res.statusCode,
                error: res.data
            });
            reject(res);
        }
      },
      fail(err) {
        reject(err);
      },
    });
  });
}

module.exports = request;