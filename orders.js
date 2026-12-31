const express = require('express');
const jwt = require('jsonwebtoken');
const axios = require('axios');

const app = express();
const port = 3002;

// Khớp với CHUKY_BIMAT bên index.js
const SECRET_KEY = 'bimat_cua_thay_giao';
// Địa chỉ service sản phẩm (Bài TH 3)
const PRODUCT_SERVICE_URL = 'http://localhost:3001';

app.use(express.json());

// ==========================================
// 1. DỮ LIỆU MÔ PHỎNG (THEO CẤU TRÚC ĐỀ BÀI)
// ==========================================
let orders = [];
let orderItems = [];
let nextOrderId = 1;
let nextOrderItemId = 1;

// ==========================================
// 2. MIDDLEWARE XÁC THỰC JWT (TỪ BÀI TH 2)
// ==========================================
const anhBaoVe = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ thongBao: 'Chua cung cap Token!' });
  }

  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) {
      return res.status(401).json({ thongBao: 'Token nay la do gia hoac da het han!' });
    }
    req.user = user;
    next();
  });
};

app.use(anhBaoVe);

// ==========================================
// 3. API QUẢN LÝ ĐƠN HÀNG (ORDERS)
// ==========================================

// GET /orders: Lấy danh sách tất cả đơn hàng
app.get('/orders', (req, res) => {
  res.json(orders);
});

// GET /orders/:id: Lấy thông tin chi tiết 1 đơn hàng
app.get('/orders/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const order = orders.find(o => o.id === id);
  if (!order) {
    return res.status(404).json({ thongBao: 'Khong tim thay don hang!' });
  }
  const items = orderItems.filter(item => item.order_id === id);
  res.json({ ...order, items });
});

// POST /orders: Tạo đơn hàng mới (có gọi sang port 3001 kiểm tra tồn kho)
app.post('/orders', async (req, res) => {
  try {
    const { customer_name, customer_email, items } = req.body;

    if (!customer_name || !customer_email || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ thongBao: 'Thieu thong tin khach hang hoac danh sach san pham!' });
    }

    const token = req.headers['authorization'];
    let totalAmount = 0;
    const preparedItems = [];

    for (const item of items) {
      const response = await axios.get(`${PRODUCT_SERVICE_URL}/products/${item.product_id}`, {
        headers: { Authorization: token }
      });
      const product = response.data;

      const rawStock = product.quantity ?? product.stock ?? product.soLuong;
      const stock = rawStock === undefined ? 100 : Number(rawStock);

      if (stock < item.quantity) {
        return res.status(400).json({
          thongBao: `San pham "${product.name ?? product.ten}" khong du ton kho (con ${stock}, can ${item.quantity})!`
        });
      }

      const unitPrice = Number(product.price ?? product.gia ?? 0);
      const totalPrice = unitPrice * item.quantity;
      totalAmount += totalPrice;

      preparedItems.push({
        product_id: product.id,
        product_name: product.name ?? product.ten ?? `San pham #${product.id}`,
        quantity: item.quantity,
        unit_price: unitPrice,
        total_price: totalPrice
      });
    }

    const now = new Date().toISOString();
    const newOrder = {
      id: nextOrderId++,
      customer_name,
      customer_email,
      total_amount: totalAmount,
      status: 'pending',
      created_at: now,
      updated_at: now
    };
    orders.push(newOrder);

    const savedItems = preparedItems.map(p => {
      const newItem = {
        id: nextOrderItemId++,
        order_id: newOrder.id,
        ...p
      };
      orderItems.push(newItem);
      return newItem;
    });

    res.status(201).json({ order: newOrder, items: savedItems });
  } catch (error) {
    res.status(500).json({
      thongBao: 'Loi khi tao don hang hoac khong ket noi duoc Product Service (port 3001)!',
      chiTiet: error.response ? error.response.data : error.message
    });
  }
});

// PUT /orders/:id: Cập nhật trạng thái đơn hàng
app.put('/orders/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const { status } = req.body;
  const validStatuses = ['pending', 'completed', 'cancelled'];

  const order = orders.find(o => o.id === id);
  if (!order) {
    return res.status(404).json({ thongBao: 'Khong tim thay don hang!' });
  }
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ thongBao: 'Trang thai chi duoc la: pending, completed, cancelled' });
  }

  order.status = status;
  order.updated_at = new Date().toISOString();
  res.json(order);
});

// DELETE /orders/:id: Xóa một đơn hàng
app.delete('/orders/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const index = orders.findIndex(o => o.id === id);
  if (index === -1) {
    return res.status(404).json({ thongBao: 'Khong tim thay don hang!' });
  }

  orders.splice(index, 1);
  orderItems = orderItems.filter(item => item.order_id !== id);
  res.json({ thongBao: 'Da xoa don hang thanh cong!' });
});

// ==========================================
// 4. API CHI TIẾT ĐƠN HÀNG (ORDER_ITEMS)
// ==========================================

// GET /order_items: Lấy danh sách tất cả mặt hàng
app.get('/order_items', (req, res) => {
  res.json(orderItems);
});

// GET /order_items/:id: Lấy thông tin chi tiết 1 mặt hàng
app.get('/order_items/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const item = orderItems.find(i => i.id === id);
  if (!item) {
    return res.status(404).json({ thongBao: 'Khong tim thay mat hang!' });
  }
  res.json(item);
});

// POST /order_items: Tạo mặt hàng mới
app.post('/order_items', (req, res) => {
  const { order_id, product_id, product_name, quantity, unit_price } = req.body;
  const order = orders.find(o => o.id === parseInt(order_id));
  if (!order) {
    return res.status(404).json({ thongBao: 'Khong tim thay don hang tuong ung!' });
  }

  const total_price = Number(quantity) * Number(unit_price);
  const newItem = {
    id: nextOrderItemId++,
    order_id: parseInt(order_id),
    product_id: parseInt(product_id),
    product_name,
    quantity: parseInt(quantity),
    unit_price: Number(unit_price),
    total_price
  };
  orderItems.push(newItem);

  order.total_amount += total_price;
  order.updated_at = new Date().toISOString();

  res.status(201).json(newItem);
});

// PUT /order_items/:id: Cập nhật mặt hàng
app.put('/order_items/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const item = orderItems.find(i => i.id === id);
  if (!item) {
    return res.status(404).json({ thongBao: 'Khong tim thay mat hang!' });
  }

  const { product_name, quantity, unit_price } = req.body;
  const oldTotal = item.total_price;

  if (product_name !== undefined) item.product_name = product_name;
  if (quantity !== undefined) item.quantity = parseInt(quantity);
  if (unit_price !== undefined) item.unit_price = Number(unit_price);
  item.total_price = item.quantity * item.unit_price;

  const order = orders.find(o => o.id === item.order_id);
  if (order) {
    order.total_amount = order.total_amount - oldTotal + item.total_price;
    order.updated_at = new Date().toISOString();
  }

  res.json(item);
});

// DELETE /order_items/:id: Xóa một mặt hàng
app.delete('/order_items/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const index = orderItems.findIndex(i => i.id === id);
  if (index === -1) {
    return res.status(404).json({ thongBao: 'Khong tim thay mat hang!' });
  }

  const removed = orderItems.splice(index, 1)[0];
  const order = orders.find(o => o.id === removed.order_id);
  if (order) {
    order.total_amount -= removed.total_price;
    order.updated_at = new Date().toISOString();
  }

  res.json({ thongBao: 'Da xoa mat hang thanh cong!' });
});

app.listen(port, () => {
  console.log(`Order Service dang chay tai dia chi: http://localhost:${port}`);
});
