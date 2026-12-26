import { allLessons } from "./course";
import { lessonSchema, type LessonContent } from "./schema";
import u1 from "./units/1.json";
import u2 from "./units/2.json";
import u3 from "./units/3.json";
import u4 from "./units/4.json";
import u5 from "./units/5.json";
import u6 from "./units/6.json";
import u7 from "./units/7.json";
import u8 from "./units/8.json";

// Chỉ import file này từ server component để zod không vào bundle trình duyệt.
export const lessonContents: Record<string, LessonContent> = Object.fromEntries(
  [u1, u2, u3, u4, u5, u6, u7, u8].flat().map((raw) => {
    const lesson = lessonSchema.parse(raw);
    return [lesson.id, lesson];
  }),
);

for (const { id } of allLessons) if (!lessonContents[id]) throw new Error(`Thiếu nội dung cho bài ${id}`);
