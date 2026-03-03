const app = getApp()

Page({
  data: {
    // 用户信息
    userInfo: {
      className: '',
      name: '',
      studentId: '',
      phone: ''
    },
    // 历史用户列表
    userList: [],
    // 选中的历史用户
    selectedUserId: null,
    // 是否保存到历史
    saveToHistory: true,
    // 订单信息
    order: {
      fileType: 'document',
      paperType: '70g',
      printSide: 'single',
      copies: 1,
      pages: '',
      deadline: '',
      deliveryType: 'self',
      address: '',
      remark: '',
      filePath: '',
      fileName: '',
      fileSize: ''
    },
    // 时间选择器
    timeRange: [[], []],
    timeIndex: [0, 0],
    // 价格
    totalPrice: '0.00',
    priceDetail: '',
    // 表单验证
    isValid: false,
    // 提交状态
    isSubmitting: false
  },

  onLoad() {
    this.initTimeRange()
    this.loadUserList()
    this.loadLastUser()
  },

  onShow() {
    // 每次显示页面时刷新用户列表
    this.loadUserList()
  },

  // ============================================
  // 初始化时间选择器
  // ============================================
  initTimeRange() {
    const hours = []
    const minutes = ['00分', '30分']
    
    const today = new Date()
    
    // 生成今天和明天的时间选项
    for (let d = 0; d < 2; d++) {
      const date = new Date(today)
      date.setDate(date.getDate() + d)
      const month = date.getMonth() + 1
      const day = date.getDate()
      const datePrefix = d === 0 ? '今天' : '明天'
      
      for (let h = 8; h <= 22; h++) {
        const timeStr = `${datePrefix} ${h.toString().padStart(2, '0')}:00`;
        hours.push(timeStr)
        if (h < 22) {
          const timeStr30 = `${datePrefix} ${h.toString().padStart(2, '0')}:30`;
          hours.push(timeStr30)
        }
      }
    }
    
    this.setData({
      'timeRange[0]': hours,
      'timeRange[1]': minutes
    })
  },

  // ============================================
  // 加载历史用户列表
  // ============================================
  loadUserList() {
    const userList = app.getUserList()
    this.setData({
      userList: userList
    })
  },

  // ============================================
  // 加载上次使用的用户
  // ============================================
  loadLastUser() {
    const userInfo = app.globalData.userInfo
    if (userInfo) {
      this.setData({
        userInfo: userInfo
      })
    }
  },

  // ============================================
  // 选择历史用户
  // ============================================
  selectHistoryUser(e) {
    const user = e.currentTarget.dataset.user
    
    this.setData({
      userInfo: {
        className: user.className,
        name: user.name,
        studentId: user.studentId,
        phone: user.phone
      },
      selectedUserId: user.studentId
    })
    
    this.calculatePrice()
    this.validateForm()
    
    wx.showToast({
      title: '已填充用户信息',
      icon: 'none'
    })
  },

  // ============================================
  // 删除历史用户
  // ============================================
  deleteUser(e) {
    const studentId = e.currentTarget.dataset.id
    
    wx.showModal({
      title: '确认删除',
      content: '删除该历史用户？',
      success: (res) => {
        if (res.confirm) {
          app.removeFromUserList(studentId)
          this.loadUserList()
          
          // 如果删除的是当前选中的用户，清空表单
          if (this.data.selectedUserId === studentId) {
            this.setData({
              userInfo: {
                className: '',
                name: '',
                studentId: '',
                phone: ''
              },
              selectedUserId: null
            })
          }
        }
      }
    })
  },

  // ============================================
  // 获取微信手机号
  // ============================================
  getPhoneNumber(e) {
    if (e.detail.errMsg === 'getPhoneNumber:ok') {
      // 调用后端解密手机号
      app.request({
        url: '/auth/phone',
        method: 'POST',
        data: {
          encryptedData: e.detail.encryptedData,
          iv: e.detail.iv
        }
      }).then(result => {
        this.setData({
          'userInfo.phone': result.phoneNumber
        })
        this.validateForm()
      }).catch(() => {
        wx.showToast({
          title: '获取手机号失败',
          icon: 'none'
        })
      })
    }
  },

  // ============================================
  // 切换保存历史
  // ============================================
  toggleSaveHistory() {
    this.setData({
      saveToHistory: !this.data.saveToHistory
    })
  },

  // ============================================
  // 输入框变化
  // ============================================
  onInputChange(e) {
    const field = e.currentTarget.dataset.field
    const value = e.detail.value
    
    if (['className', 'name', 'studentId', 'phone'].includes(field)) {
      this.setData({
        [`userInfo.${field}`]: value,
        selectedUserId: null // 手动输入时取消选中历史用户
      })
    } else {
      this.setData({
        [`order.${field}`]: value
      })
    }
    
    this.calculatePrice()
    this.validateForm()
  },

  // ============================================
  // 选择器变化
  // ============================================
  onSelectChange(e) {
    const type = e.currentTarget.dataset.type
    const value = e.currentTarget.dataset.value
    
    this.setData({
      [`order.${type}`]: value
    })
    
    this.calculatePrice()
    this.validateForm()
  },

  // ============================================
  // 份数变化
  // ============================================
  onCopiesChange(e) {
    const action = e.currentTarget.dataset.action
    let copies = this.data.order.copies
    
    if (action === 'minus' && copies > 1) {
      copies--
    } else if (action === 'plus' && copies < 100) {
      copies++
    }
    
    this.setData({
      'order.copies': copies
    })
    
    this.calculatePrice()
    this.validateForm()
  },

  // ============================================
  // 时间选择变化
  // ============================================
  onTimeChange(e) {
    const value = e.detail.value
    const timeStr = this.data.timeRange[0][value[0]]
    
    this.setData({
      'order.deadline': timeStr,
      timeIndex: value
    })
    
    this.validateForm()
  },

  // ============================================
  // 选择文件
  // ============================================
  chooseFile() {
    wx.showActionSheet({
      itemList: ['从聊天记录选择', '从手机相册选择', '拍照'],
      success: (res) => {
        switch (res.tapIndex) {
          case 0:
            this.chooseMessageFile()
            break
          case 1:
            this.chooseImageFromAlbum()
            break
          case 2:
            this.takePhoto()
            break
        }
      }
    })
  },

  // 从聊天记录选择文件
  chooseMessageFile() {
    wx.chooseMessageFile({
      count: 1,
      type: 'all',
      success: (res) => {
        const file = res.tempFiles[0]
        this.setFileInfo(file.path, file.name, file.size)
      }
    })
  },

  // 从相册选择图片
  chooseImageFromAlbum() {
    wx.chooseImage({
      count: 1,
      sourceType: ['album'],
      success: (res) => {
        const filePath = res.tempFilePaths[0]
        wx.getImageInfo({
          src: filePath,
          success: (info) => {
            this.setFileInfo(filePath, '图片文件', info.width * info.height / 1000)
          }
        })
      }
    })
  },

  // 拍照
  takePhoto() {
    wx.chooseImage({
      count: 1,
      sourceType: ['camera'],
      success: (res) => {
        const filePath = res.tempFilePaths[0]
        this.setFileInfo(filePath, '照片', 0)
      }
    })
  },

  // 设置文件信息
  setFileInfo(path, name, size) {
    let sizeStr = ''
    if (size > 0) {
      if (size < 1024) {
        sizeStr = size.toFixed(2) + ' KB'
      } else {
        sizeStr = (size / 1024).toFixed(2) + ' MB'
      }
    }
    
    this.setData({
      'order.filePath': path,
      'order.fileName': name,
      'order.fileSize': sizeStr
    })
    
    this.validateForm()
  },

  // 删除文件
  deleteFile() {
    this.setData({
      'order.filePath': '',
      'order.fileName': '',
      'order.fileSize': ''
    })
    this.validateForm()
  },

  // ============================================
  // 计算价格
  // ============================================
  calculatePrice() {
    const { fileType, paperType, printSide, copies, pages, deliveryType } = this.data.order
    
    if (!pages || pages <= 0) {
      this.setData({
        totalPrice: '0.00',
        priceDetail: ''
      })
      return
    }
    
    // 基础价格
    let pricePerPage = 0.1
    
    // 纸张类型加价
    if (paperType === '80g') {
      pricePerPage += 0.05
    }
    
    // 双面打印优惠
    if (printSide === 'double') {
      pricePerPage = pricePerPage * 1.8
    }
    
    // 照片打印加价
    if (fileType === 'photo') {
      pricePerPage += 0.3
    }
    
    const totalPages = parseInt(pages) * copies
    let totalPrice = totalPages * pricePerPage
    
    // 配送费
    let deliveryFee = 0
    if (deliveryType === 'delivery') {
      deliveryFee = 2.0
      totalPrice += deliveryFee
    }
    
    // 生成价格明细
    let detail = `${paperType}纸张`
    if (printSide === 'double') {
      detail += '·双面'
    } else {
      detail += '·单面'
    }
    if (fileType === 'photo') {
      detail += '·彩印'
    }
    detail += ` | ${totalPages}张 × ¥${pricePerPage.toFixed(2)}`
    
    this.setData({
      totalPrice: totalPrice.toFixed(2),
      priceDetail: detail
    })
  },

  // ============================================
  // 验证表单
  // ============================================
  validateForm() {
    const { userInfo, order } = this.data
    
    let isValid = 
      userInfo.className.trim() !== '' &&
      userInfo.name.trim() !== '' &&
      userInfo.studentId.trim() !== '' &&
      userInfo.phone.trim() !== '' &&
      userInfo.phone.length === 11 &&
      order.pages !== '' &&
      parseInt(order.pages) > 0 &&
      order.deadline !== '' &&
      order.filePath !== ''
    
    // 送货上门需要地址
    if (order.deliveryType === 'delivery') {
      isValid = isValid && order.address.trim() !== ''
    }
    
    this.setData({
      isValid: isValid
    })
  },

  // ============================================
  // 提交订单
  // ============================================
  async submitOrder() {
    if (!this.data.isValid || this.data.isSubmitting) {
      return
    }
    
    this.setData({ isSubmitting: true })
    
    try {
      // 保存用户信息
      if (this.data.saveToHistory) {
        app.saveUserInfo(this.data.userInfo)
      }
      
      // 构建订单数据
      const orderData = {
        ...this.data.order,
        ...this.data.userInfo,
        totalPrice: this.data.totalPrice
      }
      
      // 创建订单
      const orderId = await app.createOrder(orderData)
      
      // 上传文件
      if (this.data.order.filePath) {
        try {
          await app.uploadFile(this.data.order.filePath, orderId)
        } catch (err) {
          console.log('文件上传失败', err)
        }
      }
      
      // 请求订阅消息授权
      const subscribed = await app.requestSubscribeMessage([
        'ORDER_STATUS_TEMPLATE_ID',
        'ORDER_COMPLETE_TEMPLATE_ID'
      ])
      
      wx.showToast({
        title: '订单创建成功',
        icon: 'success',
        duration: 1500
      })
      
      // 跳转到支付页面
      setTimeout(() => {
        wx.navigateTo({
          url: `/pages/payment/payment?orderId=${orderId}&amount=${this.data.totalPrice}`
        })
        
        // 重置表单
        this.resetForm()
      }, 1500)
      
    } catch (err) {
      wx.showToast({
        title: '订单创建失败',
        icon: 'none'
      })
    } finally {
      this.setData({ isSubmitting: false })
    }
  },

  // ============================================
  // 重置表单
  // ============================================
  resetForm() {
    this.setData({
      order: {
        fileType: 'document',
        paperType: '70g',
        printSide: 'single',
        copies: 1,
        pages: '',
        deadline: '',
        deliveryType: 'self',
        address: '',
        remark: '',
        filePath: '',
        fileName: '',
        fileSize: ''
      },
      totalPrice: '0.00',
      priceDetail: '',
      isValid: false,
      selectedUserId: null
    })
  }
})
