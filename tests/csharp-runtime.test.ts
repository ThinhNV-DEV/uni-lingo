import { beforeAll, describe, expect, it } from "vitest";
import { loadRunner, type Runner } from "./runner";

let runner: Runner;
beforeAll(async () => {
  runner = await loadRunner();
}, 60_000);

const cube = { name: "Cube", shape: "cube", position: [0, 0, 0], script: true };
const script = (body: string) =>
  `using UnityEngine;\nusing UnityEngine.InputSystem;\nusing System.Collections.Generic;\nusing System.Linq;\npublic class Test : MonoBehaviour\n{\n${body}\n}`;

const compile = (code: string) => JSON.parse(runner.Compile(code));
function start(body: string, objects: object[] = [cube]) {
  const result = compile(script(body));
  expect(result.diagnostics.filter((d: { severity: string }) => d.severity === "error")).toEqual([]);
  return JSON.parse(runner.Load(JSON.stringify({ objects })));
}
function run(frames: number, keys = "", dt = 0.02) {
  const logs: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- JSON từ runtime
  let last: any;
  for (let i = 0; i < frames; i++) {
    last = JSON.parse(runner.Step(dt, keys));
    logs.push(...last.logs.map((l: { text: string }) => l.text));
    if (last.error) break;
  }
  return { ...last, logs, get: (name: string) => last.objects.find((o: { name: string }) => o.name === name) };
}

describe("biên dịch", () => {
  it("báo đúng dòng khi thiếu dấu chấm phẩy", () => {
    const r = compile("using UnityEngine;\npublic class A : MonoBehaviour {\n  void Update() {\n    transform.Translate(0, 0, 1)\n  }\n}");
    expect(r.ok).toBe(false);
    expect(r.diagnostics[0]).toMatchObject({ id: "CS1002", line: 4 });
  });
  it("báo CS1612 khi gán transform.position.x như Unity thật", () => {
    const r = compile(script("void Update() { transform.position.x = 5; }"));
    expect(r.diagnostics[0].id).toBe("CS1612");
  });
  it("báo NoMonoBehaviour khi script không có component", () => {
    expect(compile("public class A {}").ok).toBe(true);
    expect(JSON.parse(runner.Load('{"objects":[]}')).error.type).toBe("NoMonoBehaviour");
  });
});

describe("vòng lặp game", () => {
  it("gọi hàm sự kiện đúng thứ tự", () => {
    start(["Awake", "OnEnable", "Start", "FixedUpdate", "Update", "LateUpdate"].map((m) => `void ${m}() { Debug.Log("${m}"); }`).join("\n"));
    expect(run(1).logs).toEqual(["Awake", "OnEnable", "Start", "FixedUpdate", "Update", "LateUpdate"]);
  });
  it.each([0.01, 0.02, 0.05])("Time.deltaTime cho cùng quãng đường ở dt=%s", (dt) => {
    start("public float speed = 5f; void Update() { transform.Translate(Vector3.right * speed * Time.deltaTime); }");
    expect(run(Math.round(1 / dt), "", dt).get("Cube").position[0]).toBeCloseTo(5, 2);
  });
  it("đọc phím giữ và phím vừa nhấn", () => {
    start("int n; void Update() { var k = Keyboard.current; if (k.dKey.isPressed) transform.position += Vector3.right; if (k.spaceKey.wasPressedThisFrame) Debug.Log(++n); }");
    const r = run(5, "KeyD,Space");
    expect(r.get("Cube").position[0]).toBeCloseTo(5);
    expect(r.logs).toEqual(["1"]);
  });
  it("xoay 90 độ quanh Y thì forward thành trục X", () => {
    start("void Start() { transform.Rotate(0, 90, 0); Debug.Log(transform.forward); Debug.Log(transform.eulerAngles); }");
    expect(run(1).logs).toEqual(["(1.00, 0.00, 0.00)", "(0.00, 90.00, 0.00)"]);
  });
  it("dùng được List và LINQ", () => {
    start('void Start() { var l = new List<int> { 3, 1, 2 }; l.Sort(); Debug.Log(string.Join("-", l.Where(x => x > 1).Select(x => x * 2))); }');
    expect(run(1).logs).toEqual(["4-6"]);
  });
  it("đổi màu qua Renderer", () => {
    start("void Start() { GetComponent<Renderer>().material.color = Color.red; }");
    expect(run(1).get("Cube").color).toEqual([1, 0, 0, 1]);
  });
});

describe("vật lý", () => {
  const ground = { name: "Ground", shape: "cube", tag: "Ground", position: [0, -0.5, 0], scale: [20, 1, 20], collider: "solid" };
  const player = { ...cube, position: [0, 3, 0], collider: "solid", rigidbody: true };
  it("rơi, đứng yên trên đất và chỉ báo va chạm một lần", () => {
    start('void OnCollisionEnter(Collision c) { if (c.gameObject.CompareTag("Ground")) Debug.Log("cham"); }', [ground, player]);
    const r = run(200);
    expect(r.get("Cube").position[1]).toBeCloseTo(0.5, 2);
    expect(r.logs).toEqual(["cham"]);
  });
  it("nhặt xu bằng trigger rồi Destroy", () => {
    start("void Start() { GetComponent<Rigidbody>().linearVelocity = Vector3.right * 5; } void OnTriggerEnter(Collider o) { Debug.Log(o.name); Destroy(o.gameObject); }", [
      ground, { ...player, position: [0, 0.51, 0] },
      { name: "Coin", shape: "sphere", position: [3, 0.5, 0], collider: "trigger" },
    ]);
    const r = run(100);
    expect(r.logs).toEqual(["Coin"]);
    expect(r.get("Coin")).toBeUndefined();
  });
  it("Translate vào tường thì bị đẩy ra", () => {
    start("void Update() { transform.Translate(Vector3.right * 4 * Time.deltaTime); }", [
      ground, { ...player, position: [0, 0.5, 0] },
      { name: "Wall", shape: "cube", position: [3, 1, 0], scale: [0.2, 2, 5], collider: "solid" },
    ]);
    const [x, y] = run(200).get("Cube").position;
    expect(x).toBeGreaterThan(2.3);
    expect(x).toBeLessThan(2.55);
    expect(y).toBeCloseTo(0.5, 1);
  });
  it("vật nhanh không xuyên tường mỏng", () => {
    start("void Start() { var rb = GetComponent<Rigidbody>(); rb.useGravity = false; rb.AddForce(Vector3.right * 200, ForceMode.Impulse); }", [
      player, { name: "Wall", shape: "cube", position: [5, 3, 0], scale: [0.1, 5, 5], collider: "solid" },
    ]);
    expect(run(30).get("Cube").position[0]).toBeLessThan(4.5);
  });
});

