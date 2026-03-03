// cloudfunctions/createOrder/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  
  try {
    const result = await db.collection('orders').add({
      data: {
        ...event,  // 订单数据从前端传过来
        _openid: wxContext.OPENID,  // 自动关联用户
        createTime: db.serverDate(), // 服务器时间
        status: 'pending',           // 默认待处理
        paymentStatus: 'unpaid'
      }
    })
    
    return {
      success: true,
      orderId: result._id  // 返回订单ID
    }
  } catch (err) {
    return {
      success: false,
      error: err
    }
  }
}