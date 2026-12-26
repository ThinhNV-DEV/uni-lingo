# UniLingo

Web app học làm game Unity bằng tiếng Việt: bài học ngắn kiểu trò chơi, và xưởng viết C# thật chạy ngay trong trình duyệt.

## Chạy

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # xuất web tĩnh ra out/
npm test           # có cả test chạy C# thật qua WebAssembly
npm run lint && npm run typecheck
```

## Đưa lên Vercel

1. Vào https://vercel.com/new, đăng nhập bằng GitHub và Import repo `uni-lingo`. Nếu không thấy repo, cấp quyền cho Vercel GitHub App.
2. Giữ nguyên mọi cài đặt (đã có trong `vercel.json`), không cần biến môi trường, nhấn Deploy.
3. Vào Settings > Environments > Production > Branch Tracking, đổi thành `develop` rồi Save.

Từ đó mỗi lần push lên `develop` là trang chính tự cập nhật, các nhánh khác có link xem trước riêng.

## Thêm bài học

1. Mỗi chặng là một file `src/content/units/<chặng>.json` gồm 5 bài: `intro` là thẻ giảng (bài boss để trống), `questions` là câu hỏi. Định dạng ở `src/content/schema.ts`.
2. Tên bài và thứ tự chặng nằm trong `src/content/course.ts`; test sẽ báo nếu thiếu nội dung hoặc code trong bài sai cú pháp.
3. Chạy `npm test` để kiểm tra đáp án và id.

Thử thách code nằm trong `src/content/challenges.ts`.

## C# chạy trong trình duyệt thế nào

- `csharp/UnityShim`: bản mô phỏng một phần API Unity (Transform, Rigidbody, Collider, Keyboard, vòng đời MonoBehaviour).
- `csharp/Runner`: dùng Roslyn để biên dịch code người học và chạy từng frame. Mỗi vòng lặp được chèn bộ chặn chạy vô hạn.
- `public/csharp`: bản build WebAssembly và Web Worker. Bản build được commit để chạy app không cần cài .NET.
- Three.js vẽ lại cảnh từ snapshot mỗi frame.

Sau khi sửa `csharp/`, cài .NET SDK 10 rồi chạy `npm run build:csharp`.

### Giới hạn hiện tại

- Vật lý chỉ là hộp thẳng trục: vật xoay và hình cầu vẫn va chạm như hộp, chưa có ma sát hay độ nảy.
- Chưa có Coroutine, Instantiate, Raycast, object cha con.
- Code người học chạy với quyền của trang web. Trước khi cho chạy code do người khác chia sẻ, cần tách sang một origin riêng.
