import { READY_LESSONS } from "./course";
import { lessonSchema, type LessonContent } from "./schema";
import lesson11 from "./lessons/1-1.json";

// Chỉ import file này từ server component để zod không vào bundle trình duyệt.
export const lessonContents: Record<string, LessonContent> = Object.fromEntries(
  [lesson11].map((raw) => {
    const lesson = lessonSchema.parse(raw);
    return [lesson.id, lesson];
  }),
);

for (const id of READY_LESSONS) if (!lessonContents[id]) throw new Error(`Thiếu nội dung cho bài ${id}`);
