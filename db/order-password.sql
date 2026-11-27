-- เพิ่มคอลัมน์เก็บรหัสผ่านเข้ารหัส (รันครั้งเดียวใน TiDB SQL Editor / phpMyAdmin)
ALTER TABLE orders ADD COLUMN roblox_password_enc VARCHAR(512) NULL;
