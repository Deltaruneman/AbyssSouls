# UIT — tile và nội thất

11 atlas PNG RGBA theo lưới 4 × 4: tòa A–E, thư viện, căn tin, chỗ gửi xe, sân bóng, sân thượng E và sàn/tường chung. Thêm atlas ghế mặt sau hướng bắc theo lưới 2 × 1. Tổng cộng 12 atlas, 178 sprite.

Được tạo bằng công cụ imagegen tích hợp. `prompts.json` lưu toàn bộ prompt và thứ tự sprite. Ảnh UIT trong dự án là tham chiếu phong cách và vật liệu; bố trí là bản diễn giải cho gameplay.

`manifest.json` chứa kích thước ảnh thực tế và hình chữ nhật cắt từng sprite, chỉ số từ 0. Không giả định ảnh xuất ra đúng kích thước yêu cầu. `manifest.js` cung cấp cùng dữ liệu cho trình duyệt, kể cả khi mở trực tiếp `index.html` bằng `file://`.

`src/room_tiles.js` dựng sàn, tường, nội thất và ánh sáng từ atlas. Lưới trong `src/map.js` tiếp tục quyết định va chạm; sprite được đặt trong footprint của ô vật cản. Cửa, NPC, vật phẩm và các điểm tương tác vẫn do gameplay quản lý. Hai thang máy tòa E là nội thất; không tự thêm chức năng di chuyển mới.

Hướng nội thất được khai báo theo vùng trong `TD_DECOR_LAYOUTS` ở `src/map.js`. Mỗi vùng có `sprites`, `facing`, tùy chọn `atlas` và `sourceFacing` theo north/east/south/west. Ghế hội trường và ghế Tòa D dùng atlas SEATING nhìn từ phía sau, mặt ngồi hướng bắc về sân khấu hoặc bàn. Đây là hình vẽ mặt sau riêng, không phải sprite mặt trước xoay 180°. Bàn Tòa D giữ nguyên chiều đứng. Bàn máy và vách theo dãy dọc, kệ theo lối đi, hai dãy xe quay đối nhau. Sprite gốc mặc định nhìn về south, xe nhìn về north. Renderer tính lại kích thước sau khi xoay để toàn bộ hình vẫn nằm trong ô vật cản. Cửa quay vào phòng và mũi tên chỉ ra ngoài.

Hoạt ảnh chân của người chơi và NPC dùng hướng dịch chuyển thực tế. Khi trượt dọc vật cản, chân theo trục còn di chuyển. Ảnh chân dung giữ thẳng, tùy chọn giảm chuyển động vẫn có hiệu lực. Bản lưu cũ không có hướng NPC vẫn tải được.

F3 chồng lưới va chạm lên đồ họa; F4 chuyển về màu kiểm tra. Nếu atlas không tải được, renderer dùng phần hiển thị dự phòng.

Sau khi thay atlas hoặc prompt, dựng lại metadata và kiểm tra:

```powershell
node tools/build_tile_atlases.cjs
node tools/browser_smoke.cjs
node tools/browser_smoke.cjs --mobile-only
node tools/browser_smoke.cjs --direction-only
```

Kiểm tra trình duyệt tải đủ atlas, chụp 10 phòng và giữ phím di chuyển vào đồ vật để xác nhận va chạm. Các sprite xuất thêm có thể được chọn bằng chỉ số trong manifest khi mở rộng nội thất.

Sơ đồ nhỏ và phóng to dùng chung tọa độ campus đã xoay 90° theo chiều kim đồng hồ trong `window.TD_CAMPUS_POS`. Cổng nằm ở cạnh phòng hướng về khu đích trên sơ đồ, giữ các liên kết hai chiều. Hai thang máy Tòa E được khai báo trong `fixtures`, đặt dưới giữa phòng và khớp với lưới vật cản. Bản lưu cũ đứng trong đồ vật mới hoặc cửa cũ sẽ được đưa về điểm xuất hiện an toàn khi tải.

`node tools/browser_smoke.cjs --layout-only` kiểm tra đủ 10 phòng, chu trình qua cổng thật của 9 khu, sơ đồ lớn/nhỏ và bố cục mobile.
