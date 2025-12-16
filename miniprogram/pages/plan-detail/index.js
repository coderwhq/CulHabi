Page({
  data: {
    planData: null
  },

  onLoad() {
    const eventChannel = this.getOpenerEventChannel();
    if (eventChannel && eventChannel.on) {
      eventChannel.on('acceptPlanData', (data) => {
        this.setData({
          planData: data
        });
      });
    }
  }
})