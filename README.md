# TFT Meta Lab · Mùa 19 Nhạc Hội Muôn Màu

Cơ sở dữ liệu Đấu Trường Chân Lý cho mùa 19. Bản [live](database/set-19/live/manifest.json) ghi bản vá, thời điểm nguồn cập nhật và số mẫu. Bản [PBE](database/set-19/pbe/manifest.json) được lưu riêng để đối chiếu.

| Bảng live | Nội dung |
| --- | --- |
| [Đội hình](database/set-19/live/compositions.json) | Cụm MetaTFT, số mẫu, hạng 1–8, hạng trung bình, top 4, số lượt trên mỗi lobby, mốc lên cấp và bộ đồ. |
| [Thống kê tướng](database/set-19/live/unit-stats.json) | Phân phối hạng theo số đồ đang mang, hạng trung bình, top 4 và danh sách đồ hay dùng trên tướng. |
| [Thống kê trang bị](database/set-19/live/item-stats.json) | Số lượt ghi nhận, hạng trung bình, top 4 và tướng thường cầm mỗi món. |
| [Đội hình TFT Academy](database/set-19/live/academy-guides.json) | Tướng cầm đồ, bàn đầu và cuối, đội hình cấp cao, gợi ý lõi và đường dẫn đến các giai đoạn trong guide gốc. |
| [Cách triển khai tiếng Việt](database/set-19/playbooks.vi.json) | Sáu hướng vào bài với tướng cần bắt, đồ giữ hộ, điều kiện roll và đường chuyển đội hình ở giai đoạn 2–4. |
| [Tướng](database/set-19/live/champions.json), [đồ](database/set-19/live/items.json), [lõi](database/set-19/live/augments.json) | Danh mục tiếng Việt với tộc hệ, điều kiện mở khóa, công thức và mã ảnh khi nguồn cung cấp. |

[Guide giữ máu đầu game](database/set-19/early-game.md) có thêm ví dụ form cấp 4–6 và cách chuyển bài.

## Cập nhật và tra cứu

Ứng dụng và công cụ gợi ý mặc định dùng MetaTFT Live. Lệnh đồng bộ live cập nhật cả [dữ liệu khởi động](data/initial.json) và các bảng xếp hạng từ cùng một lần lấy số liệu. Thời điểm của từng nguồn được ghi riêng. Có thể chọn PBE để đối chiếu. Các bảng trong thư mục PBE cập nhật riêng bằng `npm run db:sync -- pbe`.

Cần Node.js 22 trở lên. Lệnh đồng bộ gọi nguồn tại thời điểm chạy. [GitHub Actions](.github/workflows/tft-live.yml) có lịch mỗi giờ và hỗ trợ chạy thủ công. Giờ chạy thực tế phụ thuộc GitHub, số liệu thay đổi theo nhịp cập nhật của nguồn.

```bash
npm run db:sync -- live
npm run db:find -- unit-stats Vayne
npm run db:find -- item-stats "vo cuc kiem"
npm run db:find -- academy-guides Vayne
npm run db:find -- compositions Rock pbe
```

Thống kê tướng và đồ dùng hàng chờ xếp hạng 1100, yêu cầu cửa sổ ba ngày và xác minh bản vá trả về. Danh sách đồ hay dùng và tướng thường cầm đồ lấy từ một mẫu MetaTFT riêng, có mốc giờ và mẫu riêng trong manifest. Tần suất bản sao trang bị trên mỗi lượt quan sát có thể vượt 1 khi một bàn dùng nhiều bản sao. Đội hình giữ mã cụm và số mẫu của nguồn. Guide Academy phản ánh bản biên tập của nguồn, còn lời hướng dẫn tiếng Việt được soạn riêng cho từng bài có `playbookVi`.

Manifest ghi `catalogChannel` để phân biệt danh mục Việt có nhãn PBE từ nguồn với thống kê xếp hạng của bản live. Có thể nối bảng tướng, đồ và hướng dẫn bằng mã game. `catalogMatch` cho biết mã thống kê có khớp danh mục hiện có hay không. Bộ đồng bộ giới hạn ở mùa 19 và báo lỗi nếu nguồn đổi mùa hoặc dữ liệu thống kê lệch bản vá.

[MetaTFT](https://www.metatft.com/comps) · [TFT Academy](https://tftacademy.com/tierlist/comps) · [Riot patch notes](https://teamfighttactics.leagueoflegends.com/en-us/news/game-updates/)
