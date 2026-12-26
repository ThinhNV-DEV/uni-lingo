import type { SceneObject, Snapshot } from "@/lib/csharp";

export type Goal =
  | { kind: "reach"; target: string; distance: number; within: number }
  | { kind: "collect"; tag: string; total: number };

export type Challenge = {
  id: string;
  title: string;
  task: string;
  hint: string;
  keys: string[];
  code: string;
  scene: SceneObject[];
  goal: Goal;
};

const GROUND: SceneObject = {
  name: "Ground", shape: "cube", tag: "Ground", position: [0, -0.5, 0], scale: [16, 1, 8], color: "#8fd3b6", collider: "solid",
};
const player = (position: [number, number, number]): SceneObject => ({
  name: "Player", shape: "cube", tag: "Player", position, color: "#6c5ce7", collider: "solid", rigidbody: true, script: true,
});
const coin = (name: string, position: [number, number, number]): SceneObject => ({
  name, shape: "sphere", tag: "Coin", position, scale: [0.6, 0.6, 0.6], color: "#ffc145", collider: "trigger",
});

export const challenges: Challenge[] = [
  {
    id: "move",
    title: "Đưa Cubi tới đích",
    task: "Làm khối tím tự đi sang phải và chạm khối vàng trong 5 giây. Hiện nó đi quá chậm.",
    hint: "Quãng đường là 10 mét, thời gian là 5 giây. speed phải lớn hơn bao nhiêu?",
    keys: [],
    code: `using UnityEngine;

public class Mover : MonoBehaviour
{
    public float speed = 0.5f;

    void Update()
    {
        transform.Translate(Vector3.right * speed * Time.deltaTime);
    }
}
`,
    scene: [GROUND, player([-5, 0.5, 0]), { name: "Goal", shape: "cube", position: [5, 0.75, 0], scale: [0.5, 1.5, 0.5], color: "#ffc145" }],
    goal: { kind: "reach", target: "Goal", distance: 0.6, within: 5 },
  },
  {
    id: "keyboard",
    title: "Nhặt ba đồng xu",
    task: "Phím D đã đi sang phải. Viết thêm để phím A đi sang trái, rồi nhặt cả ba đồng xu.",
    hint: "Chép khối if của phím D, đổi dKey thành aKey và Vector3.right thành Vector3.left.",
    keys: ["KeyA", "KeyD"],
    code: `using UnityEngine;
using UnityEngine.InputSystem;

public class PlayerController : MonoBehaviour
{
    public float speed = 4f;

    void Update()
    {
        if (Keyboard.current.dKey.isPressed)
        {
            transform.Translate(Vector3.right * speed * Time.deltaTime);
        }
        // Viết thêm cho phím A ở đây
    }

    void OnTriggerEnter(Collider other)
    {
        if (other.CompareTag("Coin"))
        {
            Destroy(other.gameObject);
        }
    }
}
`,
    scene: [GROUND, player([0, 0.5, 0]), coin("Coin1", [3, 0.5, 0]), coin("Coin2", [-3, 0.5, 0]), coin("Coin3", [-5, 0.5, 0])],
    goal: { kind: "collect", tag: "Coin", total: 3 },
  },
  {
    id: "jump",
    title: "Nhảy qua tường",
    task: "Viết lệnh nhảy khi nhấn phím Space, rồi vượt bức tường để tới khối vàng.",
    hint: "Trong if hãy viết: rb.AddForce(Vector3.up * jumpForce, ForceMode.Impulse);",
    keys: ["KeyA", "KeyD", "Space"],
    code: `using UnityEngine;
using UnityEngine.InputSystem;

public class Jumper : MonoBehaviour
{
    public float speed = 4f;
    public float jumpForce = 7f;
    Rigidbody rb;
    bool grounded;

    void Start()
    {
        rb = GetComponent<Rigidbody>();
    }

    void Update()
    {
        Vector3 v = rb.linearVelocity;
        v.x = 0;
        if (Keyboard.current.dKey.isPressed) v.x = speed;
        if (Keyboard.current.aKey.isPressed) v.x = -speed;
        rb.linearVelocity = v;

        if (grounded && Keyboard.current.spaceKey.wasPressedThisFrame)
        {
            // Viết lệnh nhảy ở đây
        }
    }

    void OnCollisionEnter(Collision c)
    {
        if (c.gameObject.CompareTag("Ground")) grounded = true;
    }

    void OnCollisionExit(Collision c)
    {
        if (c.gameObject.CompareTag("Ground")) grounded = false;
    }
}
`,
    scene: [GROUND, player([-5, 0.5, 0]),
      { name: "Wall", shape: "cube", position: [0, 0.75, 0], scale: [0.6, 1.5, 8], color: "#ff7a7a", collider: "solid" },
      { name: "Goal", shape: "cube", position: [5, 0.75, 0], scale: [0.5, 1.5, 0.5], color: "#ffc145" }],
    goal: { kind: "reach", target: "Goal", distance: 0.8, within: 60 },
  },
];

export type GoalStatus = "playing" | "won" | "lost";

export function judge(goal: Goal, snapshot: Snapshot): GoalStatus {
  if (goal.kind === "collect") return snapshot.objects.some((o) => o.tag === goal.tag) ? "playing" : "won";
  const find = (name: string) => snapshot.objects.find((o) => o.name === name)?.position;
  const a = find("Player");
  const b = find(goal.target);
  // Chỉ so trên mặt đất, vì đích và nhân vật cao khác nhau
  if (a && b && Math.hypot(a[0] - b[0], a[2] - b[2]) <= goal.distance && snapshot.time <= goal.within) return "won";
  return snapshot.time > goal.within ? "lost" : "playing";
}
