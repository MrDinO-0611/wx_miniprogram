const app = getApp()

// ============================================
// 后端服务配置 - 在此处修改你的后端地址
// ============================================
// const API_CONFIG = {
//   // 开发环境
//   development: {
//     baseUrl: 'http://localhost:3000/api',  // 修改为你的后端地址
//     wsUrl: 'ws://localhost:3000/ws',       // WebSocket地址（用于实时通知）
//   },
//   // 生产环境
//   production: {
//     baseUrl: 'https://your-domain.com/api',  // 修改为你的生产环境地址
//     wsUrl: 'wss://your-domain.com/ws',
//   }
// }

// // 当前环境
// const ENV = 'development' // 发布时改为 'production'

// ============================================
// 云开发配置 
// ============================================

wx.cloud.init({
  env: 'cloud1-4g2l6hs548a7d8ac',  
  traceUser: true
})

App({
  // 全局数据
  globalData: {
    userInfo: null,
    userList: [], // 历史用户列表
    orders: [],
    adminPassword: 'tiancai2024',
  },

  // ============================================
  // 应用启动
  // ============================================
  onLaunch() {
    // 加载本地数据（离线模式备用）
    this.loadLocalData()
  },

  // ============================================
  // 微信登录
  // ============================================
  wxLogin() {
    return new Promise((resolve, reject) => {
      wx.login({
        success: (res) => {
          if (res.code) {
            // 发送code到后端换取openid和token
            this.request({
              url: '/auth/login',
              method: 'POST',
              data: { code: res.code }
            }).then(result => {
              if (result.token) {
                this.globalData.token = result.token
                wx.setStorageSync('token', result.token)
              }
              resolve(result)
            }).catch(reject)
          } else {
            reject(res)
          }
        },
        fail: reject
      })
    })
  },

  // ============================================
  // 检查登录状态
  // ============================================
  checkLoginStatus() {
    const token = wx.getStorageSync('token')
    if (token) {
      this.globalData.token = token
      // 验证token有效性
      this.request({
        url: '/auth/verify',
        method: 'GET'
      }).then(() => {
        console.log('Token有效')
      }).catch(() => {
        // token过期，重新登录
        this.wxLogin()
      })
    }
  },

  // ============================================
  // 加载本地数据（离线备用）
  // ============================================
  loadLocalData() {
    // 加载历史用户列表
    const userList = wx.getStorageSync('userList') || []
    this.globalData.userList = userList
    
    // 加载当前用户信息
    const userInfo = wx.getStorageSync('userInfo')
    if (userInfo) {
      this.globalData.userInfo = userInfo
    }
    
    // 加载订单（本地缓存）
    const orders = wx.getStorageSync('orders') || []
    this.globalData.orders = orders
  },

  // ============================================
  // 网络请求封装
  // ============================================
  request(options) {
    return new Promise((resolve, reject) => {
      const token = this.globalData.token
      
      wx.request({
        url: this.globalData.apiBaseUrl + options.url,
        method: options.method || 'GET',
        data: options.data || {},
        header: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        success: (res) => {
          if (res.statusCode === 200) {
            resolve(res.data)
          } else if (res.statusCode === 401) {
            // token过期，重新登录
            this.wxLogin().then(() => {
              // 重试请求
              this.request(options).then(resolve).catch(reject)
            })
          } else {
            reject(res.data)
          }
        },
        fail: (err) => {
          // 网络失败，使用本地数据
          console.log('网络请求失败，使用本地数据', err)
          reject(err)
        }
      })
    })
  },

  // ============================================
  // WebSocket连接（实时通知）
  // ============================================
  connectWebSocket() {
    const token = this.globalData.token
    if (!token) return

    const socket = wx.connectSocket({
      url: `${this.globalData.wsUrl}?token=${token}`
    })

    socket.onOpen(() => {
      console.log('WebSocket连接成功')
      this.globalData.socket = socket
    })

    socket.onMessage((res) => {
      const data = JSON.parse(res.data)
      this.handleSocketMessage(data)
    })

    socket.onClose(() => {
      console.log('WebSocket连接关闭')
      // 5秒后重连
      setTimeout(() => this.connectWebSocket(), 5000)
    })

    socket.onError((err) => {
      console.error('WebSocket错误', err)
    })
  },

  // ============================================
  // 处理WebSocket消息
  // ============================================
  handleSocketMessage(data) {
    switch (data.type) {
      case 'order_update':
        // 订单状态更新
        this.showNotification('订单更新', data.message)
        // 刷新订单列表
        this.refreshOrders()
        break
      case 'new_order':
        // 新订单（管理员接收）
        this.showNotification('新订单', `收到新订单 #${data.orderId}`)
        break
      case 'payment_success':
        // 支付成功
        this.showNotification('支付成功', '您的订单已支付成功')
        break
    }
  },

  // ============================================
  // 显示通知
  // ============================================
  showNotification(title, content) {
    wx.showModal({
      title: title,
      content: content,
      showCancel: false
    })
  },

  // ============================================
  // 请求订阅消息授权
  // ============================================
  requestSubscribeMessage(tmplIds) {
    return new Promise((resolve, reject) => {
      wx.requestSubscribeMessage({
        tmplIds: tmplIds,
        success: (res) => {
          if (res[tmplIds[0]] === 'accept') {
            resolve(true)
          } else {
            resolve(false)
          }
        },
        fail: reject
      })
    })
  },

  // ============================================
  // 发送订阅消息（调用后端接口）
  // ============================================
  sendSubscribeMessage(orderId, templateId, data) {
    return this.request({
      url: '/message/send',
      method: 'POST',
      data: {
        orderId,
        templateId,
        data
      }
    })
  },

  // ============================================
  // 微信支付
  // ============================================
  requestPayment(orderId, amount) {
    return new Promise((resolve, reject) => {
      // 1. 调用后端创建支付订单
      this.request({
        url: '/payment/create',
        method: 'POST',
        data: { orderId, amount }
      }).then(payData => {
        // 2. 调起微信支付
        wx.requestPayment({
          timeStamp: payData.timeStamp,
          nonceStr: payData.nonceStr,
          package: payData.package,
          signType: payData.signType,
          paySign: payData.paySign,
          success: (res) => {
            // 3. 通知后端支付成功
            this.request({
              url: '/payment/confirm',
              method: 'POST',
              data: { orderId }
            }).then(() => {
              resolve(res)
            })
          },
          fail: reject
        })
      }).catch(reject)
    })
  },

  // ============================================
  // 用户信息管理
  // ============================================
  
  // 保存用户信息并添加到历史列表
  saveUserInfo(userInfo) {
    this.globalData.userInfo = userInfo
    wx.setStorageSync('userInfo', userInfo)
    
    // 添加到历史用户列表
    this.addToUserList(userInfo)
    
    // 同步到云端
    this.request({
      url: '/user/info',
      method: 'POST',
      data: userInfo
    }).catch(() => {
      console.log('云端同步失败，已保存到本地')
    })
  },

  // 添加到历史用户列表
  addToUserList(userInfo) {
    let userList = this.globalData.userList || []
    
    // 检查是否已存在
    const index = userList.findIndex(u => 
      u.studentId === userInfo.studentId
    )
    
    if (index !== -1) {
      // 更新已有记录
      userList[index] = { ...userInfo, lastUsed: Date.now() }
    } else {
      // 添加新记录
      userList.push({ ...userInfo, lastUsed: Date.now() })
    }
    
    // 按使用时间排序，只保留最近10个
    userList.sort((a, b) => b.lastUsed - a.lastUsed)
    userList = userList.slice(0, 10)
    
    this.globalData.userList = userList
    wx.setStorageSync('userList', userList)
  },

  // 获取历史用户列表
  getUserList() {
    return this.globalData.userList || []
  },

  // 删除历史用户
  removeFromUserList(studentId) {
    let userList = this.globalData.userList || []
    userList = userList.filter(u => u.studentId !== studentId)
    this.globalData.userList = userList
    wx.setStorageSync('userList', userList)
  },

  // ============================================
  // 订单管理（云端+本地）
  // ============================================
  
  // 创建订单
  async createOrder(orderData) {
    try {
      // 先保存到云端
      const result = await this.request({
        url: '/orders',
        method: 'POST',
        data: orderData
      })
      
      // 云端保存成功，更新本地
      const order = { ...orderData, id: result.orderId, status: 'pending' }
      this.saveOrderLocal(order)
      
      // 请求订阅消息授权
      this.requestSubscribeMessage([
        'ORDER_STATUS_TEMPLATE_ID',  // 替换为你的模板ID
        'ORDER_COMPLETE_TEMPLATE_ID'
      ])
      
      return result.orderId
    } catch (err) {
      // 云端失败，保存到本地（离线模式）
      console.log('云端保存失败，保存到本地')
      const orderId = this.saveOrderLocal({
        ...orderData,
        status: 'pending',
        syncPending: true // 标记待同步
      })
      return orderId
    }
  },

  // 本地保存订单
  saveOrderLocal(order) {
    const orders = this.globalData.orders
    if (!order.id) {
      order.id = Date.now().toString()
    }
    if (!order.createTime) {
      order.createTime = new Date().toLocaleString('zh-CN')
    }
    orders.unshift(order)
    wx.setStorageSync('orders', orders)
    this.globalData.orders = orders
    return order.id
  },

  // 获取订单列表
  async getOrders(forceRefresh = false) {
    if (forceRefresh) {
      try {
        const orders = await this.request({
          url: '/orders',
          method: 'GET'
        })
        this.globalData.orders = orders
        wx.setStorageSync('orders', orders)
        return orders
      } catch (err) {
        console.log('获取云端订单失败，使用本地数据')
        return this.globalData.orders
      }
    }
    return this.globalData.orders
  },

  // 刷新订单
  refreshOrders() {
    return this.getOrders(true)
  },

  // 获取订单详情
  async getOrderDetail(orderId) {
    try {
      const order = await this.request({
        url: `/orders/${orderId}`,
        method: 'GET'
      })
      return order
    } catch (err) {
      // 使用本地数据
      const orders = this.globalData.orders
      return orders.find(o => o.id === orderId)
    }
  },

  // 更新订单状态
  async updateOrderStatus(orderId, status) {
    try {
      await this.request({
        url: `/orders/${orderId}/status`,
        method: 'PUT',
        data: { status }
      })
    } catch (err) {
      console.log('云端更新失败')
    }
    
    // 更新本地
    const orders = this.globalData.orders
    const index = orders.findIndex(o => o.id === orderId)
    if (index !== -1) {
      orders[index].status = status
      orders[index].updateTime = new Date().toLocaleString('zh-CN')
      wx.setStorageSync('orders', orders)
      this.globalData.orders = orders
    }
    
    // 发送状态变更通知
    this.sendStatusNotification(orderId, status)
    
    return true
  },

  // 发送状态变更通知
  sendStatusNotification(orderId, status) {
    const statusText = {
      pending: '待处理',
      processing: '处理中',
      completed: '已完成',
      cancelled: '已取消'
    }
    
    this.request({
      url: '/message/notify',
      method: 'POST',
      data: {
        orderId,
        type: 'status_change',
        content: `您的订单状态已更新为：${statusText[status]}`
      }
    }).catch(() => {})
  },

  // 删除订单
  async deleteOrder(orderId) {
    try {
      await this.request({
        url: `/orders/${orderId}`,
        method: 'DELETE'
      })
    } catch (err) {
      console.log('云端删除失败')
    }
    
    // 删除本地
    const orders = this.globalData.orders
    const index = orders.findIndex(o => o.id === orderId)
    if (index !== -1) {
      orders.splice(index, 1)
      wx.setStorageSync('orders', orders)
      this.globalData.orders = orders
      return true
    }
    return false
  },

  // ============================================
  // 评价系统
  // ============================================
  
  // 提交评价
  async submitReview(orderId, reviewData) {
    try {
      await this.request({
        url: `/orders/${orderId}/review`,
        method: 'POST',
        data: reviewData
      })
    } catch (err) {
      console.log('云端提交失败，保存到本地')
    }
    
    // 更新本地订单
    const orders = this.globalData.orders
    const index = orders.findIndex(o => o.id === orderId)
    if (index !== -1) {
      orders[index].review = reviewData
      orders[index].hasReview = true
      wx.setStorageSync('orders', orders)
      this.globalData.orders = orders
    }
    
    return true
  },

  // 获取评价列表
  async getReviews(page = 1, limit = 10) {
    try {
      const reviews = await this.request({
        url: `/reviews?page=${page}&limit=${limit}`,
        method: 'GET'
      })
      return reviews
    } catch (err) {
      // 从本地订单中提取评价
      const orders = this.globalData.orders
      return orders.filter(o => o.hasReview).map(o => ({
        orderId: o.id,
        ...o.review
      }))
    }
  },

  // ============================================
  // 同步离线数据
  // ============================================
  async syncOfflineData() {
    const orders = this.globalData.orders
    const pendingOrders = orders.filter(o => o.syncPending)
    
    for (const order of pendingOrders) {
      try {
        const result = await this.request({
          url: '/orders',
          method: 'POST',
          data: order
        })
        
        // 同步成功，移除标记
        order.syncPending = false
        order.id = result.orderId
      } catch (err) {
        console.log('订单同步失败', order.id)
      }
    }
    
    wx.setStorageSync('orders', orders)
    this.globalData.orders = orders
  },

  // ============================================
  // 上传文件到服务器
  // ============================================
  uploadFile(filePath, orderId) {
    return new Promise((resolve, reject) => {
      const token = this.globalData.token
      
      wx.uploadFile({
        url: `${this.globalData.apiBaseUrl}/upload`,
        filePath: filePath,
        name: 'file',
        header: {
          'Authorization': token ? `Bearer ${token}` : ''
        },
        formData: {
          orderId: orderId
        },
        success: (res) => {
          if (res.statusCode === 200) {
            resolve(JSON.parse(res.data))
          } else {
            reject(res)
          }
        },
        fail: reject
      })
    })
  }
})
