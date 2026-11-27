-- ระบบร้านค้า (role store) + สมัครเป็นร้านค้า + สั่งซื้อ/แนบสลิป
-- รันใน phpMyAdmin: เลือกฐานข้อมูล robuxrate -> แท็บ SQL -> วางทั้งหมด -> Go
-- (ข้อมูลเดิมไม่หาย) ถ้าขึ้น "Duplicate column" แปลว่าเคยรันส่วนนั้นแล้ว ให้ลบบรรทัดนั้นออกแล้วรันใหม่

-- 1) เพิ่ม role 'store'
ALTER TABLE users MODIFY role ENUM('user','store','admin') NOT NULL DEFAULT 'user';

-- 2) ร้านค้าเป็นของใคร + ช่องทางรับเงิน
ALTER TABLE stores ADD COLUMN owner_id INT NULL AFTER id;
ALTER TABLE stores ADD COLUMN payment_info VARCHAR(255) NULL AFTER url;
ALTER TABLE stores ADD CONSTRAINT fk_store_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL;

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
