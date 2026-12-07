# Fireball Academy - Hệ thống Quản lý Trung tâm Bóng đá Cộng đồng

## Công nghệ sử dụng
- **Backend:** Java 17+, Spring Boot 3, Spring Security (JWT - 4 Roles), MongoDB
- **Frontend:** React 18+, Vite, Tailwind CSS (Tông Cam Fireball), Axios

## 4 Vai trò hệ thống (Roles)
1. `ROLE_ADMIN`: Quản trị viên (Toàn quyền)
2. `ROLE_FIELD_MANAGER`: Quản lý sân / Cơ sở
3. `ROLE_COACH`: Huấn luyện viên
4. `ROLE_PARENT`: Phụ huynh

## Hướng dẫn chạy nhanh
### 1. Backend
```bash
cd fireball-backend
mvn spring-boot:run
```
(Đảm bảo MongoDB đang chạy ở `mongodb://localhost:27017/fireball_academy` hoặc cập nhật URI trong `application.properties`)

### 2. Frontend
```bash
cd fireball-frontend
npm install
npm run dev
```
