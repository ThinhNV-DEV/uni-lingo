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

## Bật đăng nhập, lưu tiến độ và game

Chưa nối Supabase thì app vẫn chạy bình thường, tiến độ chỉ lưu trong trình duyệt.

1. Vào https://vercel.com/marketplace/supabase, nhấn Install, chọn gói miễn phí và nối với project `uni-lingo`. Vercel tự điền các biến môi trường.
2. Mở project trong Supabase, vào SQL Editor, dán toàn bộ `supabase/schema.sql` rồi nhấn Run.
3. Authentication > URL Configuration: đặt Site URL là địa chỉ trang, thêm `<địa chỉ trang>/account` vào Redirect URLs.
4. Authentication > Sign In / Providers > Email: tắt Confirm email. Máy chủ email có sẵn của Supabase chỉ gửi cho thành viên dự án, muốn bật xác nhận và quên mật khẩu thì cài SMTP riêng.
5. Trong Vercel, mở Deployments và Redeploy bản mới nhất, vì khóa được ghi vào trang lúc build.

Muốn có nút Google hoặc GitHub thì bật ở Sign In / Providers, app tự hiện nút.

Chạy trên máy: đặt `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` trong `.env.local`. Không bao giờ đặt `SUPABASE_SECRET_KEY` dưới tên bắt đầu bằng `NEXT_PUBLIC_`.

Mỗi người có một dòng trong bảng `progress` và chỉ đọc, ghi được dòng của mình. Cách gộp khi học trên nhiều máy nằm ở `src/lib/merge.ts`.

Game tự làm nằm trong bảng `games`, mỗi game một dòng, tối đa 100 game mỗi người. Hai máy cùng sửa một game thì giữ cả hai bản (`src/lib/games-sync.ts`). Mỗi lần `supabase/schema.sql` có thêm bảng, chạy lại cả file trong SQL Editor.

## Thêm bài học

1. Mỗi chặng là một file `src/content/units/<chặng>.json` gồm 5 bài: `intro` là thẻ giảng (bài boss để trống), `questions` là câu hỏi. Định dạng ở `src/content/schema.ts`.
2. Tên bài và thứ tự chặng nằm trong `src/content/course.ts`; test sẽ báo nếu thiếu nội dung hoặc code trong bài sai cú pháp.
3. Chạy `npm test` để kiểm tra đáp án và id.

Thử thách code nằm trong `src/content/challenges.ts`.

## C# chạy trong trình duyệt thế nào

- `csharp/UnityShim`: bản mô phỏng một phần API Unity (Transform, Rigidbody, Collider, Keyboard, vòng đời MonoBehaviour).
- `csharp/UnityShim/Solver.cs`: nối các component vật lý với [Jitter2](https://github.com/notgiven688/jitterphysics2) (giấy phép MIT): xoay, nảy, ma sát, lăn, Raycast.
- `csharp/Runner`: dùng Roslyn để biên dịch code người học và chạy từng frame. Mỗi vòng lặp được chèn bộ chặn chạy vô hạn.
- `public/csharp`: bản build WebAssembly và Web Worker. Bản build được commit để chạy app không cần cài .NET.
- Three.js vẽ lại cảnh từ snapshot mỗi frame.
- `csharp/Runner/Inspector.cs`: đọc và ghi các ô Inspector trên object thật, theo đúng luật của Unity (trường public hoặc có `[SerializeField]`).
- `src/components/workshop`: giao diện Editor gồm Hierarchy, Project, Inspector, Scene, Game và Console.
- `src/components/workshop/unity-icon.tsx`, `public/unity-icons.png`: icon của Unity Editor, thuộc bản quyền Unity Technologies, lấy từ [halak/unity-editor-icons](https://github.com/halak/unity-editor-icons). Muốn thay bộ icon khác thì chỉ sửa hai file này.
- `src/lib/scene-doc.ts`, `src/lib/games.ts`: cảnh đang soạn và các game tự làm, lưu trong localStorage và theo tài khoản nếu có đăng nhập.

Sau khi sửa `csharp/`, cài .NET SDK 10 rồi chạy `npm run build:csharp`.

### Giới hạn hiện tại

- Vật lý chỉ là hộp thẳng trục: vật xoay và hình cầu vẫn va chạm như hộp, chưa có ma sát hay độ nảy.
- Chưa có Coroutine, Instantiate, Raycast, object cha con.
- Code người học chạy với quyền của trang web. Trước khi cho chạy code do người khác chia sẻ, cần tách sang một origin riêng.
