# THE TIU

THE TIU là game **chơi đơn**, sinh tồn pha nhập vai và chiến đấu theo lượt, lấy bối cảnh khuôn viên UIT. Năm sinh viên tranh suất tốt nghiệp loại Giỏi; người chơi phải kiếm Điểm Rèn Luyện (ĐRL), sống sót qua các đêm loại trừ và quyết định cách đối đầu với The TIU.

## Bắt đầu chơi

Game là ứng dụng web tĩnh, không cần cài gói hay chạy bước build để chơi.

1. Mở `index.html` trong trình duyệt hiện đại. Trên Windows, nhấp chuột phải vào tệp, chọn **Mở bằng → Cốc Cốc**. Dùng cùng trình duyệt và cách mở để tiếp tục bản lưu. Nếu đổi trình duyệt hoặc chuyển sang máy chủ, hãy xuất rồi nhập bản lưu.
2. Nếu trình duyệt hạn chế tải tài nguyên khi mở trực tiếp, chạy máy chủ web tĩnh tại thư mục dự án:

   ```powershell
   py -m http.server 8000
   ```

   Sau đó mở <http://localhost:8000>. Nếu lệnh `py` không có, thử `python -m http.server 8000`.
3. Chọn **HÀNH TRÌNH MỚI**, nhập tên (Enter để xác nhận), rồi chọn một trong năm lá bài Class. Bấm lá bài để đọc chỉ số, cách chiến đấu, kỹ năng và tương khắc. Chọn **Không chọn** để xem lá khác hoặc **Chọn Class này** để vào game. **Ngẫu nhiên** cho các lá bài xoay quanh nhau rồi mở thông tin Class được chọn, chờ bạn xác nhận. Chọn **TIẾP TỤC HÀNH TRÌNH** để tải bản lưu.
4. Mở **CÀI ĐẶT** để điều chỉnh âm lượng, rung/chớp màn hình, nhịp khám phá và tốc độ hiển thị lời thoại.

Tiến trình được lưu lâu dài trong trình duyệt trên thiết bị này, không cần tài khoản hoặc dịch vụ máy chủ. Dùng cùng trình duyệt và địa chỉ mở game để tìm lại bản lưu. Font trực tuyến có phông hệ thống thay thế khi mất mạng. NPC, đồng đội AI và các cuộc đối đầu trong cốt truyện vẫn thuộc chiến dịch chơi đơn.

## Điều khiển

| Thao tác | Điều khiển |
|---|---|
| Đi trong sơ đồ tòa nhà | `W A S D` hoặc phím mũi tên |
| Chạy nhanh hơn 65%, tốn ×2 thể lực trên cùng quãng đường | Giữ `Shift` khi di chuyển; nút **Chạy** trên cảm ứng |
| Tương tác với vật thể gần nhất | `E` |
| Mở/đóng bản đồ khuôn viên | `M` hoặc nút phóng to bản đồ |
| Mở túi đồ | `B` |
| Mở/đóng nhật ký hành trình, nhiệm vụ và lời thoại đã nghe | `Q` |
| Mở hướng dẫn | `H` hoặc menu **⋯ → Hướng dẫn** |
| Tạm dừng | `Esc` |
| Tiếp tục thoại | `J`, `Enter`, `Space` hoặc bấm khung thoại |
| Tua thoại đến lựa chọn | `Ctrl` |
| Chọn đáp án thoại nhanh | `1`–`4` hoặc bấm đáp án |
| Điều hướng các menu | Mũi tên hoặc `W A S D`, xác nhận bằng `Enter`/`Space` |
| QTE trong trận | Bấm hướng mũi tên hiện trên màn hình, dùng `W A S D` hoặc chạm các nút mũi tên |
| Tự động chiến đấu / tăng tốc lời thoại trong trận | Nút **AUTO** hoặc `R` / nút **NHANH** hoặc `F` |

Trên điện thoại và máy tính bảng, game hỗ trợ đầy đủ cảm ứng ở cả chiều dọc và ngang, không cần bàn phím ngoài:

- Giữ và kéo cần tròn bên trái để di chuyển, kể cả đi chéo; thả tay để dừng. Bật **Chạy** để tăng tốc, tốn gấp đôi thể lực trên cùng quãng đường; thả cần hoặc mở menu sẽ tắt chạy. Chạm **Tương tác** khi đến gần NPC, cửa, đồ nhặt, sự cố, quầy hoặc bàn chế tạo.
- Thanh điều khiển có **Bản đồ, Túi đồ, Nhật ký, Tạm dừng**; hai nút nhỏ mở sơ đồ và nhật ký ca trực. Nhân vật, hướng dẫn, quan hệ và âm thanh nằm trong menu **⋯**.
- Chạm khung thoại để hiện chữ/tiếp tục, dùng **Tua** để tua an toàn và chạm đáp án. Mọi minigame có nút cảm ứng; chuỗi đuổi Wibu và QTE có nút hướng riêng.
- Chiến đấu, chọn mục tiêu, dùng đồ, Ultimate, hội thoại trong trận và bỏ QTE đều dùng nút. Mô tả kỹ năng hiện trực tiếp; chạm biểu tượng trạng thái để đọc chi tiết.
- Menu **Tạm dừng** cho phép lưu thủ công; **Cài đặt** có xuất/nhập tệp lưu, âm lượng và tùy chọn hiệu ứng. Mở menu, đổi màn hình hoặc rời ứng dụng sẽ ngắt cần di chuyển để tránh kẹt hướng.

Các nút hành động trên giao diện máy tính cũng có thể bấm trực tiếp; điều khiển bàn phím vẫn hoạt động song song với cảm ứng.

Màn hình khám phá ưu tiên không gian phòng: HUD giữ giờ, ĐRL, HP, thể lực và dấu vết The TIU kèm số phút từ lần nhìn thấy. HP dưới hoặc bằng 25% được đánh dấu nguy cấp. Bấm **Nhiệm vụ** để ghim hoặc thu gọn tiến độ nhiệm vụ, thứ hạng, thời tiết, vị trí mini-boss, mảnh La Peace và các nhóm sinh viên. Có thể trả lời tin nhắn, luyện kỹ năng và báo cáo với đồng đội từ bảng này. Trong lúc bị truy đuổi, bảng tạm ẩn để bạn nhìn rõ đường chạy. Sơ đồ nhỏ và bản phóng to dùng chung các nút tòa nhà, đường nối và hướng xoay 90° theo chiều kim đồng hồ. Cổng của từng phòng nằm về phía khu đích trên sơ đồ; có thể đóng để mở rộng phòng. **Ca trực** mặc định đóng, chỉ mở một bảng phụ mỗi lần; thông báo quan trọng tự ẩn sau 4,5 giây. Nhãn tương tác nằm ở đáy phòng để không che NPC.

**Dấu vàng** chỉ dẫn đường cho nhiệm vụ riêng đã nhận có điểm đến cụ thể. Khi The TIU truy đuổi, đường dẫn tạm ẩn.

**Mũi tên đỏ** chỉ tới sự cố gần nhất theo số lần đổi phòng. Nếu nhiều sự cố ở cùng khoảng cách, game ưu tiên sự cố hết hạn sớm hơn. Vị trí hiện cạnh nút **Nhiệm vụ**. Mũi tên đỏ và đường dẫn vàng hoạt động độc lập.

