/**
 * Icon của Unity Editor 2020.1, thuộc bản quyền Unity Technologies, lấy từ https://github.com/halak/unity-editor-icons.
 * public/unity-icons.png xếp chúng thành một hàng theo đúng thứ tự dưới đây: mỗi ô 40px, icon 32px nằm giữa.
 */
const NAMES = ["play", "pause", "step", "hand", "move", "rotate", "scale", "plus", "add", "menu", "trash", "foldout", "hierarchy", "inspector", "project", "console", "sceneView", "gameView", "log", "warning", "error", "logOff", "warningOff", "errorOff", "folder", "folderOpen", "script", "scene", "GameObject", "Transform", "Camera", "Light", "MeshRenderer", "Rigidbody", "BoxCollider", "SphereCollider", "CapsuleCollider", "MeshCollider", "PhysicMaterial", "cameraGizmo", "lightGizmo"] as const;
const SHEET = "/unity-icons.png";
const CELL = 40;
const ICON = 32;

export type UnityIconName = (typeof NAMES)[number];

/** Icon của một component, script nếu không phải loại có sẵn. */
export const componentIcon = (type: string) => (NAMES.includes(type as UnityIconName) ? (type as UnityIconName) : "script");

/** `label` chỉ cần khi icon đứng một mình mang nghĩa. */
export function UnityIcon({ name, size = 16, label, className = "" }: { name: UnityIconName; size?: number; label?: string; className?: string }) {
  const scale = size / ICON;
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={!label}
      className={`inline-block shrink-0 bg-no-repeat ${className}`}
      style={{ width: size, height: size, backgroundImage: `url(${SHEET})`, backgroundSize: `${NAMES.length * CELL * scale}px ${CELL * scale}px`, backgroundPosition: `${-(NAMES.indexOf(name) * CELL + 4) * scale}px ${-4 * scale}px` }}
    />
  );
}

let sheet: Promise<HTMLImageElement> | undefined;
/** Vẽ icon lên canvas, dùng cho biểu tượng nổi trong cảnh 3D. */
export async function drawUnityIcon(canvas: HTMLCanvasElement, name: UnityIconName) {
  sheet ??= new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = SHEET;
  });
  canvas.getContext("2d")!.drawImage(await sheet, NAMES.indexOf(name) * CELL + 4, 4, ICON, ICON, 0, 0, canvas.width, canvas.height);
}
