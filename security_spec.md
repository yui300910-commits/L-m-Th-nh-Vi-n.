# Đặc Tả Bảo Mật Firestore — Lâm Thành · Viện Lưu Trữ

## 1. Quyền Quản Trị Tuyệt Đối
- Chỉ duy nhất tài khoản Google đã xác thực (`email_verified == true`) với địa chỉ **`yui300910@gmail.com`** có quyền `isAdmin()`.
- Mọi thao tác chỉnh sửa dữ liệu lưu trữ, quay chỉ số nghệ sĩ (`artist_stat_rolls`), đăng thông báo (`announcements`), đăng nhiệm vụ (`missions`), duyệt/từ chối đơn thuê thủy quân (`water_army_orders`), xem toàn bộ danh sách thuê thủy quân, quản lý thuế/lương (`tax_salary_ledger`), và điều chỉnh ví (`player_wallets`) đều bị khóa cứng ở cấp độ `firestore.rules`.

## 2. Cách Ly Danh Tính & Quyền Riêng Tư 100%
- Người chơi đăng ký bằng **tên đăng nhập + mật khẩu** (mã hóa `scrypt` với muối ngẫu nhiên tại `server.ts`, tuyệt đối không lưu mật khẩu gốc).
- Tách biệt hoàn toàn bảng thông tin đăng nhập (`player_credentials`, không cho phép `list`), bảng ví/thuế (`player_wallets`), bảng liên kết cá nhân (`player_oc_links/{playerId}`), và bảng hồ sơ công khai (`oc_profiles`).
- Trên `oc_profiles`, `social_posts`, `confessions`, và `missions/{id}/claims`, tuyệt đối không lưu `username`, `email`, hay `playerId`.

## 3. Các Trường Hợp Kiểm Thử Chặn Truy Cập ("Dirty Dozen")
1. Người chơi không phải `yui300910@gmail.com` cố tạo thông báo (`announcements`) -> PERMISSION_DENIED.
2. Tài khoản email giả mạo `yui300910@gmail.com` nhưng `email_verified: false` -> PERMISSION_DENIED.
3. Người chơi cố gọi `list` trên `water_army_orders` để xem ai đã thuê thủy quân -> PERMISSION_DENIED.
4. Người chơi cố cập nhật `status: 'approved'` trên đơn thuê thủy quân -> PERMISSION_DENIED.
5. Người chơi cố tạo `artist_stat_rolls` tự random chỉ số nghệ sĩ -> PERMISSION_DENIED.
6. Người chơi cố đăng hồ sơ nghệ sĩ (`type: 'artist'`) mà không có mã `statRollCode` hợp lệ tồn tại trong `artist_stat_rolls` -> PERMISSION_DENIED.
7. Người chơi cố tự cộng tiền vào `player_wallets` (`balance > 0` khi tạo hoặc tự gọi `update`) -> PERMISSION_DENIED.
8. Người chơi cố đọc hoặc ghi `tax_salary_ledger` -> PERMISSION_DENIED.
9. Người chơi cố `list` toàn bộ `player_credentials` để dò tài khoản -> PERMISSION_DENIED.
10. Người chơi cố sửa nội dung `oc_profiles` đã duyệt mà không qua Quản trị -> PERMISSION_DENIED.
11. Người chơi cố gửi bình luận nhận nhiệm vụ (`missions/{id}/claims`) bằng OC chưa được duyệt -> PERMISSION_DENIED.
12. Payload chèn trường rác/field ẩn (shadow field) hoặc chuỗi vượt giới hạn `maxLength` -> PERMISSION_DENIED.
