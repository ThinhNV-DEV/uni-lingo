import type { SceneObject, Snapshot } from "@/lib/csharp";

export type Goal =
  | { kind: "reach"; target: string; distance: number; within: number }
  | { kind: "collect"; tag: string }
  /** Thắng khi Console in đúng dòng này. */
  | { kind: "log"; text: string };

export type Challenge = {
  id: string;
  /** Chặng nên học trước. */
  unit: number;
  title: string;
  task: string;
  hint: string;
  keys: string[];
  code: string;
  scene: SceneObject[];
  goal: Goal;
};

const CAMERA: SceneObject = { name: "Main Camera", shape: "camera", tag: "MainCamera", position: [0, 5.5, -10], rotation: [23, 0, 0] };
const LIGHT: SceneObject = { name: "Directional Light", shape: "light", position: [0, 3, 0], rotation: [50, 37, 0] };
const GROUND: SceneObject = {
  name: "Ground", shape: "cube", tag: "Ground", position: [0, -0.5, 0], scale: [16, 1, 8], color: "#8fd3b6", collider: "solid",
};
// Hai hàng rào ở đầu sàn để nhân vật không rơi ra ngoài
const FLOOR: SceneObject[] = [CAMERA, LIGHT, GROUND, ...[-7.9, 7.9].map((x, i): SceneObject => ({
  name: `Fence${i}`, shape: "cube", position: [x, 0.5, 0], scale: [0.2, 1, 8], color: "#c98d5a", collider: "solid",
}))];
const player = (position: [number, number, number]): SceneObject => ({
  name: "Player", shape: "cube", tag: "Player", position, color: "#6c5ce7", collider: "solid", rigidbody: true, upright: true, script: true,
});
const coin = (name: string, position: [number, number, number]): SceneObject => ({
  name, shape: "sphere", tag: "Coin", position, scale: [0.6, 0.6, 0.6], color: "#ffc145", collider: "trigger",
});

const step = (name: string, position: [number, number, number], scale: [number, number, number], color: string): SceneObject => ({
  name, shape: "cube", tag: "Ground", position, scale, color, collider: "solid",
});

const CLIMBER = `using UnityEngine;
using UnityEngine.InputSystem;

public class Climber : MonoBehaviour
{
    public float speed = 4f;
    public float jumpForce = JUMP;
    Rigidbody rb;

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

        bool grounded = Mathf.Abs(v.y) < 0.01f;
        if (grounded && Keyboard.current.spaceKey.wasPressedThisFrame)
        {
            rb.AddForce(Vector3.up * jumpForce, ForceMode.Impulse);
        }
    }

    void OnTriggerEnter(Collider other)
    {
        if (other.CompareTag("Coin")) Destroy(other.gameObject);
    }
}
`;

