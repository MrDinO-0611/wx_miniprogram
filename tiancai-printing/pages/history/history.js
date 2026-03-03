const app = getApp()

Page({
  data: {
    orders: [],
    filteredOrders: [],
    currentFilter: 'all',
    filterText: '',
    stats: {
      totalOrders: 0,
      totalPages: 0,
      totalAmount: '0.00'
    },
    statusText: {
      pending: '待处理',
      processing: '处理中',
      completed: '已完成',
      cancelled: '已取消'
    },
    page: 1,
    limit: 10,
    hasMore: true,
    isLoading: false
  },

  onLoad() {
    this.loadOrders()
  },

  onShow() {
    // 每次显示页面时刷新订单
    this.loadOrders(true)
  },

  // 加载订单列表
  async loadOrders(refresh = false) {
    if (this.data.isLoading) return
    
    this.setData({ isLoading: true })
    
    try {
      if (refresh) {
        this.setData({ page: 1 })
      }
      
      const orders = await app.getOrders(refresh)
      
      this.setData({
        orders: orders,
        hasMore: orders.length >= this.data.limit
      })
      
      this.filterOrders()
      this.calculateStats()
    } catch (err) {
      console.log('加载订单失败', err)
    } finally {
      this.setData({ isLoading: false })
    }
  },

  // 筛选订单
  onFilterChange(e) {
    const filter = e.currentTarget.dataset.filter
    const filterTextMap = {
      all: '',
      pending: '待处理',
      processing: '处理中',
      completed: '已完成',
      unreviewed: '待评价',
      cancelled: '已取消'
    }
    
    this.setData({
      currentFilter: filter,
      filterText: filterTextMap[filter]
    })
    
    this.filterOrders()
  },

  // 过滤订单
  filterOrders() {
    const { orders, currentFilter } = this.data
    let filtered = orders
    
    switch (currentFilter) {
      case 'pending':
        filtered = orders.filter(o => o.status === 'pending')
        break
      case 'processing':
        filtered = orders.filter(o => o.status === 'processing')
        break
      case 'completed':
        filtered = orders.filter(o => o.status === 'completed')
        break
      case 'unreviewed':
        filtered = orders.filter(o => o.status === 'completed' && !o.hasReview)
        break
      case 'cancelled':
        filtered = orders.filter(o => o.status === 'cancelled')
        break
      default:
        filtered = orders
    }
    
    this.setData({
      filteredOrders: filtered
    })
  },

  // 计算统计
  calculateStats() {
    const { orders } = this.data
    
    let totalPages = 0
    let totalAmount = 0
    
    orders.forEach(order => {
      if (order.status !== 'cancelled') {
        totalPages += (parseInt(order.pages) || 0) * (parseInt(order.copies) || 0)
        totalAmount += parseFloat(order.totalPrice) || 0
      }
    })
    
    this.setData({
      stats: {
        totalOrders: orders.length,
        totalPages: totalPages,
        totalAmount: totalAmount.toFixed(2)
      }
    })
  },

  // 查看订单详情
  viewOrderDetail(e) {
    const orderId = e.currentTarget.dataset.id
    wx.navigateTo({
      url: `/pages/order/order?id=${orderId}`
    })
  },

  // 去评价
  goToReview(e) {
    const orderId = e.currentTarget.dataset.id
    wx.navigateTo({
      url: `/pages/review/review?orderId=${orderId}`
    })
  },

  // 去支付
  goToPay(e) {
    const orderId = e.currentTarget.dataset.id
    const amount = e.currentTarget.dataset.amount
    wx.navigateTo({
      url: `/pages/payment/payment?orderId=${orderId}&amount=${amount}`
    })
  },

  // 再次下单
  reorder(e) {
    const order = e.currentTarget.dataset.order
    
    wx.showModal({
      title: '确认再次下单',
      content: '将使用相同的打印设置创建新订单',
      success: (res) => {
        if (res.confirm) {
          // 将订单设置存储到全局，在首页读取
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

  // 去打印
  goToPrint() {
    wx.switchTab({
      url: '/pages/index/index'
    })
  },

  // 加载更多
  loadMore() {
    if (!this.data.hasMore) return
    
    this.setData({
      page: this.data.page + 1
    })
    
    this.loadOrders()
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.loadOrders(true).then(() => {
      wx.stopPullDownRefresh()
    })
  }
})
