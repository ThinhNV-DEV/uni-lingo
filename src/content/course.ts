export type Lesson = { id: string; title: string; unit: number; index: number; minutes: number; boss: boolean };
export type Unit = { number: number; title: string; summary: string; world: string; color: string; lessons: Lesson[] };

const outline: [title: string, world: string, color: string, summary: string, lessons: string[]][] = [
  ["Làm quen với Unity", "Đảo Khởi Đầu", "#6c5ce7", "Biết các cửa sổ của Editor và dựng cảnh đầu tiên.",
    ["Scene và GameObject", "Di chuyển trong Scene view", "Transform: vị trí, xoay, tỉ lệ", "Component và Prefab", "Đấu boss: Xếp một màn chơi"]],
  ["C# cơ bản", "Rừng Ký Tự", "#0984e3", "Biến, điều kiện, vòng lặp, hàm và class.",
    ["Biến và kiểu dữ liệu", "Điều kiện if / else", "Vòng lặp for và while", "Hàm và tham số", "Đấu boss: Máy đếm điểm"]],
  ["Script trong Unity", "Thung Lũng Chuyển Động", "#00a383", "Điều khiển GameObject bằng code của chính bạn.",
    ["MonoBehaviour, Start và Update", "Di chuyển với Time.deltaTime", "Đọc bàn phím bằng Input System", "GetComponent và SerializeField", "Đấu boss: Điều khiển nhân vật"]],
  ["Vật lý", "Núi Trọng Lực", "#e17055", "Rơi, va chạm, nhặt đồ và dò tia.",
    ["Rigidbody và trọng lực", "Collider và va chạm", "Trigger để nhặt đồ", "Raycast", "Đấu boss: Nhặt xu, né vật cản"]],
  ["Game 2D", "Vương Quốc Pixel", "#e84393", "Sprite, tilemap, animation và camera.",
    ["Sprite và thứ tự vẽ", "Tilemap", "Animation và Animator", "Camera theo nhân vật", "Đấu boss: Platformer"]],
  ["UI và âm thanh", "Thành Phố Nút Bấm", "#d9820f", "Menu, thanh máu, điểm số và tiếng động.",
    ["Canvas và RectTransform", "Nút bấm và sự kiện", "HUD: điểm và máu", "AudioSource và AudioClip", "Đấu boss: Game có menu"]],
  ["Hệ thống game", "Xưởng Cơ Khí", "#546e7a", "Tổ chức code cho một game thật.",
    ["Coroutine", "Event và UnityEvent", "ScriptableObject", "State machine và lưu game", "Đấu boss: Bắn quái theo đợt"]],
  ["Game 3D và phát hành", "Trạm Vũ Trụ", "#4834d4", "Ánh sáng, AI, tối ưu và đưa game tới người chơi.",
    ["URP, vật liệu và ánh sáng", "NavMesh và AI đuổi bắt", "Profiler và tối ưu", "Build cho web và điện thoại", "Đấu boss: Đồ án tốt nghiệp"]],
];

export const units: Unit[] = outline.map(([title, world, color, summary, lessons], u) => ({
  number: u + 1,
  title,
  world,
  color,
  summary,
  lessons: lessons.map((lesson, i) => {
    const id = `${u + 1}-${i + 1}`;
    return { id, title: lesson, unit: u + 1, index: i + 1, minutes: i === 4 ? 8 : 5, boss: i === 4 };
  }),
}));

export const allLessons = units.flatMap((u) => u.lessons);

export type LessonState = "done" | "open" | "locked";

/**
 * Bài mở khi bài liền trước đã xong. Trận boss luôn mở để ai biết rồi thì thi vượt:
 * thắng boss là mở chặng kế tiếp.
 */
export function lessonState(id: string, done: Record<string, number>): LessonState {
  if (done[id] !== undefined) return "done";
  const i = allLessons.findIndex((l) => l.id === id);
  return i === 0 || allLessons[i].boss || done[allLessons[i - 1].id] !== undefined ? "open" : "locked";
}

/** Bài nên học tiếp: bài mở đầu tiên sau bài xa nhất đã xong, hết thì quay lại bài còn sót. */
export function nextLesson(done: Record<string, number>): Lesson | undefined {
  const furthest = allLessons.findLastIndex((l) => done[l.id] !== undefined);
  return allLessons.slice(furthest + 1).find((l) => lessonState(l.id, done) === "open") ?? allLessons.find((l) => done[l.id] === undefined);
}
