# บัญชี Google ของหมึก

เปิดจาก สมุดของฉัน หรือ ตั้งค่า บัญชีใช้ยืนยันตัวตนเท่านั้น สมุดใน IndexedDB ใช้ร่วมกันในโปรไฟล์เบราว์เซอร์เดียวกัน ออกจากระบบแล้วข้อมูลในเครื่องยังอยู่

1. ใน Google Auth Platform สร้าง OAuth client แบบ Web application เพิ่ม Authorized JavaScript origins ให้ตรงกับ origin จริงของเว็บ HTTPS โดยไม่มี path ระบุชื่อแอปและอีเมลติดต่อ ใช้ข้อมูลพื้นฐานของบัญชีเท่านั้น กำหนดผู้ทดสอบตามสถานะของแอป
2. ตั้งตัวแปร GOOGLE_CLIENT_ID ของ Worker muek เป็น Web client ID (ลงท้าย .apps.googleusercontent.com) ไม่ต้องใช้ client secret จากนั้น deploy ที่ราก repo ด้วย npm ci, npm run build และ npx wrangler deploy เก็บตัวแปรนี้ไว้เมื่อ deploy ครั้งถัดไป
3. ตรวจ GET /api/auth/session ต้องได้ user เป็น null ก่อนเข้าใช้ ทดสอบเข้าด้วย Google เปิดเมนูใหม่ ตรวจอีเมล ออกจากระบบแล้วรีเฟรช ทดสอบปฏิเสธด้วย npm test
4. Worker ตรวจ ID token ด้วย Google JWKS และ nonce เก็บในคุกกี้ HttpOnly ไม่เกินหนึ่งชั่วโมง ล็อกเอาต์ล้างคุกกี้ของเว็บ เมื่อหมดอายุให้เข้าสู่ระบบใหม่
5. เว็บที่ให้บริการเฉพาะ dist ไม่มี API บัญชี ให้ทดสอบผ่าน Wrangler และใช้ origin ที่ลงทะเบียนไว้
