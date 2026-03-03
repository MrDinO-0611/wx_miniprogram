const app = getApp()

Page({
  data: {
    orderId: '',
    amount: '0.00',
    order: null,
    paymentStatus: 'pending', // pending, success, fail
    selectedMethod: 'wechat',
    isPaying: false
  },

  onLoad(options) {
    if (options.orderId) {
      this.setData({
        orderId: options.orderId,
        amount: options.amount || '0.00'
      })
      this.loadOrderDetail(options.orderId)
    }
  },

  // 加载订单详情
  loadOrderDetail(orderId) {
    app.getOrderDetail(orderId).then(order => {
      this.setData({
        order: order
      })
    })
  },

  // 选择支付方式
  selectPaymentMethod(e) {
    const method = e.currentTarget.dataset.method
    this.setData({
      selectedMethod: method
    })
  },

  // 确认支付
  async confirmPayment() {
    if (this.data.isPaying) return
    
    this.setData({ isPaying: true })
    
    try {
      if (this.data.selectedMethod === 'wechat') {
        // 微信支付
        await app.requestPayment(this.data.orderId, this.data.amount)
        
        this.setData({
          paymentStatus: 'success'
        })
        
        // 发送支付成功通知
        app.sendSubscribeMessage(
          this.data.orderId,
          'PAYMENT_SUCCESS_TEMPLATE_ID',
          {
            amount: this.data.amount,
            time: new Date().toLocaleString('zh-CN')
          }
        )
        
      } else {
        // 到店支付 - 直接确认订单
        await app.updateOrderStatus(this.data.orderId, 'pending')
        
        wx.showToast({
          title: '订单已确认',
          icon: 'success'
        })
        
        setTimeout(() => {
          wx.redirectTo({
            url: `/pages/order/order?id=${this.data.orderId}`
          })
        }, 1500)
      }
    } catch (err) {
      console.log('支付失败', err)
      this.setData({
        paymentStatus: 'fail'
      })
    } finally {
      this.setData({ isPaying: false })
    }
  },

  // 取消支付
  cancelPayment() {
    wx.showModal({
      title: '确认取消',
      content: '取消后可在订单详情中继续支付',
      success: (res) => {
        if (res.confirm) {
          wx.redirectTo({
            url: `/pages/order/order?id=${this.data.orderId}`
          })
        }
      }
    })
  },

  // 重新支付
  retryPayment() {
    this.setData({
      paymentStatus: 'pending'
    })
  },

  // 查看订单
  viewOrder() {
    wx.redirectTo({
      url: `/pages/order/order?id=${this.data.orderId}`
    })
  },

  // 返回首页
  backToHome() {
    wx.switchTab({
      url: '/pages/index/index'
    })
  }
})
