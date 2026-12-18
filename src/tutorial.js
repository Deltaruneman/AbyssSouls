/* =========================================================================
   tutorial.js — HƯỚNG DẪN TRỰC QUAN CHO NGƯỜI CHƠI MỚI
   Nạp SAU script.js. Hiện "đèn rọi" (spotlight) vào đúng phần giao diện đang được giải thích.
   - Hướng dẫn theo chủ đề, có thể mở lại bất cứ lúc nào; một số bài tự bật khi gặp cơ chế lần đầu.
   - Phím: Enter / → / Space = tiếp · ← = lùi · Esc = bỏ qua · H = mở menu hướng dẫn bất cứ lúc nào.
   - Trạng thái "đã xem" lưu lâu dài trên thiết bị (tiu_tut_done).
   ========================================================================= */
(function () {
  "use strict";
  const LS = "tiu_tut_done";
  const storage = () => localStorage;
  const $ = (id) => document.getElementById(id);
  const seen = {};
  const done = () => {
    try { const saved=JSON.parse(storage().getItem(LS)||"{}"); if(saved&&typeof saved==="object")Object.assign(seen,saved); } catch(e) {}
    return seen;
  };
  const markDone = (k) => {
    done()[k]=true;
    try { storage().setItem(LS,JSON.stringify(seen)); } catch(e) {}
  };

  /* ------------------------------ NỘI DUNG CÁC BÀI ------------------------------ */
  const TOURS = {
    basic: { name: "Bắt đầu & điều khiển", icon: "🧭", steps: [
      { title: "Chào mừng đến The TIU", text: "Năm sinh viên cạnh tranh suất tốt nghiệp loại Giỏi. Bạn cần sống sót, kiếm <b>ĐRL</b> và chọn cách đối đầu với The TIU. Bấm <b>Enter / → / Space</b> để tiếp, <b>←</b> để lùi, <b>Esc</b> để đóng bài." },
      { sel: "#hud", title: "Thanh trạng thái", text: "Theo dõi giờ ca, ĐRL, HP và thể lực. Dấu vết The TIU ghi nơi và thời gian nhìn thấy gần nhất. Cấp, EXP và trang bị nằm trong <b>⋯ → Nhân vật</b>. Khi hết giờ, đêm kết thúc và thứ hạng ĐRL được tính." },
      { sel: "#roomBanner", title: "Đi lại trong tòa nhà", text: "Trên điện thoại, <b>giữ và kéo cần tròn bên trái</b> để đi, thả tay để dừng; bật <b>Chạy</b> để tăng tốc. Đến gần vật thể rồi chạm <b>Tương tác</b>. Trên máy tính dùng <b>WASD / mũi tên</b>, giữ <b>Shift</b> để chạy nhanh hơn 65% và <b>E</b> để tương tác. Chạy tốn <b>gấp đôi thể lực trên cùng quãng đường</b>." },
      { sel: "#roomBanner", title: "Tương tác theo vị trí", text: "Đến gần NPC, cửa hoặc vật thể để hiện hành động tương ứng. Bấm <b>E</b>, bấm nhãn tương tác ở đáy phòng hoặc chạm <b>Tương tác</b> trên điện thoại. Đối tượng đang chọn có một vòng sáng mảnh." },
      { title: "Thoại và lựa chọn", text: "Chạm khung thoại để hiện chữ và sang câu tiếp; nút <b>Tua</b> dừng trước đáp án để bạn tự chọn. Chạm đáp án trên màn hình. Máy tính còn nhận <b>J / Enter / Space</b>, <b>Ctrl</b> và phím <b>1–4</b>. Lựa chọn có thể thay đổi quan hệ và kết thúc." },
      { sel: "#mapToggleBtn", title: "Bản đồ khuôn viên", text: "Bấm <b>Sơ đồ</b> để xem vị trí và các phòng nối trực tiếp; phòng của bạn có nền vàng. Bấm <b>M</b> hoặc <b>Phóng to</b> để mở bản đồ lớn và chọn phòng viền sáng để di chuyển." },
      { sel: "#nightBrief", title: "Mục tiêu và cảnh báo", text: "Thanh trên hiển thị mục tiêu của đêm. Bấm <b>Nhiệm vụ</b> để ghim tiến độ, xem thứ hạng và vị trí mini-boss. Bấm <b>Q</b> để đọc Nhật ký đầy đủ." },
      { sel: "#logToggleBtn", title: "Nhật ký ca trực", text: "Bấm <b>Ca trực</b> để xem sự cố, NPC di chuyển, phần thưởng, trận đấu và cảnh báo. Bảng mặc định đóng; thông báo quan trọng hiện ngắn rồi tự ẩn. Sơ đồ và Ca trực mở lần lượt để dành chỗ cho phòng." },
      { sel: "#hudMenuBtn", title: "Mở lại bất kỳ lúc nào", text: "Khi đang khám phá, chọn <b>⋯ → Hướng dẫn</b> hoặc bấm <b>H</b> để xem danh sách mọi bài. Bài đã xem vẫn có thể xem lại; dùng <b>Đặt lại tất cả</b> để bật lại hướng dẫn tự động." }
    ] },
    survival: { name: "Khám phá, thời gian & sinh tồn", icon: "🕯️", steps: [
      { sel: "#clockVal", title: "Thời gian chạy trong ca", text: "Mặc định, một giây thực tương ứng một phút trong game. Tắt <b>Nhịp khám phá chậm</b> để đồng hồ chạy nhanh hơn 50%. Đi giữa hai phòng tốn <b>10 phút</b> trong game." },
      { sel: "#energyOuter", title: "Thể lực đi lại", text: "Đi bộ trong phòng và sang phòng khác đều tiêu thể lực. Giữ <b>Shift</b> hoặc bật <b>Chạy</b> trên cảm ứng để tăng tốc, tốn <b>gấp đôi thể lực trên cùng quãng đường</b>. Hết thể lực sẽ trở lại đi bộ. Đi sang phòng khác khi thiếu thể lực có thể khiến NPC đuổi tới phục kích: vào trận với <b>50% HP</b> và kỹ năng hồi chiêu. Nghỉ Căn tin để hồi thể lực." },
      { sel: "#staminaOuter", title: "HP và hồi phục", text: "HP giữa các trận được giữ lại; nhân vật thua trận còn ít nhất 1 HP. Đầu đêm mới cả đội hồi đầy. Dùng vật phẩm hoặc nghỉ Căn tin để hồi trong đêm." },
      { sel: "#mapToggleBtn", title: "Lập lộ trình", text: "Di chuyển qua các phòng liền kề. Hãy ghé phòng có nhặt đồ, NPC, sự cố hoặc mini-boss nếu còn thời gian; đường đi xa sẽ tiêu thể lực và làm The TIU tiếp tục tuần tra." },
      { sel: "#nightBrief", title: "Căn tin và giờ an toàn", text: "Căn tin mở quầy suốt đêm. Trong Chapter 1, nơi này an toàn từ <b>01:00–02:00</b> và <b>04:00–05:00</b>; nghỉ tốn một giờ, hồi HP cho bạn/đồng đội và hồi thể lực. Sang Chapter 2, hãy kiểm tra nút Nghỉ vì nơi an toàn không còn áp dụng." },
      { title: "Tầm nhìn của The TIU", text: "Tránh <b>vùng tím</b> trên sàn. The TIU nhìn theo hướng mũi tên và phát hiện cả người đứng sát phía sau. Khi truy đuổi, nó nhìn xa hơn về mọi phía. Hãy vòng ra sau tường hoặc bàn ghế và <b>khuất tầm mắt 3 giây</b> để cắt đuôi." },
      { title: "Tiếng động", text: "Từ <b>đêm 2</b>, The TIU nghe thấy tiếng chạy nước rút sau 2 ô trong phạm vi 2 cửa và tiếng giao tranh trong phạm vi 3 cửa. <b>Đêm 3</b>, nó còn nghe tiếng mở cửa. Hãy đi bộ sau vật cản để tránh lộ vị trí." },
      { title: "The TIU truy đuổi", text: "The TIU đi ngẫu nhiên và chạy đuổi người <b>gần nhất trong tầm nhìn</b>. Nếu một NPC ở gần nó hơn bạn, nó sẽ đổi mục tiêu. Sau trận, nó tan biến trong <b>1 giờ game</b>. Bạn có thể cắt đuôi qua <b>2 cửa ở đêm 1–2, 3 cửa ở đêm 3</b>. Khi bị đuổi phải đến gần cửa, kể cả khi dùng bản đồ. Quay lại ngay không tính." },
      { title: "Tạm dừng và lưu", text: "Chạm <b>⏸ Tạm dừng</b> hoặc bấm <b>Esc</b> để lưu thủ công, mở cài đặt hoặc về menu. Trong Cài đặt có <b>Xuất / Nhập bản lưu</b> để chuyển thiết bị. Tiến trình tự lưu; đầu đêm mới tạo checkpoint để thử lại. Ở menu chính, chọn <b>Tiếp tục</b> để tải bản lưu." },
      { title: "Đêm và thứ hạng", text: "Chapter 1 có ba đêm loại trừ: kiếm ĐRL, sống sót và tránh đứng cuối bảng. Mua đồ sẽ tiêu ĐRL nhưng phần đã tiêu không bị tính là mất điểm khi đồng đội xét lòng trung thành." }
    ] },
    events: { name: "Sự cố & mini-game", icon: "⚠️", steps: [
      { sel: "#explorationBar", title: "Sự cố do The TIU gây ra", text: "Vị trí sự cố gần nhất hiện cạnh nút <b>Nhiệm vụ</b>. Mũi tên đỏ chỉ cửa cần đi qua hoặc nơi sửa trong phòng. Từ đêm 2, sự cố có thể lan sang phòng bên cạnh." },
      { sel: "#roomBanner", title: "Bắt đầu xử lý", text: "Đến gần biểu tượng sự cố trong phòng rồi bấm <b>E</b> hoặc <b>Tương tác</b>. Hoàn thành mini-game nhận ĐRL; thất bại mất cơ hội nhận thưởng." },
      { title: "Các dạng thử thách", text: "Tìm biểu tượng khác lạ hoặc quả bóng thật; đảo đèn cho khớp mẫu; nối hai đầu dây cùng màu; trả lời câu hỏi; gõ lại chuỗi mũi tên; hoặc sắp số theo thứ tự. Màn hình của từng thử thách luôn ghi luật và thời gian còn lại. Làm sai có thể kết thúc ngay." },
      { title: "Ưu tiên theo khoảng cách", text: "Phần thưởng sự cố tăng theo đêm. Ưu tiên sự cố gần, còn nhiều thời gian và đường đi an toàn; đừng cố chạy vòng xa khi thể lực thấp hoặc The TIU đang sát bên." },
      { title: "Mini-boss sau màn sương", text: "Xem bảng Nhiệm vụ để tìm điểm thử thách. Đến gần cổng Màn sương, nhấn E hoặc nút tương tác rồi chọn Bước vào màn sương. Mỗi trận có một mini-boss. Bạn có thể bỏ qua và quay lại sau. Thắng nhận ĐRL, EXP và linh kiện." },
      { title: "Bẫy và phục kích", text: "Bẫy gài đặt tại phòng hiện tại, tồn tại giới hạn thời gian và làm đối thủ bước vào mất HP, mất lượt đầu ở trận kế tiếp." }
    ] },
    social: { name: "NPC, đồng đội & nhiệm vụ", icon: "🤝", steps: [
      { sel: "#actionPane", title: "Gặp NPC", text: "<b>Wibu</b> ưu tiên đồ nhặt và né nguy hiểm. <b>Lính</b> dùng Bim bim của mình cứu người. <b>Trọng</b> tìm đối thủ mạnh. <b>Toby</b> chớp cơ hội khi đối phương yếu máu. NPC nhớ những lần bạn hợp tác hoặc đánh lén. Cá tính, ký ức và hoạt động hiện trong menu NPC và Nhật ký. Đến gần bấm <b>E</b> để tương tác. Khiêu chiến thường chỉ một lần mỗi đêm. Nếu NPC đang sửa sự cố, menu có nút riêng <b>Đánh lén</b>, kể cả bạn đã khiêu chiến họ trước đó." },
      { sel: "#roomBanner", title: "Tranh chấp và úp sọt", text: "NPC đang sửa sự cố có biểu tượng <b>🔧</b>. Chọn <b>Đánh lén</b> khiến họ mất <b>25% HP hiện tại</b> và giảm <b>25% Công/Thủ trong 2 lượt đầu</b>; hoặc cùng sửa để chia thưởng. Hai NPC giao chiến có dấu <b>⚔</b>: đến gần chọn <b>Úp sọt cả hai</b>. Họ giữ nguyên tài nguyên đang có và cùng đánh bạn. Trận NPC đang dở vẫn tiếp tục sau tải lại." },
      { title: "Nói chuyện và Tin tưởng", text: "Phản hồi tích cực có thể tăng <b>1 Tin tưởng</b> ngay từ cuộc trò chuyện đầu. Mỗi cuộc chỉ cộng một lần. Tin tưởng tối đa 3 điểm. Đạt <b>1 điểm</b> có thể chọn <b>Nhiệm vụ riêng</b> khi gặp NPC. Đạt <b>2 điểm</b> có thể mời vào đội. <b>Thắng khiêu chiến thường giảm 1 Tin tưởng</b>, thấp nhất 0. Cam kết trong trận khiêu chiến không cộng bù điểm. Trận đấu tiêu thời gian và giữ HP còn lại cho trận sau." },
      { sel: "#hiddenStatsBtn", title: "Theo dõi quan hệ", text: "Bấm <b>⋮</b> để xem Tin tưởng, thông tin đã dò và vị trí NPC đã được khám phá. Máy quay soi cũng có thể thu thập Class, cấp và vị trí đối thủ." },
      { title: "Đi cùng đồng đội", text: "Đồng đội có dấu <b>◆</b> và sẽ theo bạn qua các phòng. Dừng ở chỗ trống, nhấn <b>E</b> hoặc chạm <b>Tương tác</b> để nói chuyện hay báo cáo nhiệm vụ. Nếu xác nhận <b>Phản bội</b>, đồng đội rời nhóm và đối đầu với bạn khi chỉ còn một nửa HP hiện tại." },
      { title: "Chia thưởng và lòng trung thành", text: "Khi cùng thắng trận, hai người chia đôi <b>ĐRL, ĐRL vấy bẩn và EXP</b>. Bạn giữ điểm lẻ, linh kiện và vật phẩm. Đồng đội có thể rời đi nếu bạn kiếm quá ít ĐRL. Đồng đội Gắn bó sẽ ở lại." },
      { title: "Nhiệm vụ riêng", text: "Khi đạt <b>1 điểm Tin tưởng</b>, gặp NPC và chọn <b>Nhiệm vụ riêng</b> để nhận nhiệm vụ. Mở <b>Nhật ký (Q)</b> để xem tiến độ. Gặp người giao nhiệm vụ để báo cáo từng bước. Nếu họ đã vào đội, chọn tên họ trong Nhật ký. Bạn vẫn giữ tiến độ khi Tin tưởng giảm. Hoàn thành cả chuỗi để nhận vật phẩm và Gắn bó." },
      { title: "Đội hình và AI", text: "Đồng đội tự chọn hành động trong trận; bạn điều khiển người chơi. Họ có thể hồi máu, hỗ trợ hoặc gây sát thương tùy Class. HP của họ cũng cần được quản lý giữa các trận." }
    ] },
    battle: { name: "Chiến đấu từ cơ bản đến nâng cao", icon: "⚔️", steps: [
      { sel: "#pkAllyInfo", title: "Đọc thẻ chiến đấu", text: "<b>HP</b> là máu, <b>TL</b> là thể lực dùng kỹ năng, <b>Nộ</b> tích khi tấn công hoặc chịu đòn. Khi Nộ đầy và đạt cấp yêu cầu, bạn có thể dùng Ultimate." },
      { sel: "#pkEnemySprites .duelCard", title: "Theo dõi đối thủ", text: "Thẻ địch hiển thị HP, Nộ, trạng thái, hệ đã khám phá và ý định lượt này. Máy quay soi cung cấp thêm thông tin. AUTO ưu tiên Ultimate, kỹ năng cấp cao đến thấp rồi đánh thường. Ultimate ở 70% và bỏ QTE phòng thủ. Cài đặt có thêm AUTO chiến thuật. Cả hai đều để bạn tự dùng đồ và chọn hội thoại." },
      { sel: "#pkMenu", title: "Lệnh mỗi lượt", text: "Chọn lệnh bằng nút, mũi tên + Enter hoặc phím số. <b>Tấn công</b> tạo Nộ và hồi một ít TL; <b>Kỹ năng</b> tốn TL, có hồi chiêu; <b>Phòng thủ</b> giảm sát thương và hồi TL; vật phẩm có hiệu ứng riêng. <b>Đầu hàng (6)</b> cho xem số ĐRL sẽ mất. Nhấn Esc để hủy." },
      { title: "Xem trước kỹ năng", text: "Rê chuột, dùng phím mũi tên hoặc <b>nhấn giữ</b> một lệnh để xem sát thương và hồi máu dự kiến. Khi dùng cảm ứng, chạm nhanh để ra đòn. Số liệu dựa trên trạng thái hiện tại của từng mục tiêu và có thể đổi nếu đối thủ hành động trước." },
      { title: "Chọn mục tiêu và lượt đi", text: "Tốc độ quyết định thứ tự hành động. Kỹ năng có thể đánh một mục tiêu, nhiều mục tiêu hoặc hỗ trợ đồng đội. Một số kẻ địch bị khiêu khích, tàng hình hoặc được triệu hồi nên lựa chọn mục tiêu hợp lệ sẽ thay đổi." },
      { sel: "#pkTextBox", title: "Hệ và điểm yếu", text: "Đòn trúng điểm yếu gây thêm sát thương; đòn bị kháng gây ít hơn. Điểm yếu: <b>Chém → Pháp sư</b>, <b>Lôi → Đấu sĩ</b>, <b>Băng → Sát thủ</b>, <b>Độc → Triệu hồi</b>, <b>Hỏa → Hộ tế</b>, <b>Hư Không → The TIU</b>. Thử đòn để khám phá hệ; thông tin đã biết được lưu lại." },
      { title: "Nhịp tấn công riêng", text: "Trong trận thường: Đấu sĩ thủ rồi phản công hoặc Trọng kích chậm; Sát thủ nối đòn cùng mục tiêu; Pháp sư đặt ấn rồi kích nổ; Hộ tế hấp thu để hồi HP; Triệu hồi dùng Hiệp kích khi đã có vật triệu hồi. Các đòn riêng tốn TL. Secret boss và đêm cuối giữ luật chiến đấu cũ." },
      { title: "Hội thoại giữa trận", text: "Mở tab <b>NÓI CHUYỆN</b> khi muốn đối thoại; bạn có thể tiếp tục chiến đấu mà không nói. Hội thoại mở từ lượt 2 hoặc khi địch còn tối đa 50% HP, tối đa hai đối thủ mỗi trận. Nói chuyện không tốn lượt. Khiêu khích tăng Công nhưng giảm Thủ của địch; chỉ ra sơ hở có lợi khi đã biết hệ. <b>Trận khiêu chiến không thưởng Tin tưởng từ cam kết</b>; thắng vẫn giảm 1 điểm. Đánh lén không có cam kết đấu công bằng." },
      { title: "QTE cho Ultimate", text: "Ultimate mở chuỗi mũi tên. Bấm hướng đúng lúc con trỏ nằm trong vùng sáng để tăng hiệu quả; sai dưới ngưỡng chính xác có thể làm chiêu thất bại. Bấm Q hoặc nút bỏ QTE để chắc chắn thi triển ở 70% hiệu lực. Trận thường có nhịp QTE riêng theo Class; đúng hướng ngoài vùng sáng chỉ được nửa điểm. Đòn giả phòng thủ báo trước và cấp lại thời gian khi đổi hướng." },
      { title: "Hiệu ứng và khống chế", text: "Cháy, Độc, Đóng băng, Tê liệt và choáng gây sát thương hoặc hạn chế lượt. Buff/debuff có số lượt; Thuốc giải xóa một số hiệu ứng xấu. Độc có thể cộng dồn, còn đóng băng làm mục tiêu chịu thêm sát thương." },
      { title: "Phòng thủ đúng nhịp", text: "Phòng thủ giảm sát thương nhận vào. Khi đỡ đúng Ultimate, sát thương giảm mạnh hơn và bạn nhận thêm Nộ. Nếu có mảnh <b>Spell Breaker</b>, bạn được QTE phản đòn Ultimate của địch; trong trận cuối, né đòn bằng QTE giúp giảm hoặc tránh sát thương." },
      { sel: "#pkTurn", title: "Tài nguyên và hồi chiêu", text: "Đừng dùng hết TL ngay đầu trận. Đánh thường hoặc phòng thủ để hồi, theo dõi số lượt hồi chiêu. Canh Ultimate khi có thể kết liễu hoặc xoay chuyển trận; vật phẩm Nước tăng lực cho thêm Nộ và tốc độ." },
      { title: "Kết quả trận", text: "HP còn lại được lưu sang trận kế tiếp; người thua còn tối thiểu 1 HP. Đánh bại đối thủ cho EXP và có thể cướp ĐRL, linh kiện hoặc Mảnh La Peace. Thua trận có thể mất một phần ĐRL." }
    ] },
    growth: { name: "Class & lên cấp", icon: "⭐", steps: [
      { title: "Class quyết định lối chơi", text: "Đầu hành trình, chọn một trong năm lá bài Class gồm Đấu Sĩ, Sát Thủ, Pháp Sư, Dược Sư và Triệu Hồi Sư. Mở thẻ để đọc chỉ số, cách chiến đấu, kỹ năng và tương khắc. Ngẫu nhiên xoay các lá bài rồi mở một Class để xem. Chỉ khi xác nhận lựa chọn, hành trình mới bắt đầu." },
      { sel: "#hudMenuBtn", title: "EXP và cấp độ", text: "Hành trình mới bắt đầu <b>Lv1</b> cho mọi người. Cấp chỉ tăng nhờ EXP thật từ trận đấu và sự cố; thắng đối thủ mạnh cho nhiều EXP hơn. NPC không đổi cấp ngẫu nhiên hoặc tăng theo cấp của bạn. <b>⋯ → Nhân vật</b> xem tiến trình của bạn, <b>Q</b> xem dữ liệu NPC." },
      { title: "Ultimate thức tỉnh", text: "Khi đạt cấp thức tỉnh, Ultimate được tăng sức mạnh. Trang bị bổ trợ chỉ số; xem thông tin trong bảng Nhân vật." }
    ] },
    gear: { name: "Túi đồ, chế tạo & La Peace", icon: "🎒", steps: [
      { sel: "#bagBtn", title: "Túi đồ", text: "Mở bằng <b>B</b>. Túi hiển thị vật phẩm tiêu hao, linh kiện, trang bị và La Peace. Một số vật phẩm dùng ngoài trận, một số chỉ dùng trong chiến đấu; đọc mô tả trước khi dùng." },
      { title: "Nhặt vật phẩm và linh kiện", text: "Trong mỗi phòng có thể có đồ giấu. Đi quanh bản đồ, đến gần điểm nhặt và bấm <b>E</b>. Linh kiện dùng để chế tạo; một số món hồi HP, giải hiệu ứng, làm choáng, gây sát thương hoặc đặt bẫy." },
      { title: "Quầy Căn tin", text: "Quầy bán Bim Bim, Nước tăng lực và Thuốc giải bằng ĐRL. Mua đồ làm giảm số ĐRL đang giữ; cân nhắc giữ điểm để bảo vệ thứ hạng và lòng trung thành đồng đội." },
      { title: "Bàn chế tạo", text: "Ở Căn tin, mở Bàn chế tạo để biến linh kiện thành vật phẩm chiến đấu hoặc trang bị. Có ba ô trang bị: vũ khí, giáp, bùa. Trang bị chế xong tự mang vào và thay món cũ cùng ô." },
      { title: "La Peace", text: "Tìm ba loại Mảnh La Peace trước hạn 03:00. Mảnh chưa nhặt sẽ có thể rơi vào tay đối thủ; bạn có thể đánh bại họ để cướp lại. Theo dõi số mảnh ở túi, bản đồ và mục tiêu đêm." },
      { title: "Sức mạnh của từng mảnh", text: "<b>Spell Breaker</b> mở QTE phá Ultimate của địch; <b>Mana Transfer</b> hồi một phần Nộ sau Ultimate; <b>Die Twice</b> hồi sinh một lần trong trận. Mỗi mảnh chỉ có một và có thể bị đối thủ nắm giữ." },
      { title: "ĐRL vấy bẩn", text: "Hạ The TIU có thể nhận ĐRL vấy bẩn và mở vật phẩm đặc biệt ở Căn tin. Chúng rất mạnh nhưng cũng liên quan đến lựa chọn và kết thúc câu chuyện." }
    ] },
    story: { name: "Chương, lựa chọn & kết thúc", icon: "📖", steps: [
      { title: "Chapter 1: vòng loại", text: "Ba đêm đầu là giai đoạn loại trừ. Tăng ĐRL, sống sót và giữ đồng đội bên mình. Mỗi đêm có thể đổi biến cố, đường đi và cơ hội thu thập." },
      { title: "Chapter 2: chuẩn bị", text: "Sau vòng loại, bạn được hồi phục và bước vào đêm chuẩn bị trước đại chiến. Dùng thời gian để hồi máu, hoàn thiện trang bị, nhiệm vụ và đội hình." },
      { title: "Đại chiến và lựa chọn", text: "Trận cuối kiểm tra khả năng chiến đấu và né QTE. Tùy những gì bạn đã làm, có thể chọn đối đầu theo luật, dùng La Peace cùng đồng đội Gắn bó hoặc đi theo sức mạnh vấy bẩn." },
      { title: "Điều kiện kết thúc", text: "Xây dựng Gắn bó, thu thập đủ La Peace và hạ The TIU nhiều lần để mở các nhánh kết thúc khác nhau. Màn kết thúc cho biết còn bao nhiêu kết cục chưa khám phá." },
      { title: "New Game+", text: "Sau khi hoàn thành, New Game+ bắt đầu lại Lv1, giữ trang bị và di vật cùng phần thưởng theo kết thúc. Địch và The TIU mạnh hơn, đồng thời biến cố xuất hiện mọi đêm." }
    ] },
  };

  /* ------------------------------ ENGINE ĐÈN RỌI ------------------------------ */
  let active = null;            // { key, steps, i, prevPaused, shownAt }
  const snoozed = {};           // suppress tours whose overlay could not be shown
  let lastInputAt = 0;          // lần cuối người chơi bấm phím / chuột (để không bật hướng dẫn khi họ đang bấm liên tục để bỏ qua thoại)
  let idleSince = 0;
  const STEP_GUARD_MS = 700;    // sau khi một bước hiện ra, bỏ qua phím trong 0,7 giây để không bị "nhảy bước" do bấm nhanh
  let layer = null, spot = null, card = null;

  const CSS = "#tutLayer{display:none;position:fixed;left:0;top:0;right:0;bottom:0;z-index:150;}#tutLayer.on{display:block;}#tutShield{position:absolute;left:0;top:0;right:0;bottom:0;background:transparent;}#tutLayer.nospot #tutShield{background:rgba(0,0,0,.78);}"
    + "#tutSpot{position:fixed;border:2px solid #e2b65c;border-radius:6px;box-shadow:0 0 0 9999px rgba(0,0,0,.76),0 0 20px rgba(226,182,92,.65);transition:left .25s ease,top .25s ease,width .25s ease,height .25s ease;pointer-events:none;}"
    + "#tutCard{position:fixed;background:#14110d;color:#e8e0d0;border:1px solid #e2b65c;border-radius:6px;padding:14px 16px;box-shadow:0 8px 30px rgba(0,0,0,.7);font-size:15px;line-height:1.55;z-index:2;max-width:94vw;box-sizing:border-box;font-family:inherit;}"
    + "#tutTitle{font-size:20px;letter-spacing:1px;color:#e2b65c;margin-bottom:6px;font-weight:700;}#tutText b{color:#f3e2b3;}#tutFoot{display:flex;justify-content:space-between;align-items:center;margin-top:12px;gap:10px;}#tutCount{font-size:13px;color:#a89e8e;}#tutBtns{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;}"
    + "#tutBtns button{background:#241f18;color:#e8e0d0;border:1px solid #6b5a3a;padding:7px 12px;font-size:14px;cursor:pointer;font-family:inherit;}#tutBtns button.primary{border-color:#e2b65c;background:#3a2f1a;}"
    + "#tutToast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%) translateY(20px);background:#14110d;border:1px solid #e2b65c;color:#e8e0d0;padding:10px 16px;font-size:15px;border-radius:6px;opacity:0;pointer-events:none;transition:all .3s;z-index:160;max-width:92vw;text-align:center;}#tutToast.on{opacity:1;transform:translateX(-50%) translateY(0);}";
  function injectCss() {
    if (document.getElementById("tutStyle")) return;
    const st = document.createElement("style"); st.id = "tutStyle"; st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }
  /* Lớp hướng dẫn có thực sự đang phủ màn hình không? (nếu không -> hủy, tuyệt đối không chặn phím) */
  function layerWorks() {
    try { const cs = getComputedStyle(layer); return cs.position === "fixed" && cs.display !== "none"; } catch (e) { return false; }
  }
  function build() {
    injectCss();
    if (layer) return;
    layer = document.createElement("div"); layer.id = "tutLayer";
    layer.innerHTML = '<div id="tutShield"></div><div id="tutSpot"></div><div id="tutCard" role="dialog" aria-live="polite"><div id="tutTitle"></div><div id="tutText"></div><div id="tutFoot"><span id="tutCount"></span><span id="tutBtns"><button class="btn" id="tutSkip">Bỏ qua</button><button class="btn" id="tutBack">← Lùi</button><button class="btn primary" id="tutNext">Tiếp ▶</button></span></div></div>';
    document.body.appendChild(layer);
    spot = $("tutSpot"); card = $("tutCard");
    $("tutNext").onclick = next; $("tutBack").onclick = back; $("tutSkip").onclick = () => finish("never");
    $("tutSkip").textContent = "Bỏ qua (không hiện lại)";
  }
  function toast(msg) {
    injectCss();
    let el = $("tutToast");
    if (!el) { el = document.createElement("div"); el.id = "tutToast"; document.body.appendChild(el); }
    el.textContent = msg; el.classList.add("on");
    clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("on"), 4500);
  }
  function visible(el) { return !!el && el.getClientRects().length > 0 && !el.closest(".hidden"); }

  function place(step) {
    const el = step.sel ? document.querySelector(step.sel) : null;
    const W = window.innerWidth, H = window.innerHeight;
    card.style.left = card.style.top = card.style.right = card.style.bottom = card.style.transform = "";
    if (!visible(el)) {
      spot.style.display = "none"; layer.classList.add("nospot");
      card.style.left = "50%"; card.style.top = "50%"; card.style.transform = "translate(-50%,-50%)";
      return;
    }
    const r = el.getBoundingClientRect(), pad = 6;
    spot.style.display = "block"; layer.classList.remove("nospot");
    spot.style.left = (r.left - pad) + "px"; spot.style.top = (r.top - pad) + "px";
    spot.style.width = (r.width + pad * 2) + "px"; spot.style.height = (r.height + pad * 2) + "px";
    // đặt thẻ ở phía có nhiều chỗ nhất (trên / dưới / giữa)
    const cw = Math.min(380, W - 24), spaceBelow = H - r.bottom, spaceAbove = r.top;
    card.style.width = cw + "px";
    let left = Math.max(12, Math.min(W - cw - 12, r.left + r.width / 2 - cw / 2));
    card.style.left = left + "px";
    if (spaceBelow >= 190) card.style.top = Math.min(H - 190, r.bottom + 14) + "px";
    else if (spaceAbove >= 190) card.style.top = Math.max(12, r.top - 14 - card.offsetHeight) + "px";
    else { card.style.top = Math.max(12, (H - card.offsetHeight) / 2) + "px"; card.style.left = (r.left > W / 2 ? 12 : W - cw - 12) + "px"; }
  }
  function render() {
    const st = active.steps[active.i];
    $("tutTitle").textContent = st.title;
    $("tutText").innerHTML = st.text;
    $("tutCount").textContent = (active.i + 1) + " / " + active.steps.length;
    $("tutBack").style.visibility = active.i === 0 ? "hidden" : "visible";
    $("tutNext").textContent = active.i === active.steps.length - 1 ? "Xong ✓" : "Tiếp ▶";
    place(st); place(st);   // gọi 2 lần: lần 2 có chiều cao thật của thẻ
  }
  function start(key, force) {
    if (active) return false;
    const t = TOURS[key];
    if (!t || (!force && done()[key])) return false;
    build();
    active = { key: key, steps: t.steps, i: 0, shownAt: Date.now(), prevPaused: (typeof S !== "undefined" && S) ? !!S.paused : false };
    if (typeof S !== "undefined" && S && S.running && typeof isBattleActive === "function" && !isBattleActive()) S.paused = true;
    layer.classList.add("on");
    if (!layerWorks()) {   // hiển thị lỗi -> hủy ngay, trả lại trạng thái game, không đánh dấu đã xem
      layer.classList.remove("on");
      if (typeof S !== "undefined" && S && S.running) { S.paused = active.prevPaused; S.lastTick = performance.now(); }
      active = null; snoozed[key] = true;
      try { console.warn("[tutorial] Lớp hướng dẫn không hiển thị được — đã hủy."); } catch (e) { /* bỏ qua */ }
      return false;
    }
    render();
    // Showing a tour once is enough to suppress future automatic popups,
    // including after Escape, reload, or starting another journey.
    markDone(key);
    return true;
  }
  function next() { if (!active) return; if (active.i >= active.steps.length - 1) finish("done"); else { active.i++; active.shownAt = Date.now(); render(); } }
  function back() { if (active && active.i > 0) { active.i--; active.shownAt = Date.now(); render(); } }
  /* All dismissal paths remember the tour. Manual replay is always available. */
  function finish(mode) {
    if (!active) return;
    markDone(active.key);
    if (mode === "snooze") toast("Bấm H hoặc chọn ⋯ → Hướng dẫn để xem lại bất cứ lúc nào.");
    layer.classList.remove("on");
    if (typeof S !== "undefined" && S && S.running && typeof isBattleActive === "function" && !isBattleActive()) { S.paused = active.prevPaused; S.lastTick = performance.now(); }
    active = null;
    lastInputAt=Date.now();idleSince=0;
  }

  /* ------------------------------ MENU HƯỚNG DẪN (H) ------------------------------ */
  function openMenu() {
    if (active) finish("snooze");           // đang có hướng dẫn mở: đóng nó trước, rồi mở menu
    if (typeof showModal !== "function") return;
    const rows = Object.keys(TOURS).map((k) => `<div class="shopItem"><span>${TOURS[k].icon} <b>${TOURS[k].name}</b><br><span style="font-size:12px;color:var(--text-dim);">${TOURS[k].steps.length} bước${done()[k] ? " · đã xem" : ""}</span></span><button class="btn primary" data-tut="${k}">Xem</button></div>`).join("");
    try { showModal("❓ HƯỚNG DẪN", rows + `<p style="font-size:12px;color:var(--text-dim);margin-top:8px;">Bài Chiến đấu cần đang trong một trận để rọi đúng vào từng phần giao diện.</p>`, [
      { label: "Đặt lại tất cả (xem lại từ đầu)", onClick: () => { Object.keys(seen).forEach(k=>delete seen[k]); try { storage().removeItem(LS); } catch (e) { /* bỏ qua */ } Object.keys(snoozed).forEach((k) => delete snoozed[k]); idleSince = 0; openMenu(); } },
      { label: "Đóng", primary: true, onClick: () => closeModal() }]); } catch (e) { toast("Không mở được menu hướng dẫn: " + (e && e.message)); try { console.error(e); } catch (x) { /* bỏ qua */ } return; }
    document.querySelectorAll("#mgBody [data-tut]").forEach((b) => {
      b.onclick = () => { const k = b.getAttribute("data-tut"); delete snoozed[k]; closeModal(); setTimeout(() => start(k, true), 60); };
    });
  }

  /* ------------------------------ TỰ BẬT ĐÚNG LÚC ------------------------------ */
  function idle() {
    return typeof S !== "undefined" && S && S.running && !S.paused && !active &&
      window.TiuGame && window.TiuGame.canExplore();
  }
  function poll() {
    if (active) { if (layer && !layerWorks()) finish("snooze"); return; }
    if (typeof S === "undefined" || !S || S.chapter !== 1 || S.night !== 1 || S.ng || S.hasMetTiu || S.tiuChase?.active) return;
    const d = done();
    if(document.hidden)return;
    const calm = Date.now() - lastInputAt > 5000;
    if (!idle()) idleSince = 0; else if (!idleSince) idleSince = Date.now();
    const settled = idleSince && Date.now() - idleSince > 1500 && calm;
    // Trận đầu tiên: khi menu lệnh đã hiện
    if (typeof isBattleActive === "function" && isBattleActive()) {
      const m = $("pkMenu");
      if (!d.battle && !snoozed.battle && calm && m && m.children.length > 0) start("battle");
      return;
    }
    if (!idle() || !settled) return;
    // Khi khám phá, mục tiêu và nhãn tương tác hướng dẫn trực tiếp. H vẫn mở đủ các bài.
    if (!d.growth && !snoozed.growth && RPG.getState && RPG.getState() && RPG.player().level >= 3) start("growth");
  }

  function mount() {
    const hb = $("helpBtn");
    if (hb) { hb.onclick = openMenu; setInterval(() => hb.classList.toggle("pulse", !done().basic), 1000); }
    window.addEventListener("keydown", (e) => {
      const t = e.target; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      const k = (e.key || "").toLowerCase();
      if (active) {
        e.preventDefault(); e.stopImmediatePropagation();
        if (k === "escape" && !e.repeat) { finish("snooze"); return; }
        if (e.repeat || Date.now() - active.shownAt < STEP_GUARD_MS) return;   // đang bấm dồn để bỏ qua thoại -> không nhảy bước
        if (k === "h") { finish("snooze"); openMenu(); }
        else if (k === "enter" || k === "arrowright" || k === " ") next();
        else if (k === "arrowleft") back();
        else if (k === "escape") finish("snooze");
        return;
      }
      if (k === "h" && !e.ctrlKey && !e.metaKey && !e.altKey && typeof S !== "undefined" && S && S.running && typeof isBlockingOverlayOpen === "function" && !isBlockingOverlayOpen() && !(typeof isBattleActive === "function" && isBattleActive())) {
        e.preventDefault(); e.stopImmediatePropagation(); openMenu();
      }
    }, true);
    window.addEventListener("keydown", () => { lastInputAt = Date.now(); }, true);
    window.addEventListener("mousedown", () => { lastInputAt = Date.now(); }, true);
    window.addEventListener("pointerdown", () => { lastInputAt = Date.now(); }, true);
    window.addEventListener("pointermove", e => { if(e.buttons)lastInputAt=Date.now(); }, true);
    window.addEventListener("resize", () => { if (active) render(); });
    setInterval(poll, 800);
  }
  window.TiuTutorial = { start: start, openMenu: openMenu, isActive: () => !!active };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
