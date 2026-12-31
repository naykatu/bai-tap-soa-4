const express = require('express');
const jwt = require('jsonwebtoken'); // Công cụ tạo thẻ từ (Token)
const app = express();
const port = 3000;

// Lệnh này giúp máy tính hiểu được dữ liệu do người dùng gửi lên
app.use(express.json()); 

// 1. TẠO BẢNG NGƯỜI DÙNG GIẢ LẬP
const bangNguoiDung = [
  {
    IdUser: 1,
    UserName: "admin",
    Password: "MTIz", // Mật khẩu "123" mã hóa Base64 thành "MTIz"
    Token: ""
  }
];

// Chữ ký bí mật để đóng dấu Token
const CHUKY_BIMAT = "bimat_cua_thay_giao";

// ========================================================
// 2. DỊCH VỤ ĐĂNG NHẬP (API /login)
// ========================================================
app.post('/login', (req, res) => {
  const taiKhoan = req.body.userName;
  const matKhau = req.body.password;

  const user = bangNguoiDung.find(u => u.UserName === taiKhoan && u.Password === matKhau);

  if (user) {
    const token = jwt.sign({ username: user.UserName }, CHUKY_BIMAT, { expiresIn: '1h' });
    res.json({ thongBao: "Dang nhap thanh cong!", token: token });
  } else {
    res.status(401).json({ thongBao: "Sai tai khoan hoac mat khau!" });
  }
});

// ========================================================
// 3. TẠO MIDDLEWARE (ANH BẢO VỆ)
// ========================================================
const anhBaoVe = (req, res, next) => {
  const theTu = req.headers['authorization'];
  
  if (!theTu) {
    return res.status(403).json({ thongBao: "Dung lai! Ban chua co Token." });
  }

  try {
    const maToken = theTu.split(" ")[1]; 
    const kiemTra = jwt.verify(maToken, CHUKY_BIMAT); 
    
    req.user = kiemTra; 
    next(); 
  } catch (err) {
    return res.status(401).json({ thongBao: "Token nay la do gia hoac da het han!" });
  }
};

// ========================================================
// 4. BẢO VỆ API "HELLO WORLD" BẰNG MIDDLEWARE
// ========================================================
app.get('/', anhBaoVe, (req, res) => {
  res.send(`Hello World! Xin chao ${req.user.username}, Ban da qua duoc cua bao ve!`);
});

// Bật máy chủ
app.listen(port, () => {
  console.log(`May chu dang chay tai dia chi: http://localhost:${port}`);
});