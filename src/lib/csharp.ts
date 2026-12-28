export type Diagnostic = {
  id: string;
  severity: "error" | "warning";
  message: string;
  line: number;
  column: number;
  from: number;
  to: number;
};
export type SceneObject = {
  name: string;
  shape: "cube" | "sphere" | "empty" | "camera" | "light";
  tag?: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  color?: string;
  collider?: "solid" | "trigger";
  rigidbody?: boolean;
  /** Object được gắn script của người học. */
  script?: boolean;
};
type Vec3 = [number, number, number];
type Quat = [number, number, number, number];
export type SnapshotObject = {
  /** Số thứ tự tạo ra, bắt đầu từ 1: object thứ n trong cảnh gốc luôn có id n. */
  id: number;
  /** Đang bật (activeSelf). */
  active: boolean;
  /** Đang bật và có Renderer đang bật. */
  visible: boolean;
  name: string;
  tag: string;
  shape: string;
  position: Vec3;
  rotation: Quat;
  scale: Vec3;
  color: Quat;
};
export type FieldValue = number | boolean | string | number[];
export type Field = {
  name: string;
  kind: "float" | "int" | "bool" | "string" | "vector3" | "vector2" | "color" | "enum" | "object";
  value: FieldValue;
  /** Tên giá trị của enum, hoặc id các object gán được. */
  options?: (string | number)[];
  /** Kiểu cần gán, chỉ có ở kind "object". */
  type?: string;
  header?: string;
  range?: [number, number];
};
export type ComponentInfo = { type: string; script: boolean; enabled?: boolean; fields: Field[] };
/** Một ô đã sửa trong Inspector hoặc bằng công cụ của Scene. */
export type Edit = { id: number; component: string; field: string; value: FieldValue };
export type Snapshot = {
  time: number;
  objects: SnapshotObject[];
  camera?: { position: Vec3; rotation: Quat; fov: number; background: Quat };
  light?: { position: Vec3; rotation: Quat; color: Quat; intensity: number };
  inspected?: { id: number; components: ComponentInfo[] };
  logs: { level: "log" | "warning" | "error"; text: string }[];
  error?: { type: string; message: string };
};
export type RuntimeStatus = { state: "loading"; progress: number } | { state: "ready" } | { state: "failed" };

export class RuntimeHungError extends Error {}

type Pending = { resolve: (value: unknown) => void; reject: (error: Error) => void; timer?: number };

export class CsharpRuntime {
  private worker!: Worker;
  private pending = new Map<number, Pending>();
  private nextId = 1;
  private disposed = false;
  private readyPromise!: Promise<void>;

  constructor(private onStatus: (status: RuntimeStatus) => void) {
    this.spawn();
  }

  private spawn() {
    this.onStatus({ state: "loading", progress: 0 });
    const worker = new Worker("/csharp/worker.js", { type: "module" });
    this.worker = worker;
    this.readyPromise = new Promise((resolve, reject) => {
      const fail = () => {
        this.onStatus({ state: "failed" });
        reject(new Error("Không tải được máy chạy C#"));
      };
      worker.onerror = fail;
      worker.onmessage = ({ data }) => {
        if (worker !== this.worker || this.disposed) return;
        if (data.progress !== undefined) this.onStatus({ state: "loading", progress: Math.min(1, data.progress) });
        else if (data.ready) {
          this.onStatus({ state: "ready" });
          resolve();
        } else if (data.failed) fail();
        else {
          const p = this.pending.get(data.id);
          if (!p) return;
          this.pending.delete(data.id);
          window.clearTimeout(p.timer);
          if (data.error) {
            // Lỗi thoát ra khỏi C# (ví dụ tràn stack) làm hỏng runtime, phải tạo lại
            this.restart();
            p.reject(new RuntimeHungError(data.error));
          } else p.resolve(data.result);
        }
      };
    });
    this.readyPromise.catch(() => {});
  }

  private restart() {
    this.worker.terminate();
    for (const p of this.pending.values()) {
      window.clearTimeout(p.timer);
      p.reject(new RuntimeHungError("restarted"));
    }
    this.pending.clear();
    if (!this.disposed) this.spawn();
  }

  private async call<T>(method: string, args: unknown[], timeoutMs: number): Promise<T> {
    await this.readyPromise;
    return new Promise<T>((resolve, reject) => {
      const id = this.nextId++;
      const entry: Pending = { resolve: resolve as (v: unknown) => void, reject };
      entry.timer = window.setTimeout(() => {
        this.pending.delete(id);
        this.restart();
        reject(new RuntimeHungError(method));
      }, timeoutMs);
      this.pending.set(id, entry);
      this.worker.postMessage({ id, method, args });
    });
  }

