const express = require('express');
const jwt = require('jsonwebtoken');
const app = express();

// Chạy trên CỔNG MỚI (3001) để đúng nguyên tắc SOA chạy độc lập
const port = 3001; 

// Giúp máy chủ hiểu dữ liệu gửi lên từ người dùng
app.use(express.json());

// Chữ ký bí mật (Dùng chung chữ ký với Bài 2 để xác thực chìa khóa Token)
const CHUKY_BIMAT = "bimat_cua_thay_giao";

// 1. CƠ SỞ DỮ LIỆU RIÊNG CHO SẢN PHẨM (Đúng theo bảng phụ lục)

let bangSanPham = [
  {
    id: 1,
    name: "Laptop MSI Gaming",
    description: "Laptop choi game sieu muot",
    price: 15000000,
    quantity: 10,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 2,
    name: "Chuot Logitech G304",
    description: "Chuot khong day DPI 800",
    price: 700000,
    quantity: 25,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }
];


// 2. Kiểm tra chìa khóa Token từ Bài 2 cấp

const anhBaoVe = (req, res, next) => {
  const theTu = req.headers['authorization'];
  if (!theTu) {
    return res.status(403).json({ thongBao: "Bi chan! Ban phai truyen Token vao." });
  }

  try {
    const maToken = theTu.split(" ")[1];
    const kiemTra = jwt.verify(maToken, CHUKY_BIMAT);
    req.user = kiemTra;
    next(); // Thẻ xịn -> Cho phep vao thao tac san pham
  } catch (err) {
    return res.status(401).json({ thongBao: "Token gia hoac da het han!" });
  }
};
// 3. THIẾT KẾ CÁC ĐƯỜNG DẪN RESTFUL API (CRUD)

// 1. GET /products: Lay toan bo danh sach san pham
app.get('/products', anhBaoVe, (req, res) => {
  res.json({ thongBao: "Lay danh sach thanh cong!", data: bangSanPham });
});

// 2. GET /products/:id: Xem chi tiet 1 san pham theo ma ID
app.get('/products/:id', anhBaoVe, (req, res) => {
  const sanPham = bangSanPham.find(p => p.id === parseInt(req.params.id));
  if (!sanPham) {
    return res.status(404).json({ thongBao: "Khong tim thay san pham nay!" });
  }
  res.json({ thongBao: "Tim thay san pham!", data: sanPham });
});

// 3. POST /products: Them 1 san pham moi vao kho
app.post('/products', anhBaoVe, (req, res) => {
  const { name, description, price, quantity } = req.body;
  const sanPhamMoi = {
    id: bangSanPham.length + 1,
    name: name,
    description: description,
    price: price,
    quantity: quantity,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  bangSanPham.push(sanPhamMoi);
  res.status(201).json({ thongBao: "Them san pham thanh cong!", data: sanPhamMoi });
});

// 4. PUT /products/:id: Cap nhat / sua thong tin san pham
app.put('/products/:id', anhBaoVe, (req, res) => {
  const sanPham = bangSanPham.find(p => p.id === parseInt(req.params.id));
  if (!sanPham) {
    return res.status(404).json({ thongBao: "Khong tim thay san pham de sua!" });
  }
  
  const { name, description, price, quantity } = req.body;
  if (name) sanPham.name = name;
  if (description) sanPham.description = description;
  if (price) sanPham.price = price;
  if (quantity) sanPham.quantity = quantity;
  sanPham.updated_at = new Date().toISOString();

  res.json({ thongBao: "Cap nhat san pham thanh cong!", data: sanPham });
});

// 5. DELETE /products/:id: Xoa san pham khoi kho
app.delete('/products/:id', anhBaoVe, (req, res) => {
  const viTri = bangSanPham.findIndex(p => p.id === parseInt(req.params.id));
  if (viTri === -1) {
    return res.status(404).json({ thongBao: "Khong tim thay san pham de xoa!" });
  }
  bangSanPham.splice(viTri, 1);
  res.json({ thongBao: "Xoa san pham thanh cong!" });
});

// Khoi dong may chu san pham o cong 3001
app.listen(port, () => {
  console.log(`Dich vu San pham dang chay tai: http://localhost:${port}`);
});