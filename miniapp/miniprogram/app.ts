/** 有新版本时强制更新：旧版本的记账请求会被服务端拒绝 */
function forceUpdate() {
  if (!wx.canIUse('getUpdateManager')) return
  const manager = wx.getUpdateManager()
  manager.onUpdateReady(() => {
    wx.showModal({
      title: '发现新版本',
      content: '新版本已准备好，请重启使用',
      showCancel: false,
      success: () => manager.applyUpdate()
    })
  })
  manager.onUpdateFailed(() => {
    wx.showModal({
      title: '更新失败',
      content: '新版本下载失败，请删除小程序后重新打开',
      showCancel: false
    })
  })
}

App({
  onLaunch() {
    forceUpdate()
  }
})