  async compile(code: string) {
    const result = await this.call<{ ok: boolean; diagnostics: Diagnostic[] }>("Compile", [code], 30_000);
    // CS0649 "chưa từng được gán": Unity cũng ẩn vì biến có thể được gán trong Inspector
    return { ...result, diagnostics: result.diagnostics.filter((d) => d.id !== "CS0649") };
  }
  load(objects: SceneObject[], edits: Edit[] = [], inspect = 0) {
    return this.call<Snapshot>("Load", [JSON.stringify({ objects, edits, inspect })], 10_000);
  }
  inspect(id: number) {
    return this.call<Snapshot>("Inspect", [id], 5_000);
  }
  edit(edit: Edit) {
    return this.call<Snapshot>("Edit", [JSON.stringify(edit)], 5_000);
  }
  step(dt: number, keys: Iterable<string>) {
    return this.call<Snapshot>("Step", [dt, [...keys].join(",")], 5_000);
  }
  dispose() {
    this.disposed = true;
    this.restart();
  }
}

const COMPILE_HINTS: Record<string, string> = {
  CS1002: "Thiếu dấu chấm phẩy ; ở cuối câu lệnh.",
  CS1003: "Sai cú pháp: thiếu một ký hiệu ở đây.",
  CS1026: "Thiếu dấu đóng ngoặc tròn ).",
  CS1513: "Thiếu dấu đóng ngoặc nhọn }.",
  CS1514: "Thiếu dấu mở ngoặc nhọn {.",
  CS1022: "Thừa hoặc thiếu dấu ngoặc nhọn ở gần đây.",
  CS0103: "C# không biết tên này. Kiểm tra chính tả và chữ hoa, chữ thường.",
  CS0117: "Lớp này không có thành viên tên như vậy. Kiểm tra lại chính tả.",
  CS1061: "Đối tượng này không có hàm hay thuộc tính tên như vậy.",
  CS0246: "Không tìm thấy kiểu dữ liệu này. Có thể bạn gõ sai tên hoặc thiếu dòng using.",
  CS0664: "Số thập phân kiểu float cần chữ f ở cuối, ví dụ 5.5f.",
  CS0029: "Không thể đổi giá trị này sang kiểu dữ liệu cần dùng.",
  CS0266: "Cần ép kiểu tường minh, hoặc thêm chữ f sau số thập phân.",
  CS1612: "Không sửa trực tiếp position.x được. Hãy gán cả Vector3 mới, hoặc dùng transform.Translate.",
  CS0165: "Biến này được dùng khi chưa có giá trị.",
  CS7036: "Gọi hàm thiếu tham số.",
  CS1501: "Số lượng tham số truyền vào hàm không đúng.",
  CS1503: "Tham số truyền vào sai kiểu dữ liệu.",
  CS0428: "Bạn quên cặp ngoặc () khi gọi hàm.",
  CS0414: "Biến này được gán nhưng chưa dùng tới ở đâu.",
  CS0219: "Biến này được gán nhưng chưa dùng tới ở đâu.",
  CS0168: "Biến này được khai báo nhưng chưa dùng.",
  CS0201: "Dòng này chưa phải một câu lệnh hoàn chỉnh.",
};

export function explainDiagnostic(d: Pick<Diagnostic, "id" | "message">): string {
  if (d.id === "CS0103" && d.message.includes("'Input'"))
    return "Unity 6 dùng Input System mới: Keyboard.current.dKey.isPressed thay cho Input.GetKey.";
  return COMPILE_HINTS[d.id] ?? d.message;
}

const RUNTIME_HINTS: Record<string, string> = {
  InfiniteLoopException: "Vòng lặp chạy mãi không dừng. Kiểm tra điều kiện thoát của vòng lặp.",
  NullReferenceException: "Bạn đang dùng một thứ chưa tồn tại (null). GetComponent hoặc Find có tìm thấy gì không?",
  NoMonoBehaviour: "Script cần một class kế thừa MonoBehaviour thì mới gắn vào GameObject được.",
  IndexOutOfRangeException: "Bạn truy cập phần tử nằm ngoài mảng.",
  ArgumentOutOfRangeException: "Bạn truy cập phần tử nằm ngoài danh sách.",
  DivideByZeroException: "Không thể chia một số nguyên cho 0.",
};

export function explainRuntimeError(e: { type: string; message: string }): string {
  return RUNTIME_HINTS[e.type] ?? `${e.type}: ${e.message}`;
}