## Vòng chơi

### Chapter 1 — Ba đêm loại trừ

- Mở đầu lúc 23:00 giới thiệu Năm Đại Trụ và nguồn gốc sức mạnh của họ. Nhấn **Ctrl** để tua đến lựa chọn tiếp theo. Bạn có thể đọc lại lời thoại trong **Nhật ký (Q)**.
- Mỗi đêm Chapter 1 có 6 điểm đồ nhặt, tăng từ 4. Đêm trăng máu thêm 2 điểm, tối đa theo số khu vực. Đêm chuẩn bị vẫn có tối đa 8 điểm. Nguyên liệu và đồ tiêu hao hiện đúng sprite pixel cùng tên dưới đất trước khi nhặt.
- Hành trình thường bắt đầu tại Tòa A. Bạn tự chọn đi một mình, trò chuyện với NPC hoặc mời người đủ Tin tưởng vào đội. Khi gặp NPC đang sửa sự cố, bạn có thể chọn cùng sửa và chia thưởng. Nhấn **H** để mở hướng dẫn khi cần.
- Đêm 2 và 3 có thể xuất hiện tin nhắn về phiếu trực trong **Q / Nhật ký**. Trả phiếu giúp người gửi nhận 3 ĐRL và tăng 1 Tin tưởng. Giữ phiếu cho bạn 3 ĐRL và giảm 1 Tin tưởng.
- Khi đạt cấp 3, mở **Q → Luyện kỹ năng** để chọn một lần cho hành trình. Kỹ năng thường tích thêm 12 Nộ với Tập trung hoặc hoàn 8 thể lực chiến đấu với Điều hòa.
- Mỗi đêm thường kéo dài từ 00:00 đến 07:30 theo giờ trong game. Nếu đứng yên, đồng hồ chạy hết đêm trong **7 phút 30 giây** ở nhịp mặc định hoặc **5 phút** khi tắt **Nhịp khám phá chậm**. Chi phí di chuyển và chiến đấu không đổi.
- Khám phá các tòa nhà, nói chuyện hoặc thách đấu NPC, nhặt linh kiện và xử lý sự cố để kiếm tài nguyên và ĐRL.
- Cuối đêm, sinh viên còn sống có ĐRL thấp nhất bị loại. Nếu bằng ĐRL, người có EXP thấp hơn bị loại; bằng cả hai sẽ bốc thăm trong nhóm cuối. HUD và nhật ký hiển thị đồng hạng và cảnh báo nguy cơ bị loại. Nếu người chơi bị loại, có thể thử lại đêm đó từ checkpoint.
- Theo dõi **Mục tiêu đêm**, bản đồ và nhật ký để biết thứ hạng, sự cố, mini-boss và vị trí The TIU nhìn thấy gần nhất.

### Chapter 2 — Chuẩn bị và đại chiến

Sau ba đêm đầu, Chapter 2 có một đêm chuẩn bị và một trận cuối. Hãy tận dụng phần chuẩn bị để hoàn thiện trang bị, vật phẩm, La Peace và các mối quan hệ trước đại chiến. Bấm **Kết thúc chuẩn bị** trên thanh khám phá hoặc mở **Q → Sẵn sàng vào chung kết** để xem phần chuẩn bị còn thiếu và xác nhận vào trận sớm. Đối thủ nhận các mảnh La Peace còn lại trên bản đồ.

### Hồ sơ ca đêm

Menu chính lưu kỷ lục, thành tựu, hồ sơ sinh viên, ký ức và các kết thúc đã mở riêng trên trình duyệt. Sau một lần thắng, **Giới nghiêm** cho phép bắt đầu từ cấp 1 với đối thủ mạnh hơn một bậc AI và ba đêm loại trừ kết thúc lúc 06:00. Xác nhận Class sẽ thay thế hành trình đang lưu.

## Cơ chế chính

### Khám phá và sinh tồn

- Khuôn viên có bản đồ các phòng nối với nhau; bản đồ nhỏ và bản đồ lớn cho phép đi sang phòng liền kề. Mở bản đồ lớn để tạm dừng và lên kế hoạch; chọn phòng bằng mũi tên rồi Enter, hoặc bấm trực tiếp.
- Di chuyển giữa hai phòng tốn 10 phút game và 7,5 thể lực trước khi tính hồi phục. Đồng hồ dừng trong màn chuyển cảnh. Cảnh báo kiệt sức xét giờ đến nơi, gồm cả 10 phút di chuyển, khi kiểm tra giờ an toàn Căn tin. Thể lực tối đa là 100 và hồi theo thời gian.
- Trong phòng, đi bộ tốn 0,225 thể lực mỗi ô. Giữ **Shift** tăng tốc từ 4,4 lên 7,26 ô/giây và tốn 0,45 thể lực mỗi ô. Đứng yên hoặc bị vật cản chặn không tiêu thể lực. Hết thể lực sẽ trở lại đi bộ.
- Nếu tiếp tục đi khi thiếu thể lực, bạn có thể bị phục kích khi đến nơi. Phục kích khiến trận bắt đầu với tối đa 50% HP và kỹ năng đang hồi chiêu.
- Căn tin bán vật phẩm suốt đêm. Trong Chapter 1, đây là nơi an toàn để nghỉ từ 01:00–02:00 và 04:00–05:00. Nghỉ một giờ hồi HP cho bạn/đồng đội và hồi thể lực.
- Player dùng ảnh `assets/images/icons/player.png` trong khung icon giống các NPC. NPC đi quanh phòng và tới cửa trước khi sang phòng khác; tương tác đi theo vị trí thực của họ. Vị trí nhân vật được giữ trong bản lưu.
- Khi trăng máu, đổi phòng tốn 12 thể lực trước khi tính hồi phục.
- **Đêm 1 – Tuần tra** giữ nhịp 34–48 phút game và 35% chọn đường về phía người chơi. Cắt đuôi sau hai lần đổi phòng.
- **Lần đầu bị phát hiện** trong đêm 1 của lượt chơi mới ở Chapter 1, game tạm dừng để bạn đọc cảnh báo. Chọn **Chạy ngay** để có 2,5 giây chạy trước. Nếu bị bắt trong lần truy đuổi này, tiếng chuông cứu bạn, giữ nguyên HP và ĐRL, đồng thời cho bạn 15 phút trong game để rời đi. Nếu tự cắt đuôi, cơ hội được cứu cũng kết thúc. NG+ và bản lưu cũ không có cảnh này.
- **Đêm 2 – Lắng nghe** giữ nhịp 20–32 phút. Chạy đủ hai ô tạo tiếng động trong phạm vi hai cửa, giao tranh thu hút trong phạm vi ba cửa. Đi bộ giúp giữ yên lặng. Dấu âm thanh tồn tại 35 phút, mỗi lần ghi nhận cách nhau ít nhất 12 phút. Cắt đuôi sau hai lần đổi phòng.
- **Đêm 3 – Chặn đường** giữ nhịp 14–24 phút, nghe thêm tiếng cửa và ưu tiên mai phục trên đường bạn thường đi trong 12 lần đổi phòng gần nhất, kể cả từ đêm trước. HUD, Nhật ký và bản đồ cảnh báo trước ít nhất 12 phút game. The TIU phải tự đi đến cửa. Mai phục hết hạn sau 60 phút, hai kế hoạch cách nhau ít nhất 90 phút. Khi bước vào phòng mai phục, bạn có hai phút game để phản ứng. Cắt đuôi sau ba lần đổi phòng.
- **Ẩn nấp**. Vùng tím trên sàn cho biết tầm nhìn của The TIU. Nó nhìn xa theo hướng mũi tên, thấy cả phía sau ở cự ly gần và nhìn xa hơn về mọi phía khi truy đuổi. Bàn ghế và tường che tầm nhìn. Khi bị đuổi, khuất tầm mắt liên tục 3 giây để cắt đuôi. The TIU sẽ lục tìm ở chỗ vừa thấy bạn thêm 6 giây. Từ đêm 2, chạy thêm 2 ô trong cùng phòng sẽ để lộ vị trí.
- **Thoát qua cửa**. Khi bị đuổi, hãy đến gần cửa và bấm E hoặc chọn phòng tương ứng trên bản đồ. Bản đồ lớn vẫn tạm dừng để bạn xem đường. Quay ngược qua cửa vừa dùng trong cuộc đuổi bắt không tăng số lần cắt đuôi.
- The TIU đuổi người gần nhất trong tầm nhìn, có thể đổi mục tiêu giữa bạn và các NPC đang đi riêng. Tường và đồ đạc che tầm nhìn. Nó chạy 8,6 ô/giây ở đêm đầu và 9,5 ô/giây ở đêm 3, nhanh hơn chạy nước rút. NPC bỏ dở công việc hoặc trận đấu để chạy về cửa. Căn tin trong giờ an toàn vẫn được bảo vệ.
- Khi bắt NPC, game tự xử lý trận đấu và ghi kết quả vào Nhật ký. NPC thua mất tối đa 5 ĐRL, thắng nhận EXP và ĐRL vấy bẩn. Sau một trận với NPC hoặc người chơi, dù thắng hay thua, The TIU tan biến và ngừng tuần tra trong **120 phút game**. Thời gian chờ tính từ khi kết thúc trận, được lưu cùng hành trình và hiển thị trên HUD. The TIU hồi sinh ở phòng khác, ưu tiên phòng trống. Nếu hết ca trước đó, nó không trở lại trong đêm này.

