const app = getApp()

Page({
  data: {
    orderId: '',
    order: null,
    rating: 0,
    ratingText: '点击星星评分',
    ratingTexts: ['非常不满意', '不满意', '一般', '满意', '非常满意'],
    serviceTags: ['打印清晰', '速度快', '服务态度好', '纸张质量好', '送货上门快', '价格合理', '包装完好'],
    selectedTags: [],
    content: '',
    isAnonymous: false,
    canSubmit: false,
    isSubmitting: false,
    reviews: []
  },

  onLoad(options) {
    if (options.orderId) {
      this.setData({
        orderId: options.orderId
      })
      this.loadOrderDetail(options.orderId)
      this.loadReviews()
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

  // 加载评价列表
  loadReviews() {
    app.getReviews(1, 5).then(reviews => {
      this.setData({
        reviews: reviews
      })
    })
  },

  // 设置评分
  setRating(e) {
    const value = parseInt(e.currentTarget.dataset.value)
    
    this.setData({
      rating: value,
      ratingText: this.data.ratingTexts[value - 1]
    })
    
    this.checkCanSubmit()
  },

  // 切换标签
  toggleTag(e) {
    const tag = e.currentTarget.dataset.tag
    let selectedTags = this.data.selectedTags
    
    if (selectedTags.includes(tag)) {
      selectedTags = selectedTags.filter(t => t !== tag)
    } else {
      selectedTags.push(tag)
    }
    
    this.setData({
      selectedTags: selectedTags
    })
  },

  // 输入评价内容
  onContentInput(e) {
    this.setData({
      content: e.detail.value
    })
    this.checkCanSubmit()
  },

  // 切换匿名
  toggleAnonymous(e) {
    this.setData({
      isAnonymous: e.detail.value
    })
  },

  // 检查是否可以提交
  checkCanSubmit() {
    const canSubmit = this.data.rating > 0 && this.data.content.trim().length >= 5
    this.setData({
      canSubmit: canSubmit
    })
  },

  // 提交评价
  async submitReview() {
    if (!this.data.canSubmit || this.data.isSubmitting) {
      return
    }
    
    this.setData({ isSubmitting: true })
    
    try {
      const reviewData = {
        rating: this.data.rating,
        tags: this.data.selectedTags,
        content: this.data.content.trim(),
        isAnonymous: this.data.isAnonymous,
        createTime: new Date().toLocaleString('zh-CN'),
        userName: this.data.order ? this.data.order.name : ''
      }
      
      await app.submitReview(this.data.orderId, reviewData)
      
      wx.showToast({
        title: '评价成功',
        icon: 'success',
        duration: 1500,
        success: () => {
          setTimeout(() => {
            wx.navigateBack()
          }, 1500)
        }
      })
    } catch (err) {
      wx.showToast({
        title: '评价失败',
        icon: 'none'
      })
    } finally {
      this.setData({ isSubmitting: false })
    }
  }
})