describe("lỗi lúc chạy", () => {
  it("báo NullReferenceException", () => {
    start("void Start() { GetComponent<Rigidbody>().mass = 2; }");
    expect(run(1).error.type).toBe("NullReferenceException");
  });
  it.each(["while (true) { }", "for (;;) ;", "do { } while (true);"])("chặn vòng lặp vô hạn: %s", (loop) => {
    start(`void Update() { ${loop} }`);
    expect(run(1).error.type).toBe("InfiniteLoopException");
  });
  it("vẫn chạy được sau khi gặp lỗi", () => {
    start("void Update() { transform.position += Vector3.up; }");
    expect(run(3).get("Cube").position[1]).toBeCloseTo(3);
  });
});

describe("Inspector", () => {
  const script = `using UnityEngine;
public enum Mode { Slow, Fast }
public class Probe : MonoBehaviour
{
    [Header("Di chuyển")] [Range(0, 10)] public float speed = 2.5f;
    [SerializeField] int lives = 3;
    int secret = 1;
    [HideInInspector] public int hidden;
    public static int shared;
    public Mode mode = Mode.Fast;
    public Transform target;
    void Update() { Debug.Log(speed + "/" + lives + "/" + mode + "/" + (target ? target.name : "-") + "/" + secret); }
}`;
  const scene = [{ name: "Main Camera", shape: "camera", position: [0, 6, -12] }, { name: "Box", shape: "cube", rigidbody: true, collider: "solid", script: true }, { name: "Goal", shape: "empty" }];
  type Info = { type: string; fields: { name: string; value: unknown; options?: unknown[]; header?: string; range?: number[] }[] };
  const load = (edits: object[] = []) => JSON.parse(runner.Load(JSON.stringify({ objects: scene, edits, inspect: 2 })));
  const probe = (s: { inspected: { components: Info[] } }) => s.inspected.components.find((c) => c.type === "Probe")!;

  it("liệt kê component và đúng những biến Unity sẽ hiện", () => {
    expect(JSON.parse(runner.Compile(script)).ok).toBe(true);
    const s = load();
    expect(s.inspected.components.map((c: Info) => c.type)).toEqual(["Transform", "MeshRenderer", "BoxCollider", "Rigidbody", "Probe"]);
    expect(probe(s).fields).toMatchObject([
      { name: "speed", value: 2.5, header: "Di chuyển", range: [0, 10] }, { name: "lives", value: 3 },
      { name: "mode", value: "Fast", options: ["Slow", "Fast"] }, { name: "target", value: 0, options: [1, 2, 3] },
    ]);
    expect(probe(s).fields).toHaveLength(4);
    expect(s.camera).toMatchObject({ position: [0, 6, -12], fov: 60 });
  });
  it("giá trị sửa trong Inspector thắng giá trị trong code, sửa lúc chạy có tác dụng ngay", () => {
    const at = (field: string, value: unknown, component = "Probe") => ({ id: 2, component, field, value });
    load([at("speed", 7), at("lives", 9), at("mode", "Slow"), at("target", 3), at("khongCo", 1), at("lives", "sai kiểu"), at("useGravity", false, "Rigidbody")]);
    const s = JSON.parse(runner.Step(0.02, ""));
    expect(s.logs[0].text).toBe("7/9/Slow/Goal/1");
    expect(s.objects[1].position[1]).toBe(0);
    runner.Edit(JSON.stringify(at("speed", 1)));
    runner.Edit(JSON.stringify(at("localPosition", [1, 2, 3], "Transform")));
    const after = JSON.parse(runner.Step(0.02, ""));
    expect(after.logs[0].text).toMatch(/^1\//);
    expect(after.objects[1].position).toEqual([1, 2, 3]);
    expect(probe(load()).fields[0].value).toBe(2.5);
  });
  it("tắt object thì không còn thấy trong Game nhưng vẫn ở Hierarchy", () => {
    const s = load([{ id: 2, component: "GameObject", field: "active", value: false }, { id: 1, component: "Camera", field: "enabled", value: false }]);
    expect(s.objects[1]).toMatchObject({ active: false, visible: false });
    expect(s.camera).toBeUndefined();
  });
  it("mọi script mẫu trong xưởng biên dịch được, chỉ nhắc biến score chưa dùng", async () => {
    const { challenges } = await import("@/content/challenges");
    for (const c of challenges) expect(JSON.parse(runner.Compile(c.code)).diagnostics.map((d: { id: string }) => d.id), c.id).toEqual(c.id === "score" ? ["CS0414"] : []);
  });
});