- Khi The TIU bắt được bạn, đồng hồ và di chuyển tạm dừng. Cảnh The TIU lao tới kéo dài 0,9 giây rồi hiện **Đối đầu** và **Bỏ cuộc · Bad Ending**. Chọn **Đối đầu** để vào trận. Bạn vẫn có thể đầu hàng trong lượt chọn lệnh. Chế độ giảm chuyển động thay bằng ảnh tĩnh trong 0,45 giây. Âm lượng, tắt tiếng, rung và chớp đỏ theo cài đặt của bạn.

### Sự cố và mini-boss

Thanh thời gian chuyển đỏ khi còn 5 giây. Ở các thử thách ngoài Tòa D, mỗi lần chọn sai hoặc xác nhận sai trừ 3 giây và giữ tiến độ. Chuyển sang thẻ trình duyệt khác sẽ tạm dừng đồng hồ.

| Khu vực | Mục tiêu |
|---|---|
| Tòa A | Tìm ký hiệu khác biệt qua 3 vòng. Dùng phím lên/xuống để đổi hàng. |
| Tòa B | Chỉnh 7 tầng cho đúng trạng thái Bật/Tắt rồi chọn Xác nhận. |
| Tòa C | Kéo thả giữa hai đầu cùng ký hiệu hoặc màu, từ trái sang phải hoặc từ phải sang trái. Có thể chọn lần lượt hai đầu bằng bàn phím hoặc chạm. |
| Tòa D | Đúng 2 trong tối đa 3 câu. Thời gian xem đáp án không tính vào 30 giây. |
| Tòa E | Nhập chuỗi hướng từ trái sang phải. Nếu sai, tiếp tục tại ô sáng. |
| Thư viện | Xếp sách từ số 1 theo thứ tự tăng dần. Số sách tăng theo đêm. |

Hướng dẫn tự động chỉ hiện trước lần đầu gặp The TIU, mỗi chủ đề một lần trên trình duyệt này. Đóng bằng Esc cũng được ghi nhớ qua lần tải lại và hành trình mới. Dùng **H / Hướng dẫn** để chủ động xem lại bất cứ lúc nào.

The TIU có thể gây sự cố ở một số phòng. Hãy đến nơi hiển thị cạnh nút **Nhiệm vụ** và hoàn thành mini-game trước khi hết hạn để nhận ĐRL. Thử thách có thể yêu cầu tìm hình khác biệt, chỉnh đèn, nối dây, trả lời câu hỏi, nhập chuỗi phím hoặc sắp xếp số. Đêm đầu cho người chơi thêm thời gian làm quen: The TIU tuần tra chậm hơn, các sự cố xuất hiện muộn hơn, thời hạn xử lý dài hơn và sự cố không lan dây chuyền. Từ các đêm sau, nhịp đe dọa tăng dần. Trong mini-game, đồng hồ thế giới tạm dừng; thử thách vẫn có bộ đếm riêng. Các ô hình, đèn, đầu dây, đáp án và sách đều điều khiển được bằng Tab/mũi tên và Enter. Chuỗi hướng nhận cả WASD; Esc bỏ cuộc. Mini-boss là thử thách tùy chọn. Đến phòng được ghi trên bảng **Nhiệm vụ**, tìm cổng **Màn sương** rồi đến gần và nhấn **E** (hoặc nút tương tác trên điện thoại). Xem tên và hình mini-boss rồi chọn **Bước vào màn sương** hoặc **Bỏ qua**. Mỗi trận có một mini-boss, không kèm hai tay sai. Thắng nhận ĐRL, EXP và linh kiện, còn thua có thể mất tối đa 3 ĐRL.

### NPC và đồng đội

- **Phản bội** xuất hiện khi tương tác với đồng đội. Sau khi xác nhận, NPC rời đội và vào trận với một nửa HP hiện tại, làm tròn xuống và còn ít nhất 1 HP. Đòn này không giảm Công hay Thủ.

