# TFT Mùa 19 · Cơ sở dữ liệu Nhạc Hội Muôn Màu

Kho dữ liệu tiếng Việt cho mùa 19 của Đấu Trường Chân Lý. Mở từng bảng trên GitHub hoặc dùng lệnh tra cứu theo tên Việt, tên Anh hay ID.

[Guide def đầu game mùa 19](database/set-19/early-game.md) có bàn cấp 4–6, đồ ghép để giữ máu và đường chuyển sang các bài chính.

## Dữ liệu PBE

Bản nhập đầu tiên dùng danh mục build **19.1.0.6045507** và thống kê đội hình lúc **21:19, 30/11/2026 (giờ Việt Nam)**. Xem thời điểm và số bản ghi của bản hiện tại trong [manifest](database/set-19/pbe/manifest.json).

| Bảng | Dữ liệu |
| --- | --- |
| [Tướng](database/set-19/pbe/champions.json) | 94 tướng cửa hàng và 32 thực thể đặc biệt. Có giá, chỉ số, kỹ năng, tộc/hệ và điều kiện mở khóa khi nguồn cung cấp. |
| [Tộc và hệ](database/set-19/pbe/traits.json) | 50 mục, kèm mốc kích hoạt và ID tướng. |
| [Trang bị](database/set-19/pbe/items.json) | 159 mục trang bị và vật phẩm, kèm công thức ghép và ID Ấn. |
| [Lõi nâng cấp](database/set-19/pbe/augments.json) | 372 bản ghi, có tên Việt và Anh, bậc, vòng xuất hiện và tộc/hệ liên quan. Biến thể dùng chung mã game có ID bản ghi riêng. |
| [Kỳ ngộ](database/set-19/pbe/encounters.json) | 25 mục trong danh mục PBE. |
| [Đội hình](database/set-19/pbe/compositions.json) | 60 nhóm của MetaTFT, kèm phân phối hạng 1–8, tỷ lệ top 4, hạng trung bình, tần suất và bộ đồ có đủ mẫu. |

Tại thời điểm ghi nhận, nguồn live vẫn trả về **mùa 18**. Khi các nguồn live xác nhận mùa 19, lệnh đồng bộ sẽ ghi bảng tương ứng vào `database/set-19/live/`.

## Tra cứu và cập nhật

Dùng Node.js 22 trở lên. Mỗi bảng là một tệp JSON. `descriptionTemplate` và `statsTemplate` giữ thẻ biến số của nguồn. `values` lưu giá trị bảng số mà nguồn trả về. `iconKey` là khóa ảnh của nguồn.

```bash
npm run db:find -- champions Ezreal
npm run db:find -- items "bua xanh"
npm run db:find -- augments "tai xuong tri thuc"
npm run db:find -- compositions Heartsteel
npm run db:sync -- pbe
npm run db:sync -- live
```

Các tỷ lệ trong bảng đội hình dùng số từ 0 đến 1. `playsPerLobby` là số lượt chơi bài trên mỗi lobby tám người. MetaTFT có thể dùng cửa sổ lấy mẫu khác nhau cho nhóm đội hình và bộ đồ.

Danh mục và thống kê PBE đến từ MetaTFT. Lệnh nhập live đối chiếu build với thông báo Riot. Nguồn chính xác và thời điểm của từng lần nhập nằm trong `manifest.json`.

[Tổng quan mùa 19 của Riot](https://teamfighttactics.leagueoflegends.com/vi-vn/news/media/tft-set-19-prismatic-tour-overview/) · [MetaTFT PBE](https://www.metatft.com/pbe-comps) · [Dashboard và trợ lý TFT Meta Lab](database/dashboard.md)
