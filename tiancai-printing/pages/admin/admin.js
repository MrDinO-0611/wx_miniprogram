const app = getApp()

Page({
  data: {
    isLoggedIn: false,
    password: '',
    orders: [],
    filteredOrders: [],
    currentFilter: 'all',
    filterText: '',
    stats: {
      pending: 0,
      processing: 0,
      completed: 0,
      todayRevenue: '0.00'
    },
    statusText: {
      pending: '待处理',
      processing: '处理中',
      completed: '已完成',
      cancelled: '已取消'
    },
    isLoading: false
  },

  onLoad() {
    this.checkLoginStatus()
  },

  onShow() {
    if (this.data.isLoggedIn) {
      this.loadOrders()
    }
  },

  // 下拉刷新
  onPullDownRefresh() {
    if (this.data.isLoggedIn) {
      this.loadOrders(true).then(() => {
        wx.stopPullDownRefresh()
      })
    } else {
      wx.stopPullDownRefresh()
    }
  },

  // 检查登录状态
  checkLoginStatus() {
    const isLoggedIn = wx.getStorageSync('adminLoggedIn') || false
    this.setData({
      isLoggedIn: isLoggedIn
    })
    if (isLoggedIn) {
      this.loadOrders()
    }
  },

  // 加载订单数据
  async loadOrders(forceRefresh = false) {
    if (this.data.isLoading) return
    
    this.setData({ isLoading: true })
    
    try {
      const orders = await app.getOrders(forceRefresh)
      
      this.setData({
        orders: orders
      })
      
      this.filterOrders()
      this.calculateStats()
    } catch (err) {
      console.log('加载订单失败', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    } finally {
      this.setData({ isLoading: false })
    }
  },

  // 密码输入
  onPasswordInput(e) {
    this.setData({
      password: e.detail.value
    })
  },

  // 登录
  login() {
    const { password } = this.data
    const correctPassword = app.globalData.adminPassword
    
    if (password === correctPassword) {
      wx.setStorageSync('adminLoggedIn', true)
      this.setData({
        isLoggedIn: true,
        password: ''
      })
      this.loadOrders()
      wx.showToast({
        title: '登录成功',
        icon: 'success'
      })
    } else {
      wx.showToast({
        title: '密码错误',
        icon: 'none'
      })
    }
  },

  // 退出登录
  logout() {
    wx.showModal({
      title: '确认退出',
      content: '确定要退出管理员账号吗？',
      success: (res) => {
        if (res.confirm) {
          wx.setStorageSync('adminLoggedIn', false)
          this.setData({
            isLoggedIn: false
          })
        }
      }
    })
  },

  // 筛选订单
  onFilterChange(e) {
    const filter = e.currentTarget.dataset.filter
    const filterTextMap = {
      all: '',
      pending: '待处理',
      processing: '处理中',
      completed: '已完成',
      unpaid: '未支付',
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
      case 'unpaid':
        filtered = orders.filter(o => o.paymentStatus !== 'paid')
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
    const today = new Date().toDateString()
    
    let todayRevenue = 0
    
    orders.forEach(order => {
      if (order.status !== 'cancelled' && order.paymentStatus === 'paid') {
        const orderDate = new Date(order.createTime).toDateString()
        if (orderDate === today) {
          todayRevenue += parseFloat(order.totalPrice) || 0
        }
      }
    })
    
    this.setData({
      stats: {
        pending: orders.filter(o => o.status === 'pending').length,
        processing: orders.filter(o => o.status === 'processing').length,
        completed: orders.filter(o => o.status === 'completed').length,
        todayRevenue: todayRevenue.toFixed(2)
      }
    })
  },

  // 更新订单状态
  updateStatus(e) {
    const { id, status } = e.currentTarget.dataset
    const statusText = this.data.statusText[status]
    
    wx.showModal({
      title: '确认操作',
      content: `确定要将该订单标记为"${statusText}"吗？`,
      success: (res) => {
        if (res.confirm) {
          app.updateOrderStatus(id, status).then(() => {
            wx.showToast({
              title: '操作成功',
              icon: 'success'
            })
            this.loadOrders(true)
          }).catch(() => {
            wx.showToast({
              title: '操作失败',
              icon: 'none'
            })
          })
        }
      }
    })
  },

  // 通知用户
  notifyUser(e) {
    const orderId = e.currentTarget.dataset.id
    
    wx.showModal({
      title: '发送通知',
      content: '确定要通知用户订单已完成？',
      success: (res) => {
        if (res.confirm) {
          app.sendSubscribeMessage(
            orderId,
            'ORDER_COMPLETE_TEMPLATE_ID',
            {
              status: '已完成',
              time: new Date().toLocaleString('zh-CN')
            }
          ).then(() => {
            wx.showToast({
              title: '通知已发送',
              icon: 'success'
            })
          }).catch(() => {
            wx.showToast({
              title: '发送失败',
              icon: 'none'
            })
          })
        }
      }
    })
  },

  // 删除订单
  deleteOrder(e) {
    const { id } = e.currentTarget.dataset
    
    wx.showModal({
      title: '确认删除',
      content: '确定要删除该订单吗？此操作不可恢复。',
      confirmColor: '#ef4444',
      success: (res) => {
        if (res.confirm) {
          app.deleteOrder(id).then(() => {
            wx.showToast({
              title: '删除成功',
              icon: 'success'
            })
            this.loadOrders(true)
          }).catch(() => {
            wx.showToast({
              title: '删除失败',
              icon: 'none'
            })
          })
        }
      }
    })
  },

  // 拨打电话
  callPhone(e) {
    const phone = e.currentTarget.dataset.phone
    wx.makePhoneCall({
      phoneNumber: phone
    })
  },

  // 同步数据
  syncData() {
    wx.showLoading({ title: '同步中...' })
    
    app.syncOfflineData().then(() => {
      return this.loadOrders(true)
    }).then(() => {
      wx.hideLoading()
      wx.showToast({
        title: '同步成功',
        icon: 'success'
      })
    }).catch(() => {
      wx.hideLoading()
      wx.showToast({
        title: '同步失败',
        icon: 'none'
      })
    })
  },

  // 群发通知
  sendNotification() {
    wx.showModal({
      title: '群发通知',
      content: '向所有待处理订单用户发送通知？',
      success: (res) => {
        if (res.confirm) {
          const pendingOrders = this.data.orders.filter(o => o.status === 'pending')
          
          pendingOrders.forEach(order => {
            app.sendSubscribeMessage(
              order.id,
              'ORDER_STATUS_TEMPLATE_ID',
              {
                status: '正在处理中',
                message: '您的订单正在处理，请耐心等待'
              }
            )
          })
          
          wx.showToast({
            title: `已发送${pendingOrders.length}条通知`,
            icon: 'success'
          })
        }
      }
    })
  },

  // 查看评价
  viewReviews() {
    wx.navigateTo({
      url: '/pages/review/review'
    })
  },

  // 导出数据
  exportData() {
    wx.showActionSheet({
      itemList: ['导出为Excel', '导出为JSON'],
      success: (res) => {
        if (res.tapIndex === 0) {
          this.exportToExcel()
        } else {
          this.exportToJSON()
        }
      }
    })
  },

  // 导出为Excel（调用后端接口）
  exportToExcel() {
    app.request({
      url: '/export/excel',
      method: 'GET'
    }).then(result => {
      wx.showModal({
        title: '导出成功',
        content: `下载链接：${result.downloadUrl}`,
        showCancel: false
      })
    }).catch(() => {
      wx.showToast({
        title: '导出失败',
        icon: 'none'
      })
    })
  },

  // 导出为JSON
  exportToJSON() {
    const dataStr = JSON.stringify(this.data.orders, null, 2)
    console.log('订单数据：', dataStr)
    
    wx.showModal({
      title: '导出成功',
      content: '数据已输出到控制台，请在开发者工具中查看',
      showCancel: false
    })
  },

  // 清空所有数据
  clearAllData() {
    wx.showModal({
      title: '危险操作',
      content: '确定要清空所有订单数据吗？此操作不可恢复！',
      confirmColor: '#ef4444',
      success: (res) => {
        if (res.confirm) {
          wx.showModal({
            title: '再次确认',
            content: '您真的确定要删除所有数据吗？',
            confirmColor: '#ef4444',
            success: (res2) => {
              if (res2.confirm) {
                // 清空云端数据
                app.request({
                  url: '/orders/all',
                  method: 'DELETE'
                }).catch(() => {})
                
                // 清空本地数据
                wx.setStorageSync('orders', [])
                app.globalData.orders = []
                
                this.loadOrders()
                
                wx.showToast({
                  title: '数据已清空',
                  icon: 'success'
                })
              }
            }
          })
        }
      }
    })
  }
})
