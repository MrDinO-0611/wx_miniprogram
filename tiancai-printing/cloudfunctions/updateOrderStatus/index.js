// cloudfunctions/updateOrderStatus/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { orderId, status } = event
  
  try {
    await db.collection('orders').doc(orderId).update({
      data: {
        status: status,
        updateTime: db.serverDate()
      }
    })
    
    return { success: true }
  } catch (err) {
    return { success: false, error: err }
  }
}