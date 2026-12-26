/** Xáo trộn cố định theo seed, để HTML dựng sẵn và trình duyệt cho cùng thứ tự. */
export function shuffle<T>(items: readonly T[], seed: string): T[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9;
    const j = ((h ^ (h >>> 13)) >>> 0) % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  // Bài sắp xếp mà ra đúng thứ tự gốc thì mất ý nghĩa
  if (result.length > 1 && result.every((v, i) => v === items[i])) result.push(result.shift()!);
  return result;
}
