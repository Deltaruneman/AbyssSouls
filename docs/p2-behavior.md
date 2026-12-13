# P2 hành vi NPC và săn đuổi

Các quy tắc dưới đây áp dụng khi NPC tự hoạt động ngoài đội. Nhân vật vẫn dùng vật phẩm, HP và hệ thống chiến đấu thật.

## Cá tính NPC

| NPC | Ưu tiên và điều kiện |
| --- | --- |
| Wibu | Ưu tiên La Peace và đồ nhặt. Tránh phòng có The TIU. Rời phòng người chơi khi số lần bị đánh lén lớn hơn số lần được hợp tác. |
| Lính | Khi có Bim bim, tìm người dưới 45% HP trong phạm vi hai cửa. Ưu tiên người chơi có Tin tưởng ít nhất 1, Gắn bó hoặc ký ức hợp tác tốt hơn đánh lén. Đến gần mới tiêu một Bim bim để hồi 30% HP tối đa. |
| Trọng | Khi còn ít nhất 65% HP, tìm NPC có cấp cao nhất, sau đó xét ĐRL. |
| Toby | Tìm NPC dưới 50% HP, cấp không cao hơn mình trong phạm vi hai cửa. Ưu tiên đồ nhặt và sự cố ít cạnh tranh. Có thể lần theo người chơi dưới hoặc bằng 40% HP khi còn ít nhất 60% HP, Tin tưởng dưới 2, chưa Gắn bó và chưa có ký ức hợp tác tốt hơn đánh lén. |

Mọi NPC rút lui khi dưới 30% HP hoặc ở cùng phòng The TIU. Wibu và Lính chia tổng phần thưởng sự cố, không nhân đôi EXP hay ĐRL. Trọng và Toby có thể tranh quyền xử lý bằng giao chiến. Nhặt đồ xóa đúng vật phẩm trên bản đồ. Kế hoạch bị hủy nếu mục tiêu không còn phù hợp hoặc vật phẩm hỗ trợ đã hết.

Toby cảnh báo khi lần theo. Trận phục kích chỉ bắt đầu khi tiếp cận thật. Toby bỏ theo khi người chơi hồi trên 65% HP, đạt Tin tưởng 2, Gắn bó hoặc đã có ký ức hợp tác tốt hơn đánh lén. Phục kích do kiệt sức vẫn dùng luật có sẵn của game.

## The TIU theo đêm

| Đêm | Cơ chế | Cắt đuôi |
| --- | --- | --- |
| 1 | Tuần tra 28–40 phút game, 35% chọn hướng về người chơi. Bỏ qua tiếng chạy. | Hai lần đổi phòng |
| 2 | Tuần tra 16–26 phút, điều tra tiếng chạy và giao tranh gần đó. | Hai lần đổi phòng |
| 3 | Tuần tra 11–19 phút, thêm tiếng cửa và dự đoán lối ra để chặn đường. | Ba lần đổi phòng |

Chạy đủ hai ô có thể tạo dấu âm thanh trong phạm vi hai cửa. Giao tranh có phạm vi ba cửa. Các dấu cách nhau ít nhất 12 phút game và hết hạn sau 35 phút. Đi bộ không tạo tiếng chạy. Căn tin trong giờ an toàn không tạo dấu âm thanh hoặc điểm mai phục.

Đêm 3 báo vị trí mai phục trước 12 phút game. Kế hoạch tồn tại tối đa 60 phút, hai kế hoạch cách nhau ít nhất 90 phút. The TIU đi theo đường nối phòng tới cửa được cảnh báo. Khi bước vào phòng mai phục, người chơi có hai phút game để phản ứng trước khi bị phát hiện. Đồng hồ game tiếp tục quyết định tốc độ hành vi. Chapter 2 giữ luật tuần tra.

## Lưu và hiệu năng

Kế hoạch NPC nằm trong `state.npcWorld.tasks`, ký ức trong `fighter.npcMemory`, dấu truy đuổi trong `state.tiuHunt`. Bản lưu cũ thiếu các trường mới vẫn tải được. Bản lưu mới kiểm tra loại mục tiêu, tên phòng, số liệu hữu hạn và giới hạn mảng.

NPC xét kế hoạch mỗi tám phút game. Vị trí sự cố được tính một lần cho mỗi phòng. Di chuyển và điều kiện chạm vẫn cập nhật theo vòng mô phỏng hiện có.

## Kiểm tra

`node --test tools/*.test.cjs` bao gồm hành vi, bảo toàn tài nguyên, hợp tác, ký ức, tương thích bản lưu, dấu âm thanh, cảnh báo mai phục, thời gian phản ứng và cắt đuôi.

`node tools/browser_smoke.cjs --p2-only` kiểm tra hành vi trong trình duyệt, hướng dẫn theo đêm, lưu/tải dấu âm thanh và chạy qua ba cửa thật để thoát truy đuổi.

Các kiểm tra tự động chưa thay thế việc chơi thử toàn bộ chiến dịch để đánh giá nhịp độ và độ khó.
