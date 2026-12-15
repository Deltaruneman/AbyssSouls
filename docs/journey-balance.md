# So sánh hai cách đánh AUTO

Mặc định, AUTO ưu tiên Ultimate rồi dùng kỹ năng theo cấp mở khóa giảm dần và đánh thường khi hết kỹ năng khả dụng. Tùy chọn **AUTO chiến thuật** trong Cài đặt cho phép nhân vật chọn cách phòng thủ hoặc phản công theo tình huống.

Kết quả dưới đây dùng `node tools/combat_balance.cjs --trials 100 --seed 918273 --json`. Có 24.000 trận trên bốn cấp 1, 3, 5, 8 với ba chế độ. Bảng trích cấp 1, mỗi ô gồm 400 trận gặp bốn lớp còn lại, cùng cấp, đầy HP, không đồ, AI cấp 1, giới hạn 24 lượt.

| Lớp | AUTO ưu tiên kỹ năng | AUTO chiến thuật |
|---|---:|---:|
| Đấu Sĩ | 0,5% | 56% |
| Sát Thủ | 25% | 45,75% |
| Pháp Sư | 43,75% | 55% |
| Dược Sư | 21,25% | 50,25% |
| Triệu Hồi Sư | 8,25% | 67,75% |

Thứ tự cố định có bất lợi rõ nhất ở Đấu Sĩ cấp 1. Lớp này có kỹ năng tăng Thủ, chiêu cuối tiêu hao HP và cần dùng lệnh Phòng thủ để giải độc. AUTO ưu tiên kỹ năng không chủ động chọn lệnh Phòng thủ khi còn mục tiêu để đánh. Kết quả đo các lệnh của máy và không dự đoán tỷ lệ thắng khi chơi tay.

## Đợt kiểm tra trước khi bổ sung AUTO ưu tiên kỹ năng

Các số liệu dưới đây dùng phiên bản cũ chỉ có hai chế độ. Khi chạy lại trên bản mới, xem mục `tactical` để so với AUTO cũ.

Hai lần chạy dùng cùng điều kiện với đánh giá ban đầu. Mỗi lần có 32.000 trận, gồm hai chế độ NPC và AUTO, bốn cấp 1/3/5/8, 20 cặp có phân vai và 200 trận cho mỗi cặp ở từng cấp và chế độ. Hai bên cùng cấp, đầy HP, không đồ, trang bị hay La Peace. AI cấp 1, giới hạn 24 lượt. Mô phỏng không chọn nâng cấp trong Nhật ký.

```powershell
node tools/combat_balance.cjs --trials 200 --seed 0 --json
node tools/combat_balance.cjs --trials 200 --seed 918273 --json
```

## Các cặp AUTO cấp 1 đã theo dõi từ đầu

| Người chơi | Đối thủ | Thắng trước khi sửa | Thắng sau khi sửa |
|---|---|---:|---:|
| Đấu Sĩ | Dược Sư | 0/400 | 186/400 |
| Đấu Sĩ | Triệu Hồi Sư | 0/400 | 128/400 |
| Đấu Sĩ | Sát Thủ | 353/400 | 353/400 |
| Sát Thủ | Dược Sư | 400/400 | 400/400 |
| Triệu Hồi Sư | Dược Sư | 0/400 | 0/400 |

Đấu Sĩ có thể Phòng thủ khi thấy Dược Sư nhanh hơn chuẩn bị dùng Độc dược. AUTO tận dụng khả năng này, giảm việc hy sinh HP khi đối phương đang thủ và dùng Trọng kích để gây sức ép lên chủ nhân của vật triệu hồi. Nhiều cơ chế được chỉnh cùng lúc nên chưa thể tách riêng tác dụng từng thay đổi.

## Tỷ lệ thắng trung bình của AUTO sau khi sửa

Mỗi ô tổng hợp 1.600 trận với bốn đối thủ khác Class, làm tròn đến một chữ số thập phân.

| Cấp | Đấu Sĩ | Sát Thủ | Pháp Sư | Dược Sư | Triệu Hồi Sư |
|---|---:|---:|---:|---:|---:|
| 1 | 57,9% | 46,8% | 54,3% | 50,6% | 69,2% |
| 3 | 43,8% | 47,3% | 37,1% | 52,7% | 74,3% |
| 5 | 69,9% | 48,0% | 64,3% | 37,1% | 61,4% |
| 8 | 48,9% | 52,8% | 32,1% | 58,3% | 40,8% |

Dược Sư có tỷ lệ trung bình gần 50% ở cấp 1 nhưng vẫn gặp các cặp cực lệch. Vòng chơi thử tiếp theo nên kiểm tra khả năng phản ứng trước Sát Thủ và khả năng giải độc của Triệu Hồi Sư. Các số trên phản ánh lựa chọn của máy. Cần dữ liệu người chơi thật để đánh giá độ cuốn hút và tỷ lệ quay lại.
