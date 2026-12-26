import { z } from "zod";

const base = {
  id: z.string().min(1),
  prompt: z.string().min(1),
  explain: z.string().min(1),
  code: z.string().optional(),
};

export const questionSchema = z.discriminatedUnion("type", [
  /** Chọn một đáp án. Có `code` thì thành dạng đoán kết quả. */
  z.object({ ...base, type: z.literal("choice"), options: z.array(z.string()).min(2).max(4), answer: z.string() }),
  z.object({ ...base, type: z.literal("match"), pairs: z.array(z.tuple([z.string(), z.string()])).min(3).max(5) }),
  /** `lines` viết theo đúng thứ tự, app tự xáo trộn. */
  z.object({ ...base, type: z.literal("order"), lines: z.array(z.string()).min(3) }),
  /** `code` chứa đúng một chỗ trống ký hiệu là ____ */
  z.object({ ...base, type: z.literal("blank"), code: z.string(), options: z.array(z.string()).min(2), answer: z.string() }),
  /** `answer` là số dòng sai, đếm từ 1. */
  z.object({ ...base, type: z.literal("bug"), code: z.string(), answer: z.number().int().positive() }),
]);

export const lessonSchema = z.object({ id: z.string(), questions: z.array(questionSchema).min(5) });

export type Question = z.infer<typeof questionSchema>;
export type LessonContent = z.infer<typeof lessonSchema>;
