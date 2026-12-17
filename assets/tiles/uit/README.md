# UIT — tile và nội thất

Tòa A dùng `a-auditorium.png` và ghế hướng bắc trong `seating-north.png`. Tòa C dùng `c-tech-lab.png`. Hai tòa dùng chung nền `terrain.png` và ánh sáng của bản cũ.

Tám khu còn lại dùng bốn atlas 4 × 4 dưới đây. Mỗi atlas có 16 ô, đánh số từ 0 theo từng hàng từ trái sang phải.

| Tệp | Nội dung |
| --- | --- |
| `night-school.png` | Ghế hội trường, loa, bục giảng, bàn học, máy tính, máy chủ và ghế tự học |
| `night-campus.png` | Kệ sách, quầy ăn, bàn ăn, xe máy, dụng cụ sân bóng và thiết bị sân thượng |
| `night-fixtures.png` | Thang máy, vách kính, cửa, thiết bị tương tác, đèn, cửa sổ và cây |
| `night-materials.png` | Vật liệu sàn, tường, thảm và mặt sân |

ImageGen tích hợp tạo bốn atlas và ảnh cận cảnh `assets/vfx/tiu-contact.png` của The TIU. [night-prompts.json](night-prompts.json) lưu prompt, thứ tự tile và ảnh tham chiếu. Manifest cũng lưu thông tin cả 12 atlas cũ.

`tools/build_tile_atlases.cjs` đọc vùng có độ đục đủ lớn trên mỗi ô RGBA. Vật liệu RGB phủ kín từng ô nên công cụ cắt lùi 4 pixel để tránh lẫn màu ở mép. Tọa độ được lưu trong `manifest.json` và `manifest.js` để dùng được cả khi mở trực tiếp bằng `file://`.

`src/room_tiles.js` ghép tile trên lưới va chạm của `src/map.js`. Mỗi vùng nội thất trong `TD_DECOR_LAYOUTS` chỉ chọn hình và hướng cho ô 8. Các hình nhìn chính diện như kệ sách luôn đứng thẳng. Xe máy trong atlas quay về phía nam nên dãy trên xoay 180°. Ghế hội trường và ghế tự học đã nhìn về phía bắc. Cặp thang máy chiếm hai cụm 2 × 2, mỗi cụm khớp với một vùng vật cản.

F3 hiện lưới va chạm và F4 chuyển sang màu kiểm tra. Cửa, vật phẩm, NPC và các điểm tương tác vẫn do gameplay quản lý.

Sau khi thay atlas, chạy các lệnh sau để cập nhật metadata, kiểm tra va chạm, di chuyển qua cửa, ánh sáng, jumpscare và màn hình cảm ứng.

```powershell
node tools/build_tile_atlases.cjs
node tools/browser_smoke.cjs --layout-only
node tools/browser_smoke.cjs --direction-only
node tools/browser_smoke.cjs --world-only
node tools/browser_smoke.cjs --mobile-only
```