- **Wibu thận trọng** ưu tiên La Peace, đồ nhặt và tránh nguy hiểm. **Lính bảo vệ** dùng Bim bim đang sở hữu để giúp người bị thương. **Trọng hiếu chiến** tìm đối thủ mạnh khi đủ HP. **Toby cơ hội** săn đối thủ yếu và có thể lần theo người chơi yếu máu chưa đủ Tin tưởng. NPC bị thương nặng hoặc gặp The TIU sẽ rút lui. Hợp tác và đánh lén để lại ký ức, ảnh hưởng quyết định sau đó. Xem quy tắc cụ thể trong [P2 hành vi NPC và săn đuổi](docs/p2-behavior.md).
- NPC có thể di chuyển giữa các phòng. Chọn phản hồi tích cực để tăng Tin tưởng. Bạn có thể chọn **Nhiệm vụ riêng** từ **1 điểm** hoặc mời NPC vào đội từ **2 điểm**.
- Người chơi và toàn bộ NPC bắt đầu **Lv1, EXP0** ở hành trình mới. NPC giữ cấp đã kiếm; không tăng cấp theo đêm hoặc bị đặt lại cấp ngẫu nhiên trước trận. Thắng đối thủ mạnh nhận nhiều EXP hơn, thắng đối thủ yếu nhận ít hơn. Sự cố cho tổng 12 EXP và 6/8/10 ĐRL theo đêm.
- Từ đêm 2 của Chapter 1, Wibu có thể đi cùng Lính, Trọng có thể đi cùng Toby nếu cả hai còn thi đấu và chưa gia nhập đội bạn. Họ có thể di chuyển cùng nhau, chia điểm sự cố và tiếp viện khi phục kích nếu cùng phòng và chưa đủ thân với bạn. Các cặp ngừng hợp tác khi một người bị loại hoặc theo bạn.
- Đối thủ càng về sau càng biết phòng thủ trước Ultimate, tập trung kết liễu mục tiêu ít HP và hồi phục lúc nguy cấp. Các trận NPC tự đấu cũng tăng độ khó theo đêm.
- NPC tự tìm đường tới sự cố, làm việc trong 15 phút game và nhận thưởng. Wibu và Lính cùng chia công việc và tổng phần thưởng. Khi có Trọng hoặc Toby tranh sự cố, họ có thể giao chiến giành quyền xử lý. Khi tương tác với NPC đang sửa, có nút **Đánh lén**: địch mất 25% HP hiện tại và giảm 25% Công/Thủ trong hai lượt đầu. Có thể đánh lén dù đã khiêu chiến NPC đó trong đêm. Bạn cũng có thể hợp tác chia thưởng; trận đấu vẫn tốn thời gian nên sự cố có thể hết hạn.
- NPC có thể tự đánh nhau khi gặp nhau, kể cả đã từng bị bạn khiêu chiến. Trận diễn ra một lượt mỗi 4 phút game bằng combat engine thật; bản đồ hiện cả hai icon và dấu **⚔ ĐANG GIAO CHIẾN**. Đến gần để **Úp sọt cả hai**; họ giữ HP, TL chiến đấu, Nộ, hồi chiêu, trạng thái và triệu hồi đang có, rồi cùng đối đầu người chơi.
- Khiêu chiến thường chỉ một lần/NPC/đêm; **thắng khiêu chiến giảm 1 Tin tưởng**, thấp nhất 0. Đây là hành động khác với đánh lén NPC đang sửa sự cố. NPC vừa thua nghỉ 65 phút game trước khi tự tìm hoạt động mới; người thắng nghỉ 35 phút (vẫn được tiếp tục sự cố vừa giành). Giao chiến tự động cùng một cặp giới hạn hai lần/đêm để hạn chế tăng trưởng quá nhanh.
- **Q / Nhật ký** hiển thị cấp, EXP, HP, ĐRL, hoạt động, số trận thắng/thua và số sự cố của từng NPC. Đồ, trang bị, sức mạnh La Peace và lịch sử hoạt động cũng nằm trong dữ liệu NPC đã lưu.
- Đội hình gồm người chơi và tối đa một đồng đội. NPC có dấu **◆** đi theo bạn qua các phòng và tự hành động trong trận. Dừng ở chỗ trống rồi nhấn **E** hoặc chạm **Tương tác** để nói chuyện hay báo cáo nhiệm vụ. Cửa, vật thể và NPC khác được ưu tiên khi ở gần. Trò chuyện thêm trong cùng đêm không tăng Tin tưởng hay đẩy nhanh cốt truyện.
- Khi cùng thắng trận, người chơi và đồng đội chia đôi **ĐRL, ĐRL vấy bẩn và EXP**. Người chơi nhận điểm lẻ, linh kiện, vật phẩm và mảnh La Peace. Trận đơn vẫn nhận đủ thưởng.
- Đồng đội thường cần bạn duy trì ĐRL để tiếp tục ở lại. Hoàn thành toàn bộ nhiệm vụ riêng cộng **1 Tin tưởng** (tối đa 3) và tạo Gắn bó, giúp mở thêm lựa chọn ở phần kết. Thưởng Tin tưởng chỉ nhận một lần cho mỗi NPC. Bản lưu đã hoàn thành nhiệm vụ được bù thưởng một lần khi tải lại.
- Bấm `⋮` để xem thông tin NPC và La Peace mà bạn đã khám phá. Bấm `Q` để xem nhật ký nhiệm vụ.

### Chiến đấu và phát triển nhân vật

- Mỗi lượt, chọn tấn công, phòng thủ, kỹ năng, Ultimate hoặc vật phẩm. Tấn công và phòng thủ giúp hồi Thể Lực chiến đấu; kỹ năng tiêu Thể Lực và có hồi chiêu.
- Thanh trên hiển thị lượt, ĐRL, số địch và thời gian trận đấu. Thẻ nhân vật hiển thị HP, TL, Nộ, trạng thái và hệ đã khám phá. Khi địch đầy Nộ, game nhắc bạn có thể phòng thủ để giảm 70% sát thương Ultimate.
- Chọn **Đầu hàng** hoặc nhấn **6** để xem ĐRL trước và sau trận. Chọn **Tiếp tục đấu** hoặc nhấn **Esc** để quay lại mà không mất lượt. Xác nhận sẽ xử thua theo luật của trận, giữ HP hiện tại và tính đủ thời gian. Nếu còn điểm, đầu hàng mất ít nhất 1 ĐRL. Đầu hàng trong trận cuối đồng nghĩa với thua chung cuộc.
- **AUTO** ưu tiên Ultimate, sau đó dùng kỹ năng khả dụng theo cấp mở khóa từ cao xuống thấp, cuối cùng đánh thường. Riêng Triệu Hồi Sư chọn dạng theo đối thủ, số Ấn và TL còn lại. AUTO bỏ qua chiêu không có mục tiêu phù hợp hoặc không tạo hiệu ứng. Bật **Cài đặt → AUTO chiến thuật** để dùng cách chọn lệnh linh hoạt, gồm phòng thủ, giải độc và phản công. Ultimate tự động dùng mức bỏ QTE **70% hiệu lực**. AUTO bỏ qua QTE phòng thủ, không dùng vật phẩm và không chọn hội thoại. Bấm Auto/`R` để tắt, hoặc chọn một lệnh để lấy lại điều khiển. **NHANH** chỉ thay đổi tốc độ lời thoại và hoạt ảnh, độc lập với Auto. Hai lựa chọn được lưu ngay trên thiết bị và có thể đổi trong **Cài đặt**.
- Trận thường tiêu tốn 40 phút, trận phục kích 45 phút, trận mini-boss 55 phút và trận The TIU 60 phút trong đồng hồ game. HP và hồi chiêu còn lại ảnh hưởng các trận sau.
- The TIU tuần tra có thể mở trận bằng tấn công, tự cường hóa hoặc triệu hồi và tránh lặp cách mở trận từng bị bạn đánh bại. Khi còn tối đa 66% HP, nó có thể dùng **Hiệu triệu quân đoàn** một lần, tăng 50% ATK cơ bản trong 2 lượt và nhận thêm 15 Nộ. The TIU giữ bộ triệu hồi riêng.
- Rê chuột, dùng phím mũi tên hoặc nhấn giữ một lệnh để xem trước sát thương theo mục tiêu, hồi máu và thay đổi chỉ số. Trên màn hình cảm ứng, chạm nhanh để dùng lệnh. Sát thương dự kiến dựa trên trạng thái hiện tại và có thể thay đổi nếu đối thủ hành động trước.
- Nộ tích lũy trong trận. Khi đầy, Ultimate có thể được dùng; QTE mũi tên giúp tăng hiệu quả. Một số trận có QTE để né hoặc đỡ đòn.
- Hệ thuộc tính có điểm yếu và kháng. Trạng thái như Cháy, Độc, Đóng băng, Tê liệt và Choáng có thể ảnh hưởng sát thương hoặc lượt hành động; biểu tượng trên thẻ cho biết số lượt còn lại, chạm/bấm biểu tượng để đọc tên trạng thái.
- HP được giữ lại giữa các trận; nhân vật thua còn ít nhất 1 HP. Đầu đêm mới, đội hình hồi phục. Thắng trận có thể cho EXP, ĐRL, linh kiện hoặc vật phẩm.
- Có năm Class: Đấu Sĩ, Sát Thủ, Pháp Sư, Dược Sư và Triệu Hồi. Class quyết định chỉ số, hệ cơ bản, kỹ năng và Ultimate. Cấp tối đa là 8.
- Sát Thủ có chỉ số gốc 65 HP, 62 ATK, 11 DEF và 70 SPD. Trace on tăng 10 ATK trong 2 lượt.
- Pháp Sư có 100 HP và 25 DEF gốc. Triệu Hồi Sư có 90 HP, 38 ATK, 30 DEF và 35 SPD gốc.
- Độc dược gây độc với hệ số 0,4 mỗi tầng. Đại dịch hạch đặt hai tầng, tối đa ba tầng thường. Chi tiết phép đo trước và sau nằm trong [báo cáo cân bằng](docs/combat-balance.md).
- AI trong trận thường đánh giá sát thương theo DEF và hệ, ưu tiên kết liễu, tránh mục tiêu miễn nhiễm, chọn hồi phục/thanh tẩy khi cần và giữ TL khi đòn thường hiệu quả hơn. AI dùng chuỗi đánh, ấn phép, triệu hồi/hợp thể và Ultimate theo tình trạng hiện tại; áp dụng cho địch, đồng đội và các trận NPC tự đánh nhau.

