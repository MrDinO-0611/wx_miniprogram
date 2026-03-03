# 天财宿舍打印社 - 后端API接入指南

本文档详细说明如何接入后端服务，以及需要实现的所有API接口。

## 目录
1. [快速开始](#快速开始)
2. [配置说明](#配置说明)
3. [API接口列表](#api接口列表)
4. [数据模型](#数据模型)
5. [WebSocket实时通知](#websocket实时通知)
6. [微信支付接入](#微信支付接入)
7. [订阅消息模板](#订阅消息模板)

---

## 快速开始

### 1. 修改后端地址

打开 `app.js`，修改以下配置：

```javascript
const API_CONFIG = {
  // 开发环境
  development: {
    baseUrl: 'http://localhost:3000/api',  // 修改为你的后端地址
    wsUrl: 'ws://localhost:3000/ws',       // WebSocket地址
  },
  // 生产环境
  production: {
    baseUrl: 'https://your-domain.com/api',  // 你的生产环境域名
    wsUrl: 'wss://your-domain.com/ws',
  }
}
```

### 2. 设置环境

```javascript
const ENV = 'development' // 开发用 'development'，发布用 'production'
```

---

## 配置说明

### 需要配置的参数

| 参数 | 说明 | 获取方式 |
|------|------|----------|
| `appid` | 微信小程序AppID | 微信公众平台 |
| `appsecret` | 微信小程序AppSecret | 微信公众平台 |
| `mchid` | 微信支付商户号 | 微信支付平台 |
| `apikey` | 微信支付API密钥 | 微信支付平台 |
| `template_ids` | 订阅消息模板ID | 微信公众平台 |

---

## API接口列表

### 1. 用户认证接口

#### 1.1 微信登录
```
POST /api/auth/login
```

**请求参数：**
```json
{
  "code": "微信登录凭证"
}
```

**响应数据：**
```json
{
  "code": 200,
  "message": "登录成功",
  "data": {
    "token": "用户token",
    "openid": "用户openid",
    "expiresIn": 7200
  }
}
```

**实现说明：**
1. 使用code调用微信接口获取openid和session_key
2. 根据openid查询或创建用户
3. 生成JWT token返回给小程序

```javascript
// 后端示例代码 (Node.js)
const jwt = require('jsonwebtoken');
const axios = require('axios');

app.post('/api/auth/login', async (req, res) => {
  const { code } = req.body;
  
  // 调用微信接口
  const wxRes = await axios.get('https://api.weixin.qq.com/sns/jscode2session', {
    params: {
      appid: 'YOUR_APPID',
      secret: 'YOUR_SECRET',
      js_code: code,
      grant_type: 'authorization_code'
    }
  });
  
  const { openid, session_key } = wxRes.data;
  
  // 查询或创建用户
  let user = await User.findOne({ openid });
  if (!user) {
    user = await User.create({ openid });
  }
  
  // 生成token
  const token = jwt.sign(
    { userId: user._id, openid },
    'YOUR_JWT_SECRET',
    { expiresIn: '7d' }
  );
  
  res.json({
    code: 200,
    data: { token, openid }
  });
});
```

#### 1.2 验证Token
```
GET /api/auth/verify
```

**请求头：**
```
Authorization: Bearer {token}
```

**响应数据：**
```json
{
  "code": 200,
  "message": "token有效",
  "data": {
    "userId": "用户ID",
    "openid": "用户openid"
  }
}
```

#### 1.3 获取手机号
```
POST /api/auth/phone
```

**请求参数：**
```json
{
  "encryptedData": "加密数据",
  "iv": "加密算法的初始向量"
}
```

**响应数据：**
```json
{
  "code": 200,
  "data": {
    "phoneNumber": "13800138000",
    "purePhoneNumber": "13800138000",
    "countryCode": "86"
  }
}
```

---

### 2. 订单接口

#### 2.1 创建订单
```
POST /api/orders
```

**请求头：**
```
Authorization: Bearer {token}
```

**请求参数：**
```json
{
  "className": "会计2301",
  "name": "张三",
  "studentId": "20230001",
  "phone": "13800138000",
  "fileType": "document",
  "paperType": "70g",
  "printSide": "single",
  "copies": 1,
  "pages": 10,
  "deadline": "今天 14:00",
  "deliveryType": "self",
  "address": "",
  "remark": "",
  "totalPrice": "1.00"
}
```

**响应数据：**
```json
{
  "code": 200,
  "message": "订单创建成功",
  "data": {
    "orderId": "订单ID"
  }
}
```

#### 2.2 获取订单列表
```
GET /api/orders?page=1&limit=10&status=pending
```

**请求头：**
```
Authorization: Bearer {token}
```

**查询参数：**
| 参数 | 类型 | 说明 |
|------|------|------|
| page | number | 页码，默认1 |
| limit | number | 每页数量，默认10 |
| status | string | 订单状态筛选 |

**响应数据：**
```json
{
  "code": 200,
  "data": {
    "list": [
      {
        "id": "订单ID",
        "className": "会计2301",
        "name": "张三",
        "studentId": "20230001",
        "phone": "13800138000",
        "fileType": "document",
        "paperType": "70g",
        "printSide": "single",
        "copies": 1,
        "pages": 10,
        "deadline": "今天 14:00",
        "deliveryType": "self",
        "address": "",
        "remark": "",
        "totalPrice": "1.00",
        "status": "pending",
        "paymentStatus": "unpaid",
        "createTime": "2024-01-01 12:00:00",
        "updateTime": "2024-01-01 12:00:00"
      }
    ],
    "total": 100,
    "page": 1,
    "limit": 10
  }
}
```

#### 2.3 获取订单详情
```
GET /api/orders/{orderId}
```

**响应数据：**
```json
{
  "code": 200,
  "data": {
    "id": "订单ID",
    "className": "会计2301",
    "name": "张三",
    "studentId": "20230001",
    "phone": "13800138000",
    "fileType": "document",
    "paperType": "70g",
    "printSide": "single",
    "copies": 1,
    "pages": 10,
    "deadline": "今天 14:00",
    "deliveryType": "self",
    "address": "",
    "remark": "",
    "totalPrice": "1.00",
    "status": "pending",
    "paymentStatus": "unpaid",
    "createTime": "2024-01-01 12:00:00",
    "updateTime": "2024-01-01 12:00:00",
    "hasReview": false
  }
}
```

#### 2.4 更新订单状态
```
PUT /api/orders/{orderId}/status
```

**请求参数：**
```json
{
  "status": "processing"
}
```

**状态值：**
- `pending` - 待处理
- `processing` - 处理中
- `completed` - 已完成
- `cancelled` - 已取消

#### 2.5 删除订单
```
DELETE /api/orders/{orderId}
```

#### 2.6 清空所有订单（管理员）
```
DELETE /api/orders/all
```

---

### 3. 支付接口

#### 3.1 创建支付订单
```
POST /api/payment/create
```

**请求参数：**
```json
{
  "orderId": "订单ID",
  "amount": "1.00"
}
```

**响应数据：**
```json
{
  "code": 200,
  "data": {
    "timeStamp": "1234567890",
    "nonceStr": "随机字符串",
    "package": "prepay_id=wx201410272009395522657a690399285100",
    "signType": "RSA",
    "paySign": "签名"
  }
}
```

**实现说明：**
```javascript
// 后端示例代码
const wxpay = require('wechatpay-node-v3');

app.post('/api/payment/create', async (req, res) => {
  const { orderId, amount } = req.body;
  
  // 调用微信支付统一下单接口
  const result = await wxpay.transactions_jsapi({
    description: '打印订单',
    out_trade_no: orderId,
    amount: {
      total: parseInt(amount * 100) // 单位为分
    },
    payer: {
      openid: req.user.openid
    },
    notify_url: 'https://your-domain.com/api/payment/notify'
  });
  
  // 生成前端调起支付所需的参数
  const params = wxpay.getPayParams(result.prepay_id);
  
  res.json({
    code: 200,
    data: params
  });
});
```

#### 3.2 支付回调通知
```
POST /api/payment/notify
```

**处理逻辑：**
1. 验证签名
2. 更新订单支付状态
3. 发送支付成功通知

#### 3.3 确认支付成功
```
POST /api/payment/confirm
```

**请求参数：**
```json
{
  "orderId": "订单ID"
}
```

---

### 4. 文件上传接口

#### 4.1 上传文件
```
POST /api/upload
```

**请求方式：** `multipart/form-data`

**请求参数：**
| 参数 | 类型 | 说明 |
|------|------|------|
| file | File | 文件 |
| orderId | string | 订单ID |

**响应数据：**
```json
{
  "code": 200,
  "data": {
    "fileUrl": "https://your-domain.com/files/xxx.pdf",
    "fileName": "xxx.pdf",
    "fileSize": 1024
  }
}
```

---

### 5. 评价接口

#### 5.1 提交评价
```
POST /api/orders/{orderId}/review
```

**请求参数：**
```json
{
  "rating": 5,
  "tags": ["打印清晰", "速度快"],
  "content": "打印质量很好，速度快！",
  "isAnonymous": false
}
```

#### 5.2 获取评价列表
```
GET /api/reviews?page=1&limit=10
```

**响应数据：**
```json
{
  "code": 200,
  "data": {
    "list": [
      {
        "orderId": "订单ID",
        "rating": 5,
        "tags": ["打印清晰", "速度快"],
        "content": "打印质量很好！",
        "isAnonymous": false,
        "userName": "张三",
        "createTime": "2024-01-01 12:00:00"
      }
    ],
    "total": 100
  }
}
```

---

### 6. 消息通知接口

#### 6.1 发送订阅消息
```
POST /api/message/send
```

**请求参数：**
```json
{
  "orderId": "订单ID",
  "templateId": "模板ID",
  "data": {
    "thing1": { "value": "订单状态更新" },
    "time2": { "value": "2024-01-01 12:00:00" }
  }
}
```

#### 6.2 通知用户（触发订阅消息）
```
POST /api/message/notify
```

**请求参数：**
```json
{
  "orderId": "订单ID",
  "type": "status_change",
  "content": "您的订单状态已更新为：已完成"
}
```

---

### 7. 用户接口

#### 7.1 保存用户信息
```
POST /api/user/info
```

**请求参数：**
```json
{
  "className": "会计2301",
  "name": "张三",
  "studentId": "20230001",
  "phone": "13800138000"
}
```

#### 7.2 获取用户信息
```
GET /api/user/info
```

---

### 8. 数据导出接口

#### 8.1 导出Excel
```
GET /api/export/excel
```

**响应数据：**
```json
{
  "code": 200,
  "data": {
    "downloadUrl": "https://your-domain.com/exports/orders.xlsx"
  }
}
```

---

## 数据模型

### 订单模型 (Order)

```javascript
const orderSchema = {
  _id: ObjectId,           // 订单ID
  userId: ObjectId,        // 用户ID
  openid: String,          // 微信openid
  
  // 用户信息
  className: String,       // 班级
  name: String,            // 姓名
  studentId: String,       // 学号
  phone: String,           // 电话
  
  // 打印设置
  fileType: String,        // 文件类型: document/photo
  paperType: String,       // 纸张类型: 70g/80g
  printSide: String,       // 打印方式: single/double
  copies: Number,          // 份数
  pages: Number,           // 页数
  
  // 配送信息
  deadline: String,        // 期望完成时间
  deliveryType: String,    // 配送方式: self/delivery
  address: String,         // 配送地址
  remark: String,          // 备注
  
  // 价格和支付
  totalPrice: String,      // 总价
  status: String,          // 订单状态: pending/processing/completed/cancelled
  paymentStatus: String,   // 支付状态: unpaid/paid/refunded
  
  // 文件信息
  fileUrl: String,         // 文件URL
  fileName: String,        // 文件名
  fileSize: Number,        // 文件大小
  
  // 评价
  hasReview: Boolean,      // 是否有评价
  review: {                // 评价内容
    rating: Number,
    tags: [String],
    content: String,
    isAnonymous: Boolean,
    createTime: Date
  },
  
  // 时间戳
  createTime: Date,
  updateTime: Date
}
```

### 用户模型 (User)

```javascript
const userSchema = {
  _id: ObjectId,
  openid: String,          // 微信openid
  unionid: String,         // 微信unionid
  
  // 用户信息
  className: String,
  name: String,
  studentId: String,
  phone: String,
  
  // 统计
  totalOrders: Number,
  totalPages: Number,
  totalAmount: Number,
  
  createTime: Date,
  updateTime: Date
}
```

---

## WebSocket实时通知

### 连接地址
```
ws://your-domain.com/ws?token={user_token}
```

### 消息类型

#### 1. 订单状态更新
```json
{
  "type": "order_update",
  "orderId": "订单ID",
  "status": "completed",
  "message": "您的订单已完成"
}
```

#### 2. 新订单通知（管理员）
```json
{
  "type": "new_order",
  "orderId": "订单ID",
  "message": "收到新订单"
}
```

#### 3. 支付成功通知
```json
{
  "type": "payment_success",
  "orderId": "订单ID",
  "amount": "1.00"
}
```

### 后端实现示例

```javascript
const WebSocket = require('ws');

const wss = new WebSocket.Server({ port: 8080 });

// 存储连接
const clients = new Map();

wss.on('connection', (ws, req) => {
  // 验证token
  const token = new URL(req.url, 'http://localhost').searchParams.get('token');
  const user = verifyToken(token);
  
  if (!user) {
    ws.close();
    return;
  }
  
  // 存储连接
  clients.set(user.userId, ws);
  
  ws.on('close', () => {
    clients.delete(user.userId);
  });
});

// 发送消息给指定用户
function sendToUser(userId, message) {
  const ws = clients.get(userId);
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(message));
  }
}

// 广播给所有管理员
function broadcastToAdmins(message) {
  clients.forEach((ws, userId) => {
    if (isAdmin(userId) && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  });
}
```

---

## 微信支付接入

### 1. 配置参数

```javascript
const wxpay = new WechatPay({
  appid: 'YOUR_APPID',
  mchid: 'YOUR_MCHID',
  privateKey: fs.readFileSync('apiclient_key.pem'),
  cert: fs.readFileSync('apiclient_cert.pem'),
  apiV3Key: 'YOUR_API_V3_KEY'
});
```

### 2. 支付流程

1. 用户提交订单
2. 调用 `/api/payment/create` 创建支付订单
3. 返回支付参数给小程序
4. 小程序调起微信支付
5. 用户完成支付
6. 微信发送支付回调
7. 后端更新订单状态
8. 发送支付成功通知

---

## 订阅消息模板

### 需要申请的模板

| 模板名称 | 用途 | 模板ID |
|----------|------|--------|
| 订单状态通知 | 通知用户订单状态变更 | 在公众平台申请 |
| 订单完成通知 | 通知用户订单已完成 | 在公众平台申请 |
| 支付成功通知 | 通知用户支付成功 | 在公众平台申请 |

### 申请步骤

1. 登录 [微信公众平台](https://mp.weixin.qq.com)
2. 进入「功能」-「订阅消息」
3. 点击「添加」搜索模板
4. 选择合适的模板，记录模板ID
5. 在 `app.js` 中替换模板ID

---

## 技术栈推荐

### 后端技术栈
- **Node.js** + **Express** / **Koa**
- **MongoDB** / **MySQL** 数据库
- **Redis** 缓存
- **Socket.io** / **ws** WebSocket

### 推荐依赖包
```json
{
  "express": "^4.18.0",
  "mongoose": "^7.0.0",
  "jsonwebtoken": "^9.0.0",
  "wechatpay-node-v3": "^2.0.0",
  "ws": "^8.0.0",
  "multer": "^1.4.0",
  "xlsx": "^0.18.0"
}
```

---

## 安全注意事项

1. **HTTPS**: 生产环境必须使用HTTPS
2. **签名验证**: 微信支付回调必须验证签名
3. **Token验证**: 所有API接口必须验证token
4. **数据加密**: 敏感数据（手机号）需要加密存储
5. **文件安全**: 上传文件需要限制类型和大小，防止恶意文件

---

## 部署建议

### 服务器配置
- **CPU**: 2核以上
- **内存**: 4GB以上
- **带宽**: 5Mbps以上
- **存储**: 50GB以上（根据文件存储需求）

### 推荐云服务
- **阿里云** / **腾讯云** 云服务器
- **MongoDB Atlas** 云数据库
- **阿里云OSS** / **腾讯云COS** 文件存储
- **腾讯云** 短信服务

---

## 联系支持

如有问题，请参考：
- [微信小程序开发文档](https://developers.weixin.qq.com/miniprogram/dev/framework/)
- [微信支付开发文档](https://pay.weixin.qq.com/wiki/doc/apiv3/index.shtml)
