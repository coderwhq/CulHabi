import { createAgentProject } from '../../api/agent';

Page({
  data: {
    planData: null,
    workspaceId: ''
  },

  onLoad() {
    const eventChannel = this.getOpenerEventChannel();
    if (eventChannel && eventChannel.on) {
      eventChannel.on('acceptPlanData', (data) => {
        const { workspaceId, ...planData } = data;
        this.setData({
          planData,
          workspaceId: workspaceId || ''
        });
      });
    }
  },

  async onSubmit(e) {
    const projectData = e.detail;
    const { workspaceId } = this.data;

    if (!workspaceId) {
      wx.showToast({
        title: '缺少工作区信息',
        icon: 'error'
      });
      return;
    }

    wx.showLoading({ title: '创建中...' });

    try {
      const payload = {
        workspaceId,
        ...projectData
      };
      
      const res = await createAgentProject(payload);
      
      wx.hideLoading();
      
      if (res.data && res.data.success) {
        wx.showToast({
          title: '计划创建成功',
          icon: 'success'
        });
        
        // Navigate back or to the project list
        setTimeout(() => {
           wx.switchTab({
             url: '/pages/project/index'
           });
        }, 1500);
      } else {
        throw new Error(res.data.message || '创建失败');
      }
    } catch (err) {
      wx.hideLoading();
      console.error('Create project failed', err);
      wx.showToast({
        title: err.message || '创建失败，请重试',
        icon: 'none'
      });
    }
  }
})