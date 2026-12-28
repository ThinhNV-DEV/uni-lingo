/** Phím đang giữ. Phím nhấn rồi thả ngay trong một khung hình vẫn được tính cho khung hình đó. */
export class PressedKeys {
  private held = new Set<string>();
  private fresh = new Set<string>();

  press(code: string) {
    if (!this.held.has(code)) this.fresh.add(code);
    this.held.add(code);
  }
  release(code: string) {
    this.held.delete(code);
  }
  /** Các phím của khung hình sắp chạy. */
  take(): string[] {
    const keys = [...new Set([...this.held, ...this.fresh])];
    this.fresh.clear();
    return keys;
  }
  clear() {
    this.held.clear();
    this.fresh.clear();
  }
}