### Túi đồ, chế tạo và La Peace

- Nhặt đồ trong các phòng để lấy vật phẩm hoặc linh kiện. Vật phẩm có thể hồi máu, hỗ trợ chiến đấu, giải trạng thái hoặc đặt bẫy.
- Dùng quầy Căn tin để mua vật phẩm bằng ĐRL. Bàn chế tạo đổi linh kiện thành vật phẩm và trang bị; trang bị chế xong tự mang vào một trong ba ô: vũ khí, giáp, bùa.
- Ba mảnh La Peace đem lại các sức mạnh riêng. Mảnh chưa được ai nắm giữ có thể xuất hiện để nhặt; mảnh chưa nhặt trước 03:00 có thể rơi vào tay đối thủ. Thắng họ để cướp lại.
- Đánh bại The TIU có thể cho ĐRL vấy bẩn, dùng để đổi vật phẩm đặc biệt và mở thêm hướng kết thúc.

### Nhánh bí mật — Dark Determination / The Escaped One

1. Trong **Chapter 1, đêm đầu**, thắng cả bốn NPC **Wibu Việt Nhật, Chàng Lính Ngu Lam, Trọng và Toby** để nhận **Dark Determination**. Chỉ chiến thắng của người chơi mới được tính; đấu lại một người không cộng thêm, trận thua và các trận NPC tự đánh nhau không tính. Nhật ký **Q** ẩn gợi ý nhánh này trong đêm đầu và chỉ hiển thị từ **đêm 2** nếu đã đạt điều kiện thắng đủ bốn NPC.
2. Hiệu ứng tồn tại suốt hành trình, tăng **25% sát thương đòn đánh, kỹ năng và triệu hồi**; không tăng sát thương cố định của vật phẩm hay sát thương theo thời gian. Nhật ký hiển thị hướng tiếp theo sau khi mở khóa từ đêm 2; hiệu ứng hiện trong túi đồ và trên thẻ chiến đấu.
3. Khi có Dark Determination, thắng **The TIU tuần tra** để nhận **Dark Core** một lần. Trận The TIU ở phần kết không mở nhánh này vì hành trình đã bước vào chung kết.
4. Mang Dark Core tới **tòa E**: bạn tự động được dịch chuyển lên **sân thượng tòa E**, gặp một sinh viên bí ẩn. Nếu đang ở tòa E khi nhận lõi, cuộc gặp bắt đầu sau khi đóng tổng kết trận. Cuộc gặp cũng có thể diễn ra trong đêm chuẩn bị Chapter 2.
5. Hội thoại nhắc tới sức mạnh bao phủ UIT và ép buộc số phận mọi người: cậu từng tưởng đã trốn thoát, nhưng bị The TIU hấp thụ và chỉ thoát ra bằng quyết tâm của mình — easter egg của **Escape UIT**. Sau đó là trận đấu một chọi một với secret boss **The Escaped One** (ID: TheEscapedOne), có QTE phòng thủ. Hội thoại dừng đồng hồ; trận đấu tốn 60 phút game.
6. **Thua:** The Escaped One thở dài thất vọng rồi biến mất, không trao vũ khí. **Thắng:** nhận **Will of the Escaped One**, tự trang bị vào **ô vũ khí**, cộng **24 ATK, 8 SPD và 10% tỉ lệ chí mạng**. Vũ khí không thể chế tạo; sau khi đổi sang vũ khí khác, có thể trang bị lại từ túi đồ.

Sau cả hai kết quả, thang máy đưa bạn về tòa E. Cuộc gặp chỉ xảy ra **một lần mỗi hành trình**; Dark Core được giữ làm kỷ vật. Tiến độ, hiệu ứng và kết quả được lưu qua các đêm và khi tải lại game. Đóng game giữa hội thoại/trận sân thượng sẽ trở lại mốc an toàn trước cuộc gặp. New Game+ giữ quyền sở hữu vũ khí đã nhận, còn điều kiện Dark Determination, Dark Core và cuộc gặp được làm lại từ đầu.

### Lưu game, hướng dẫn và kết thúc

- Game tự lưu định kỳ 15 giây khi khám phá, sau thao tác và sau lượt giao chiến NPC; đầu mỗi đêm tạo checkpoint. **Trận NPC đang diễn ra được lưu đầy đủ và tiếp tục sau tải lại**, gồm nguồn ngẫu nhiên, HP/TL/Nộ, kỹ năng, hồi chiêu, triệu hồi và đồ đã dùng. Trận người chơi, câu đố và hội thoại đang dở vẫn khôi phục từ mốc an toàn gần nhất.
- Menu Esc có **Lưu hành trình**. Cài đặt có **Xuất bản lưu (.json)** và **Nhập bản lưu** để sao lưu/chuyển máy. Bản lưu sai cấu trúc bị từ chối; bản chính hỏng có thể phục hồi từ bản dự phòng gần nhất. Dữ liệu chơi đơn v2 cũ được giữ; bản lưu tạm trong tab còn mở được chuyển sang lưu lâu dài nếu mới hơn.
- Rời cửa sổ lúc khám phá sẽ tự tạm dừng. Trở lại và bấm Esc để tiếp tục. Nhật ký Q giữ tối đa 120 dòng thoại/lựa chọn đã đọc.
- Tutorial tự giới thiệu một số cơ chế theo tình huống. Mở bằng `H` hoặc **⋯ → Hướng dẫn** để xem tám chủ đề: điều khiển, sinh tồn, sự cố, quan hệ, chiến đấu, class và lên cấp, đồ và chế tạo, cốt truyện. Chọn **Đặt lại tất cả** để xem lại từ đầu.
- Các lựa chọn, Gắn bó, La Peace và những lần đối đầu The TIU có thể dẫn đến kết thúc khác nhau. New Game+ bắt đầu lại Lv1, giữ trang bị, di vật và phần thưởng kết thúc.

