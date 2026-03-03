const app = getApp()

Page({
  data: {
    order: {},
    statusText: {
      pending: '待处理',
      processing: '处理中',
      completed: '已完成',
      cancelled: '已取消'
    }
  },

  onLoad(options) {
    if (options.id) {
      this.loadOrderDetail(options.id)
    }
  },

  onShow() {
    // 每次显示页面时刷新订单
    if (this.data.order.id) {
      this.loadOrderDetail(this.data.order.id)
    }
  },

  // 加载订单详情
  loadOrderDetail(orderId) {
    app.getOrderDetail(orderId).then(order => {
      this.setData({
        order: order
      })
    }).catch(() => {
      wx.showToast({
        title: '订单不存在',
        icon: 'none',
        success: () => {
          setTimeout(() => {
            wx.navigateBack()
          }, 1500)
        }
      })
    })
  },

  // 复制订单号
  copyOrderId() {
    wx.setClipboardData({
      data: this.data.order.id,
      success: () => {
        wx.showToast({
          title: '已复制',
          icon: 'success'
        })
      }
    })
  },

  // 拨打电话
  callPhone() {
    wx.makePhoneCall({
      phoneNumber: this.data.order.phone
    })
  },

  // 去支付
  goToPay() {
    wx.navigateTo({
      url: `/pages/payment/payment?orderId=${this.data.order.id}&amount=${this.data.order.totalPrice}`
    })
  },

  // 去评价
  goToReview() {
    wx.navigateTo({
      url: `/pages/review/review?orderId=${this.data.order.id}`
    })
  },

  // 再次下单
  reorder() {
    const order = this.data.order
    
    wx.showModal({
      title: '确认再次下单',
      content: '将使用相同的打印设置创建新订单',
      success: (res) => {
        if (res.confirm) {
          // 将订单设置存储到全局
          app.globalData.reorderData = {
            fileType: order.fileType,
            paperType: order.paperType,
            printSide: order.printSide,
            copies: order.copies,
            pages: order.pages,
            deliveryType: order.deliveryType,
            address: order.address,
            remark: order.remark
          }
          
          wx.switchTab({
            url: '/pages/index/index'
          })
        }
      }
    })
  },

  // 返回首页
  backToHome() {
    wx.switchTab({
      url: '/pages/index/index'
    })
  }
})