export const challenges: Challenge[] = [
  {
    id: "loop",
    unit: 2,
    title: "Máy đếm xu",
    task: "Mỗi hàng có số xu bằng số thứ tự của nó: hàng 1 có 1 xu, hàng 5 có 5 xu. Dùng vòng lặp cộng cả 5 hàng để Console in ra Tổng: 15.",
    hint: "for (int i = 1; i <= 5; i++) total += i;",
    keys: [],
    code: `using UnityEngine;

public class CoinCounter : MonoBehaviour
{
    void Start()
    {
        int total = 0;

        // Viết vòng lặp ở đây

        Debug.Log($"Tổng: {total}");
    }
}
`,
    scene: [...FLOOR, player([-6, 0.5, 0]),
      ...[1, 2, 3, 4, 5].flatMap((row) => Array.from({ length: row }, (_, i) => coin(`Coin${row}${i}`, [row * 2 - 5, 0.35 + i * 0.62, 0]))),
    ],
    goal: { kind: "log", text: "Tổng: 15" },
  },
  {
    id: "move",
    unit: 3,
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
    scene: [...FLOOR, player([-5, 0.5, 0]), { name: "Goal", shape: "cube", position: [5, 0.75, 0], scale: [0.5, 1.5, 0.5], color: "#ffc145" }],
    goal: { kind: "reach", target: "Goal", distance: 0.6, within: 5 },
  },
  {
    id: "keyboard",
    unit: 3,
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
    scene: [...FLOOR, player([0, 0.5, 0]), coin("Coin1", [3, 0.5, 0]), coin("Coin2", [-3, 0.5, 0]), coin("Coin3", [-5, 0.5, 0])],
    goal: { kind: "collect", tag: "Coin" },
  },
  {
    id: "jump",
    unit: 4,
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
    scene: [...FLOOR, player([-5, 0.5, 0]),
      { name: "Wall", shape: "cube", position: [0, 0.75, 0], scale: [0.6, 1.5, 8], color: "#ff7a7a", collider: "solid" },
      { name: "Goal", shape: "cube", position: [5, 0.75, 0], scale: [0.5, 1.5, 0.5], color: "#ffc145" }],
    goal: { kind: "reach", target: "Goal", distance: 0.8, within: 60 },
  },
  {
    id: "climb",
    unit: 5,
    title: "Leo bậc thang",
    task: "Nhân vật chạy được nhưng nhảy quá thấp nên không leo lên bậc nào. Chỉnh lực nhảy rồi nhặt xu trên đỉnh.",
    hint: "Bậc cao 1.2 mét. Thử tăng jumpForce lên khoảng 7f.",
    keys: ["KeyA", "KeyD", "Space"],
    code: CLIMBER.replace("JUMP", "3f"),
    scene: [...FLOOR, player([-6, 0.5, 0]),
      step("Step1", [-1.5, 0.6, 0], [3, 1.2, 4], "#f0a35e"),
      step("Step2", [1.5, 1.2, 0], [3, 2.4, 4], "#e58a4b"),
      step("Step3", [4.5, 1.8, 0], [3, 3.6, 4], "#cf6f3c"),
      coin("Coin1", [4.8, 4.2, 0])],
    goal: { kind: "collect", tag: "Coin" },
  },
  {
    id: "score",
    unit: 6,
    title: "Bảng điểm",
    task: "Mỗi đồng xu cho 10 điểm. Cộng điểm khi nhặt và in ra Console theo mẫu Điểm: 10. Đạt Điểm: 30 là thắng.",
    hint: 'score += 10; rồi Debug.Log($"Điểm: {score}");',
    keys: ["KeyA", "KeyD"],
    code: `using UnityEngine;
using UnityEngine.InputSystem;

public class ScoreKeeper : MonoBehaviour
{
    public float speed = 5f;
    int score = 0;

    void Update()
    {
        float x = 0;
        if (Keyboard.current.dKey.isPressed) x += 1;
        if (Keyboard.current.aKey.isPressed) x -= 1;
        transform.Translate(Vector3.right * x * speed * Time.deltaTime);
    }

    void OnTriggerEnter(Collider other)
    {
        if (!other.CompareTag("Coin")) return;
        Destroy(other.gameObject);

        // Cộng điểm và in ra Console ở đây
    }
}
`,
    scene: [...FLOOR, player([-6, 0.5, 0]), coin("Coin1", [-2, 0.5, 0]), coin("Coin2", [1.5, 0.5, 0]), coin("Coin3", [5, 0.5, 0])],
    goal: { kind: "log", text: "Điểm: 30" },
  },
  {
    id: "patrol",
    unit: 7,
    title: "Lính gác tuần tra",
    task: "Lính gác đi sang phải rồi đứng lì ở đó. Thêm bước chuyển trạng thái để nó quay lại và quét sạch xu ở cả hai đầu.",
    hint: "Trong case State.Right: khi x > 5 thì đổi state = State.Left;",
    keys: [],
    code: `using UnityEngine;

public class Guard : MonoBehaviour
{
    enum State { Right, Left }
    State state = State.Right;
    public float speed = 5f;

    void Update()
    {
        float x = transform.position.x;
        switch (state)
        {
            case State.Right:
                if (x < 5) Walk(Vector3.right);
                // Đi hết đường bên phải thì làm gì?
                break;

            case State.Left:
                if (x > -5) Walk(Vector3.left);
                else state = State.Right;
                break;
        }
    }

    void Walk(Vector3 direction)
    {
        transform.Translate(direction * speed * Time.deltaTime);
    }

    void OnTriggerEnter(Collider other)
    {
        if (other.CompareTag("Coin")) Destroy(other.gameObject);
    }
}
`,
    scene: [...FLOOR, player([0, 0.5, 0]), coin("Coin1", [4.5, 0.5, 0]), coin("Coin2", [-4.5, 0.5, 0])],
    goal: { kind: "collect", tag: "Coin" },
  },
  {
    id: "chase",
    unit: 8,
    title: "Robot đuổi bắt",
    task: "Robot đã tìm thấy mục tiêu nhưng chưa biết đuổi theo. Cho nó tiến về phía mục tiêu và bắt được trong 4 giây.",
    hint: "transform.position = Vector3.MoveTowards(transform.position, target.position, speed * Time.deltaTime);",
    keys: [],
    code: `using UnityEngine;

public class Chaser : MonoBehaviour
{
    public float speed = 4f;
    Transform target;

    void Start()
    {
        target = GameObject.Find("Target").transform;
    }

    void Update()
    {
        float distance = Vector3.Distance(transform.position, target.position);
        if (distance > 0.5f)
        {
            // Tiến về phía mục tiêu
        }
    }
}
`,
    scene: [...FLOOR, player([-6, 0.5, -2.5]), { name: "Target", shape: "sphere", position: [5, 0.5, 2.5], color: "#ff7a5c" }],
    goal: { kind: "reach", target: "Target", distance: 0.8, within: 4 },
  },
];

export type GoalStatus = "playing" | "won" | "lost";

export function judge(goal: Goal, snapshot: Snapshot): GoalStatus {
  if (goal.kind === "collect") return snapshot.objects.some((o) => o.visible && o.tag === goal.tag) ? "playing" : "won";
  if (goal.kind === "log") return snapshot.logs.some((l) => l.text.trim() === goal.text) ? "won" : "playing";
  const find = (name: string) => snapshot.objects.find((o) => o.visible && o.name === name);
  const place = (o?: Snapshot["objects"][number]) => o && (o.world ?? o.position);
  const a = place(find("Player"));
  const b = place(find(goal.target));
  // Chỉ so trên mặt đất, vì đích và nhân vật cao khác nhau
  if (a && b && Math.hypot(a[0] - b[0], a[2] - b[2]) <= goal.distance && snapshot.time <= goal.within) return "won";
  return snapshot.time > goal.within ? "lost" : "playing";
}