## Cấu trúc mã nguồn

- `index.html`: điểm vào game; giữ ở thư mục gốc để host tĩnh phục vụ game trực tiếp.
- `src/`: mã gameplay, RPG, chiến đấu, bản đồ, thoại, tutorial, lưu game và điều khiển bàn phím.
- `src/world_actors.js`: tìm đường, đi qua cửa, tuần tra NPC và truy đuổi TIU; tọa độ được lưu trong `state.worldActors`.
- `src/tiu_hunt.js` giữ luật nghe tiếng động, cảnh báo mai phục và điều kiện cắt đuôi theo đêm.
- `src/npc_world.js`: quyết định hoạt động NPC, sự cố/tranh chấp và giao chiến tự động. `state.npcWorld` lưu trận đang diễn ra, việc đang làm và thời gian nghỉ; `rpg.fighters` giữ cấp, EXP, HP, đồ, thống kê và lịch sử của mỗi NPC.
- `styles/style.css`: giao diện chung; `styles/exploration.css` và `src/exploration_ui.js`: bố cục khám phá, menu tiện ích, nhãn tương tác và thông báo; `styles/battle.css`: bố cục chiến đấu; `styles/menus.css`: menu dùng chung và túi đồ với vùng cuộn, nút đóng cố định trên desktop/mobile.
- `assets/`: ảnh, bản đồ, nhạc, âm thanh và gói VFX.
- `assets/images/pixel/`: 16 PNG nền trong suốt, mỗi icon đúng 16×16 px (5 class + 11 vật phẩm tiêu hao), kèm atlas, preview và prompt. `src/game_assets.js` nối ảnh vào hồ sơ, túi đồ, cửa hàng, chế tạo và combat; ảnh phóng bằng nearest-neighbor để giữ nét pixel.
- `src/room_tiles.js` dùng bộ tile cũ cho hội trường tòa A và phòng máy tòa C. Tám khu còn lại dùng bốn atlas `night-*.png`. [Hướng dẫn bộ tile](assets/tiles/uit/README.md) mô tả cách thay sprite và kiểm tra va chạm.
- [Chân dung vật triệu hồi](assets/images/pixel/summons/preview.png) gồm 6 PNG trong suốt 64×64 px ở `assets/images/pixel/summons/`. Hàng trên là Ma Kiếm, Hộ Vệ và Ma Kiếm Sĩ. Hàng dưới là Hỗn Mang Kiếm, Giáp Hư Không và Hỗn Mang Kiếm Sĩ. Sau Ultimate, thẻ dùng ảnh `void-*.png` khi đổi dạng cho tới khi thực thể bị hạ.
- [VFX pixel của 5 Class](assets/vfx/classes/preview.png) nằm trong `assets/vfx/classes/`. Mỗi PNG có 3 cột × 2 hàng, mỗi ô 64×64 px. Đọc từ trái sang phải theo thứ tự kỹ năng cấp 1, 3, 5, 7, Ultimate và vòng tụ lực. `src/battle_fx.js` chọn sprite theo ID chiêu, kể cả khi The TIU đổi Ultimate. Chế độ giảm chuyển động hiển thị hình tĩnh.
- `assets/vfx/classes/manifest.json` lưu prompt chung, mô tả từng Class, tên ảnh gốc và bảng màu bổ sung. Để xuất lại từ 5 ảnh gốc ImageGen, chạy `./tools/export_class_fx.ps1 -SourceRoot <thư-mục-ảnh-gốc>` trong PowerShell trên Windows. Công cụ dùng chung bảng màu với icon Class và tạo cả ảnh xem trước.
- Đòn thường, trạng thái và hiệu ứng dự phòng dùng **Flat Night** tại `assets/vfx/Cooked_FX_FREE_Flat_Night/Cooked_FX_FREE/Flat_Night/PNG_1x/`. Metadata frame nằm trong `Flat_Night/anims.json`, giấy phép gốc được giữ cùng gói tải về.
- `src/battle_fx.js` phối hiệu ứng lấy đà, projectile và va chạm theo hệ/kỹ năng. HP, số sát thương và âm thanh cập nhật tại điểm chạm; mỗi trận dùng một vòng hoạt ảnh, tối đa 24 FX đang sống. Chế độ giảm chuyển động dùng frame tĩnh và bỏ phần bay; Auto, Nhanh và luật sát thương dùng cơ chế hiện có.

Frontend không cần bước build. Chạy game bằng máy chủ web tĩnh như hướng dẫn đầu README.

Phòng có ánh sáng riêng theo khu vực, cửa sổ, biển phòng, giấy rơi và bóng đổ đồ đạc. Thư viện và Căn tin thiên về ánh sáng ấm, phòng học và phòng máy dùng sắc lạnh, ngoài trời có mưa nhẹ. Vùng sáng quanh người chơi bị tường và vật cản che khuất nhưng nền phòng vẫn đủ sáng để thấy đường. Trên bản đồ, người chơi và NPC dùng [sprite toàn thân theo bốn hướng](assets/images/topdown/README.md) với hoạt ảnh đứng yên, đi bộ và chạy. Mũi tên vàng chỉ hướng nhìn của người chơi.

Module `src/room_atmosphere.js` dựng lớp trang trí có bộ nhớ đệm và mặt nạ ánh sáng ở nửa độ phân giải. Mỗi phòng có tối đa 14 hạt bụi hoặc 22 vệt mưa, dùng chung vòng vẽ khám phá. Tạm dừng sẽ ngừng hoạt ảnh. Giảm chuyển động giữ ánh sáng tĩnh và tắt mưa, bụi cùng chuyển động nhân vật. Tắt chớp màn hình cũng ngừng biến thiên cường độ đèn. Các chi tiết mới không thay đổi va chạm hoặc vị trí tương tác.

## Kiểm tra hồi quy

Cần Node.js 22 trở lên (không phải cài gói npm):

```powershell
node --test tools/*.test.cjs
node tools/browser_smoke.cjs
node tools/browser_smoke.cjs --coccoc
node tools/browser_smoke.cjs --coccoc --file --journey-only
node tools/browser_smoke.cjs --mobile-only
node tools/browser_smoke.cjs --combat-only
node tools/browser_smoke.cjs --summoner-only
node tools/browser_smoke.cjs --atmosphere-only
node tools/browser_smoke.cjs --class-picker-only
node tools/browser_smoke.cjs --performance-only
node tools/browser_smoke.cjs --p2-only
node tools/browser_smoke.cjs --direction-only
node tools/browser_smoke.cjs --layout-only
node tools/browser_smoke.cjs --guide-only
node tools/combat_balance.cjs --trials 100
```

