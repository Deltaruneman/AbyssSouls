Bản cân bằng combat ngày 13/12/2026

Các phép đo dùng cùng cấp, HP đầy, không trang bị, vật phẩm hoặc La Peace. Mỗi Class đấu với bốn Class còn lại ở Lv1, Lv3, Lv5 và Lv8. AI cấp 1, giới hạn 24 lượt. Chế độ NPC dùng AI chiến thuật ở cả hai bên. Chế độ AUTO dùng bộ chọn lệnh của người chơi, gồm Ultimate ở 70% hiệu lực và quyết định phòng thủ theo ý định địch.

Mỗi lần đo có 32.000 trận, 200 trận mỗi cặp có hướng. So sánh trước và sau dùng seed 0. Một lượt kiểm tra độc lập dùng seed 918273 có thêm 32.000 trận. Số liệu trước thay đổi đã bao gồm các sửa lỗi P0.

**Thay đổi được áp dụng**

- Pháp Sư tăng HP gốc từ 80 lên 100, DEF từ 20 lên 25.
- Triệu Hồi Sư tăng HP gốc từ 110 lên 120, ATK từ 30 lên 40 và SPD từ 20 lên 30.
- Ma Kiếm tăng HP từ 40% lên 60% HP tối đa của chủ, sức đánh từ 50% lên 70% ATK của chủ. Hộ Vệ tăng HP từ 70% lên 85%. Ma Kiếm Sĩ tăng sức đánh từ 100% lên 120% ATK của chủ.
- Độc dược giảm hệ số sát thương mỗi tầng từ 0,5 xuống 0,4. Đại dịch hạch đặt hai tầng, hệ số 0,4 thay cho ba tầng với hệ số 0,7. Giới hạn ba tầng thường và sáu tầng sau Ultimate được giữ.
- Bản lưu cũ nhận HP mới theo tỷ lệ HP đang có. Trận NPC đang diễn ra cập nhật chỉ số gốc, giữ TL, Nộ và hồi chiêu. Các vật triệu hồi đã có trong bản lưu giữ HP được lưu cho trận đó, sức đánh tiếp tục theo ATK của chủ.

**Tỷ lệ thắng trung bình tại Lv8**

| Class | NPC trước | NPC sau | AUTO trước | AUTO sau | AUTO seed độc lập |
|---|---:|---:|---:|---:|---:|
| Đấu Sĩ | 71.5% | 44.0% | 49.0% | 26.4% | 26.0% |
| Sát Thủ | 53.1% | 32.5% | 56.0% | 36.5% | 37.9% |
| Pháp Sư | 28.0% | 65.1% | 28.3% | 37.5% | 36.1% |
| Dược Sư | 95.4% | 66.5% | 95.1% | 70.5% | 71.3% |
| Triệu Hồi Sư | 1.1% | 40.0% | 12.5% | 57.0% | 55.4% |

Số trận thua ngay lượt đầu giảm từ 810 xuống 456 trên 32.000 trận, tương ứng 43.7% ít hơn.

**Khoảng tỷ lệ thắng trung bình sau thay đổi**

| Chế độ | Cấp | Thấp nhất | Cao nhất |
|---|---:|---:|---:|
| NPC | 1 | 31.9% | 63.6% |
| NPC | 3 | 35.4% | 64.8% |
| NPC | 5 | 34.3% | 58.3% |
| NPC | 8 | 32.5% | 66.5% |
| AUTO | 1 | 28.8% | 72.8% |
| AUTO | 3 | 25.8% | 74.5% |
| AUTO | 5 | 30.5% | 62.8% |
| AUTO | 8 | 26.4% | 70.5% |

Số liệu phản ánh chiến thuật của AI trong điều kiện trên. Các cặp khắc chế vẫn có chênh lệch lớn, và Dược Sư vẫn mạnh ở Lv8. Chưa đo trải nghiệm điều khiển thủ công toàn bộ chiến dịch, đội có đồng minh hoặc trang bị cuối game.

Chạy lại phép đo với các lệnh sau.

```powershell
node tools/combat_balance.cjs --trials 200 --json
node tools/combat_balance.cjs --trials 200 --seed 918273 --json
node --test tools/*.test.cjs
```
