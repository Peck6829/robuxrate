-- RobuxRate TH : รันไฟล์นี้ใน TiDB Cloud (SQL Editor) หรือ mysql client

-- ถ้าใช้ XAMPP: สร้างฐานข้อมูลก่อน (ถ้าใช้ TiDB Cloud ให้ลบ 2 บรรทัดนี้ออก)
CREATE DATABASE IF NOT EXISTS robuxrate CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE robuxrate;

CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('user','admin','store') NOT NULL DEFAULT 'user',
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stores (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  owner_id     INT NULL,                 -- เจ้าของร้าน (user role=store) / ว่าง = ร้านกลางของแอดมิน
  name         VARCHAR(100) NOT NULL,
  topup_type   ENUM('id_pass','username_group','gift_card') NOT NULL,
  rate         DECIMAL(8,4) NOT NULL,    -- เรท: Robux ต่อ 1 บาท (เช่น 4.5000)
  url          VARCHAR(500) NULL,
  payment_info VARCHAR(255) NULL,        -- ช่องทางรับเงิน แสดงให้ลูกค้าตอนสั่งซื้อ
  is_active    TINYINT(1) NOT NULL DEFAULT 1,
  updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_store_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  store_id   INT NOT NULL,
  user_id    INT NOT NULL,
  rating     TINYINT NOT NULL,            -- 1-5
  comment    VARCHAR(500) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_store_user (store_id, user_id),   -- 1 คนรีวิว 1 ร้านได้ 1 ครั้ง
  CONSTRAINT fk_rev_store FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE,
  CONSTRAINT fk_rev_user  FOREIGN KEY (user_id)  REFERENCES users(id)  ON DELETE CASCADE
);

-- 3) ใบสมัครเป็นร้านค้า (แอดมินอนุมัติ)
CREATE TABLE IF NOT EXISTS store_applications (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  shop_name   VARCHAR(100) NOT NULL,
  contact     VARCHAR(100) NOT NULL,
  description VARCHAR(500) NULL,
  status      ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  admin_note  VARCHAR(255) NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TIMESTAMP NULL,
  KEY idx_app_status (status, created_at),
  CONSTRAINT fk_app_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 4) คำสั่งซื้อ
CREATE TABLE IF NOT EXISTS orders (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  store_id        INT NOT NULL,
  buyer_id        INT NOT NULL,
  roblox_username VARCHAR(50) NOT NULL,
  contact         VARCHAR(100) NULL,
  note            VARCHAR(255) NULL,
  roblox_password_enc VARCHAR(512) NULL,   -- รหัสผ่านเข้ารหัส (เฉพาะร้านแบบ ID-Pass) ลบทิ้งเมื่อออเดอร์จบ
  thb_amount      DECIMAL(10,2) NOT NULL,
  rate_snapshot   DECIMAL(8,4) NOT NULL,   -- เรท ณ ตอนสั่ง (ร้านแก้เรททีหลังไม่กระทบออเดอร์เดิม)
  robux_amount    INT NOT NULL,
  status          ENUM('pending_verification','paid_verified','completed','rejected','cancelled')
                  NOT NULL DEFAULT 'pending_verification',
  reject_reason   VARCHAR(255) NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  completed_at    TIMESTAMP NULL,
  KEY idx_orders_store (store_id, status),
  KEY idx_orders_buyer (buyer_id, created_at),
  CONSTRAINT fk_ord_store FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ord_buyer FOREIGN KEY (buyer_id) REFERENCES users(id)  ON DELETE CASCADE
);

-- 5) รูปสลิป (แยกตารางเพื่อไม่ให้ดึงรูปทุกครั้งที่ list ออเดอร์)
CREATE TABLE IF NOT EXISTS order_slips (
  order_id  INT PRIMARY KEY,
  mime      VARCHAR(20) NOT NULL,
  slip_hash CHAR(64) NOT NULL,             -- sha256 ใช้กันสลิปซ้ำ
  data      MEDIUMBLOB NOT NULL,
  KEY idx_slip_hash (slip_hash),
  CONSTRAINT fk_slip_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- ข้อมูลตัวอย่าง (ชื่อร้านและราคาสมมติ สำหรับทดสอบเท่านั้น ให้แก้ผ่านหน้า Admin เป็นข้อมูลจริง)
INSERT INTO stores (name, topup_type, rate, url) VALUES
 ('Demo Store A', 'id_pass',        4.00, 'https://example.com/a'),
 ('Demo Store B', 'username_group', 4.50, 'https://example.com/b'),
 ('Demo Store C', 'gift_card',      3.80, 'https://example.com/c');

-- ทำให้บัญชีหนึ่งเป็น Admin: สมัครสมาชิกผ่านหน้าเว็บก่อน แล้วรันคำสั่งนี้
-- UPDATE users SET role = 'admin' WHERE email = 'your@email.com';