Bộ kiểm tra lõi bao gồm lưu/tải, bản dự phòng, dữ liệu hỏng, hết dung lượng, di chuyển bản lưu cũ và 120 mô phỏng chiến đấu thường/The TIU cho năm Class ở cấp 1/3/5/8, 15 mô phỏng The Escaped One và kiểm tra điều kiện mở khóa, hệ số sát thương, phần thưởng một lần, dữ liệu lưu của nhánh bí mật. Kiểm tra trình duyệt mặc định dùng Microsoft Edge trên Windows với hồ sơ tạm riêng; có thể đặt biến môi trường BROWSER_PATH trỏ đến Chromium khác. Ảnh kiểm tra giao diện được lưu trong thư mục tạm và đường dẫn in ra khi chạy. Kiểm tra trình duyệt còn đi qua hai kết quả thắng/thua trên sân thượng, trang bị lại vũ khí và tải lại mốc an toàn. Các kiểm tra này không thay thế việc chơi thử toàn bộ nhánh cốt truyện hoặc cân bằng độ khó.

### Nhịp chiến đấu và tin cậy

Mọi trận thường (kể cả phục kích, quái, mini-boss và The TIU tuần tra) dùng đòn đánh riêng theo Class. Triệu Hồi Sư giữ bộ khế ước cả khi gặp boss bí mật và trong đêm cuối.

- Đấu Sĩ gỡ một tầng Độc khi Phòng thủ. Gỡ thành công tăng 9 Công trong hai lượt, không cộng dồn. Đánh thường sau Phòng thủ mạnh thêm 35%. Trọng kích tốn 20 TL, sức đánh 165%, chậm 20 tốc độ và xuyên 15% Thủ của vật triệu hồi. Khi địch có vật triệu hồi, Ultimate chỉ tốn 10% HP hiện tại.
- Sát thủ: đánh thường liên tiếp cùng mục tiêu tăng 12% mỗi lần (tối đa 36%); Liên kích tốn 20 TL cho hai nhát 70%.
- Pháp Sư giảm 30% sát thương trực tiếp nhận ở lượt đầu. Đánh thường tích tối đa 3 ấn trên một mục tiêu; Kích nổ tốn 15 TL, sức đánh 80% + 50% mỗi ấn và tiêu hết ấn.
- Dược Sư dùng Hấp thu tốn 15 TL, sức đánh 85%, hồi gấp đôi sát thương gây ra, tối đa 8% HP.
- Triệu Hồi Sư đánh thường để đánh dấu mục tiêu. **Hiệp Kích** tốn 15 TL, chủ đánh với 75% Công rồi thực thể đánh với 50% Công của nó. Hộ Vệ thay lệnh này bằng **Phản Kích**, đánh khiên với 150% Công của chủ. Chủ Phòng thủ giúp thực thể giảm thêm 20% sát thương.

Ultimate có nhịp QTE riêng theo Class. Trong trận thường, đúng hướng ngoài vùng sáng được nửa điểm; bỏ QTE bằng Q hoặc nút bấm luôn cho 70% hiệu lực. Đòn giả trong QTE phòng thủ trận thường cảnh báo trước 250 ms và cấp lại cửa sổ phản ứng sau khi đổi hướng.

Thanh HP trên HUD, thẻ chiến đấu và bảng HP tổng rút/hồi từ từ, đổi màu liên tục từ xanh qua cam tới đỏ khi còn 20% HP. Khi mất máu có lớp màu trừ chậm và rung; có thể tắt rung trong Cài đặt. Hiệu ứng tôn trọng tùy chọn giảm chuyển động của hệ thống.

Số sát thương/hồi máu vẫn hiện rõ ở chế độ giảm chuyển động, dưới dạng đứng yên. Tùy chọn rung áp dụng cả QTE và minigame; tắt chớp đỏ cũng tắt nhiễu sáng khi giải đố. Sát thương Cháy/Độc mỗi lượt có VFX riêng. Đánh trúng, chí mạng, phòng thủ/parry và hồi máu có âm thanh ngắn được tổng hợp ngay trong trình duyệt, dùng chung âm lượng tổng và nút tắt tiếng.

Từ lượt 2 (hoặc khi đối thủ còn nửa HP), tab **NÓI CHUYỆN** trong menu chiến đấu mở hội thoại có thể làm đối thủ mạnh/yếu hơn hoặc đưa ra cam kết để tăng Tin tưởng. Người chơi tự chọn nói hoặc tiếp tục chiến đấu; mở tab hay quay lại không tốn lượt và không đánh dấu đã nói. Mỗi đối thủ chỉ nhận một phản hồi, tối đa hai đối thủ trong trận nhóm. Quái không trao điểm tin cậy.

Tin tưởng nằm trong khoảng 0–3. Chọn phản hồi tích cực có thể nhận +1 ngay từ cuộc hội thoại đầu tiên. Mỗi cuộc hội thoại chỉ cộng một lần, kể cả khi tải lại. Chỉ bấm Nói chuyện chưa tự cộng điểm. Phản hồi tiêu cực có thể làm giảm Tin tưởng.

Khi đạt **1 điểm Tin tưởng**, gặp NPC và bấm **Nhiệm vụ riêng** để nhận nhiệm vụ. Lúc đó nhiệm vụ mới xuất hiện trong **Nhật ký (Q)** và bảng Nhiệm vụ. Tiến độ được giữ nếu Tin tưởng giảm. Gặp lại NPC để báo cáo từng bước. Nếu đã mời họ vào đội (cần **2 điểm**), bấm **Báo cáo** trên bảng Nhiệm vụ hoặc chọn tên họ trong Nhật ký.

Với nhiệm vụ **Chú chó đi lạc** của Toby, đến gần Iggy ngay tại **Sân bóng**. Lao công bóng đêm sẽ xuất hiện và đuổi theo bạn. Nhấn **E** hoặc chạm **Tương tác** khi ở gần để bảo vệ Iggy. Nếu nó bắt kịp bạn, trận đấu tự bắt đầu.

- Hạ mini-boss này để Toby chạy đến cảm ơn. Bạn tự nhận quà, +1 Tin tưởng và Gắn bó. Các trận ở Màn sương vẫn độc lập.
- Lần đầu bạn thua trong trận, Toby vào tiếp viện. Cả hai hồi lên ít nhất 50% HP, còn mini-boss giữ nguyên HP. Toby gia nhập đội và sẽ đi cùng bạn sau trận, thay đồng đội cũ nếu đội đã đầy. Cả trận chỉ tính thời gian một lần.
- Nếu đầu hàng hoặc thua sau khi được cứu, bạn có thể trở lại sân bóng để thử lại.

NPC có nhiệm vụ đang mở và còn ít nhất 1 điểm Tin tưởng sẽ tránh phục kích khi bạn yếu hoặc kiệt sức, trừ khi bạn từng đánh lén họ nhiều lần hơn số lần giúp họ xử lý sự cố. NPC đã Gắn bó hoặc có ít nhất 2 điểm Tin tưởng luôn tránh hai kiểu phục kích này.

Thắng một trận **khiêu chiến thường** giảm đúng 1 Tin tưởng với đối thủ, thấp nhất 0. Cam kết trong trận khiêu chiến không thưởng Tin tưởng, nên không bù lại khoản giảm này. Thua trận không áp dụng khoản giảm Tin tưởng này.

Ngoài các trận khiêu chiến và đánh lén, hội thoại cam kết vẫn có thử thách một lần: thắng và giữ đúng lời nhận +1; thắng còn tối đa 35% HP, không bỏ QTE sau lời hứa có thể thêm +1. Phá lời có thể mất 1 điểm. Đánh lén NPC đang sửa sự cố không có lựa chọn cam kết đấu công bằng. Điểm và dữ liệu Tin tưởng của NPC cũ được giữ khi tải lại.

### Triệu Hồi Sư

Mỗi chủ chỉ có một thực thể. Đổi dạng giữ tỷ lệ HP và trạng thái hiện tại. **Liên Kết Linh Hồn** cho 1 Ấn Khế Ước khi chủ đánh thường gây sát thương, Hộ Vệ đỡ đòn trực tiếp hoặc Ma Kiếm kết liễu địch. Mỗi Ấn tăng 10% sát thương thực thể, tối đa 3 Ấn. Khi thực thể bị hạ, chủ mất hết Ấn và nhận 15 Nộ.

| Cấp | Kỹ năng | TL | Hồi chiêu | Hiệu ứng |
| --- | --- | ---: | ---: | --- |
| 1 | Khế Ước Ma Kiếm | 20 | 2 lượt | 55% HP, 75% Công của chủ. Ưu tiên mục tiêu đã đánh dấu, tăng 30% sát thương nếu địch dưới 35% HP. Dùng lại để Truy Sát với 130% Công của kiếm. |
| 3 | Khế Ước Hộ Vệ | 25 | 2 lượt | 90% HP của chủ, khiêu khích, giảm 20% sát thương và phản 25% sát thương trực tiếp. Dùng lại để bật Thiết Bích, giảm 50% sát thương cho cả hai trong 1 lượt. |
| 5 | Hợp Thể Ma Kiếm Sĩ | 35 | 4 lượt | Tốn 2 Ấn. Trong 3 lượt, thực thể có 100% HP tối đa và 120% Công của chủ. Kiếm cho thêm 25 điểm phần trăm chí mạng. Hộ Vệ giữ khiêu khích và giảm 20% sát thương. Hết hạn trở về dạng trước. |
| 7 | Hiệu Triệu Quân Đoàn | 45 | 5 lượt | Sân trống gọi Kiếm đầy HP và cho 2 Ấn. Kiếm đánh 5 nhát ngẫu nhiên, mỗi nhát bằng 45% Công chủ. Hộ Vệ tạo khiên 35% HP tối đa cho từng đồng minh. Kiếm Sĩ chém toàn địch với 150% Công chủ và kéo dài hợp thể thêm 1 lượt. |

**Giáng Thế Hư Không** cần 100 Nộ. Khi sân trống, chọn Kiếm hoặc Giáp với 70% HP. Các giá trị dưới đây tính khi QTE đạt 100% hiệu lực.

- **Hỗn Mang Kiếm** tung 7 kiếm vào một địch, tổng 300% Công chủ, xuyên 30% Thủ. Cả đợt tính giáp và QTE phòng thủ một lần. Sau đó Kiếm đánh thường 2 nhát, mỗi nhát bằng 65% Công kiếm.
- **Giáp Hư Không** hồi 50% HP tối đa cho Hộ Vệ đang có, tạo khiên 30% HP tối đa cho từng đồng minh, bảo vệ chủ khỏi sát thương đơn mục tiêu 2 lượt và phản 40% sát thương trực tiếp. Khiên giữ giá trị cao hơn giữa khiên mới và lượng còn lại.
- **Hỗn Mang Kiếm Sĩ** chém toàn địch với 250% Công chủ và duy trì hợp thể tới khi bị hạ. Khi đầy thanh Nộ riêng, Kiếm Sĩ dùng Hư Không Trảm với 150% Công của nó lên toàn địch.

Để thử nhanh ở cấp 7, mở bằng **Hiệu Triệu Quân Đoàn → Phòng thủ → Hợp Thể**. Đánh thường để dẫn hướng Kiếm Sĩ rồi dùng Ultimate khi đủ Nộ. Nếu cần che chắn, gọi Hộ Vệ sớm để tích Ấn từ các đòn địch.

### Mô phỏng cân bằng

Sau khi đổi bộ khế ước, chạy `node tools/combat_balance.cjs --trials 160 --seed 918273` cho 38.400 trận. Trong đó 7.680 trận có Triệu Hồi Sư ở bên được đo. Hai bên cùng cấp, đầy HP, không trang bị, vật phẩm hay mảnh La Peace. Tỷ lệ thắng dưới đây là trung bình trước bốn Class còn lại.

| Triệu Hồi Sư | Cấp 1 | Cấp 3 | Cấp 5 | Cấp 8 |
| --- | ---: | ---: | ---: | ---: |
| NPC | 36,1% | 63,3% | 62,5% | 68,8% |
| AUTO chiến thuật | 33,8% | 63,1% | 74,7% | 75,6% |
| AUTO ưu tiên kỹ năng | 33,9% | 62,5% | 72,5% | 73,1% |

Ở cấp 8, AUTO chiến thuật thắng 160/160 trận trước Đấu Sĩ, 127/160 trước Sát Thủ, 156/160 trước Pháp Sư và 41/160 trước Dược Sư. Cấp 1, 3 và 5 đều thua cả 160 trận trước Dược Sư ở chế độ này. Khi chơi thử, nên so sánh thời điểm gọi Hộ Vệ và chuyển sang Ma Kiếm trước lúc Độc tích đủ tầng.

[Kết quả 64.000 trận mô phỏng trước khi đổi thứ tự AUTO](docs/journey-balance.md) có so sánh các cặp AUTO cấp 1 trước và sau điều chỉnh.

Công cụ combat_balance đo tỷ lệ thắng theo Class, cấp và cặp đấu, gồm AI NPC, AUTO chiến thuật và AUTO ưu tiên kỹ năng. Các trận dùng cùng điều kiện khởi đầu và nguồn ngẫu nhiên có thể lặp lại. Dùng --seed 918273 để kiểm tra bằng một bộ số ngẫu nhiên khác. Thêm --json để lấy kết quả chi tiết và số trận thua ngay lượt đầu. Đây là phép đo hành vi AI, cần kết hợp chơi thử thủ công trước khi điều chỉnh chỉ số.

Menu chọn Class nằm trong src/class_picker.js và styles/class_picker.css. Phím mũi tên hoặc WASD di chuyển giữa các thẻ, Enter/Space mở thẻ, 1–5 chọn nhanh, Tab chuyển nút và Esc quay lại. Cảm ứng dùng cùng luồng xem và xác nhận. Chế độ giảm chuyển động mở thông tin trực tiếp, bỏ hiệu ứng xoay. Đổi kích thước trong lúc xoay hoặc Esc sẽ hủy animation an toàn, không tự bắt đầu hành trình.

Điều khiển mobile dùng joystick và các nút nổi để dành thêm không gian cho phòng. Nút Phóng gần chuyển sang camera 1,6× bám theo người chơi, còn Toàn phòng trở về góc nhìn đầy đủ. Khám phá dùng một vòng khung hình chung, phần vẽ giới hạn 30 FPS trên mobile và 60 FPS trên desktop, canvas tối đa DPR 2. Xử lý di chuyển và thời gian game theo nhịp trình duyệt. HUD, bản đồ và nút cảm ứng chỉ ghi lại khi dữ liệu đổi. [Báo cáo mobile và render](docs/mobile-render-performance.md) có số liệu trước và sau cùng điều kiện đo.
