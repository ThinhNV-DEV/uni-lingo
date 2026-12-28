import * as THREE from "three";
import type { Edit, SceneObject, Shape } from "./csharp";

type Vec3 = [number, number, number];
export type DocObject = SceneObject & { id: number; components: string[] };
/** Cảnh đang soạn: danh sách object và các ô đã sửa trong Inspector. Không bao giờ sửa tại chỗ, để hoàn tác được. */
export type SceneDoc = { objects: DocObject[]; edits: Edit[] };

export const COMPONENTS = ["Rigidbody", "BoxCollider", "SphereCollider", "CapsuleCollider", "MeshCollider", "MeshRenderer", "Camera", "Light"];
const BUILT_IN = new Set(["GameObject", "Transform", ...COMPONENTS]);
export const isScript = (component: string) => !BUILT_IN.has(component);

const COLLIDERS: Partial<Record<Shape, string>> = { cube: "BoxCollider", sphere: "SphereCollider", capsule: "CapsuleCollider", cylinder: "CapsuleCollider", plane: "MeshCollider" };
export const isMesh = (shape: string) => shape in COLLIDERS;

/** Đổi cách viết tắt trong thử thách sang danh sách component đầy đủ. */
export function toDoc(scene: SceneObject[]): SceneDoc {
  return {
    objects: scene.map((o, i): DocObject => ({
      ...o,
      id: o.id ?? i + 1,
      trigger: o.trigger ?? (o.collider === "trigger" || undefined),
      components: o.components ?? [
        ...(isMesh(o.shape) ? ["MeshRenderer"] : o.shape === "camera" ? ["Camera"] : o.shape === "light" ? ["Light"] : []),
        ...(o.collider ? [o.shape === "sphere" ? "SphereCollider" : "BoxCollider"] : []),
        ...(o.rigidbody ? ["Rigidbody"] : []),
        ...(o.script ? ["*"] : []),
      ],
      collider: undefined, rigidbody: undefined, script: undefined,
    })),
    edits: [],
  };
}

export function isDoc(value: unknown): value is SceneDoc {
  const doc = value as SceneDoc | null;
  return Array.isArray(doc?.objects) && Array.isArray(doc.edits)
    && doc.objects.every((o) => Number.isInteger(o?.id) && typeof o.name === "string" && typeof o.shape === "string" && Array.isArray(o.components))
    && doc.edits.every((e) => Number.isInteger(e?.id) && typeof e.component === "string" && typeof e.field === "string" && e.value !== undefined && e.value !== null);
}

const sameField = (a: Omit<Edit, "value">, b: Omit<Edit, "value">) => a.id === b.id && a.component === b.component && a.field === b.field;
export const withoutField = (edits: Edit[], field: Omit<Edit, "value">) => edits.filter((e) => !sameField(e, field));
export const setField = (doc: SceneDoc, e: Edit): SceneDoc => ({ ...doc, edits: [...withoutField(doc.edits, e), e] });
const valueOf = (doc: SceneDoc, id: number, component: string, field: string) => doc.edits.find((e) => sameField(e, { id, component, field }))?.value;

type Pose = { position: Vec3; rotation: THREE.Quaternion; scale: Vec3 };
/** Vị trí so với cha sau khi tính cả các ô đã sửa. */
export function poseOf(doc: SceneDoc, o: DocObject): Pose {
  const at = (field: string) => valueOf(doc, o.id, "Transform", field) as number[] | undefined;
  const turn = at("localEulerAngles") ?? o.rotation ?? [0, 0, 0];
  const [x, y, z] = turn.map(THREE.MathUtils.degToRad);
  return {
    position: (at("localPosition") ?? o.position ?? [0, 0, 0]) as Vec3,
    // Unity xoay theo thứ tự Z, X, Y
    rotation: turn.length === 4 ? new THREE.Quaternion(...(turn as [number, number, number, number])) : new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ")),
    scale: (at("localScale") ?? o.scale ?? [1, 1, 1]) as Vec3,
  };
}
export const nameOf = (doc: SceneDoc, o: DocObject) => (valueOf(doc, o.id, "GameObject", "name") as string | undefined) ?? o.name;
export const isActive = (doc: SceneDoc, o: DocObject) => (valueOf(doc, o.id, "GameObject", "active") as boolean | undefined) ?? true;
export const colorOf = (doc: SceneDoc, o: DocObject) => valueOf(doc, o.id, "MeshRenderer", "color") as number[] | undefined;

const find = (doc: SceneDoc, id: number) => doc.objects.find((o) => o.id === id);
function worldOf(doc: SceneDoc, id: number | undefined): THREE.Matrix4 {
  const o = id ? find(doc, id) : undefined;
  if (!o) return new THREE.Matrix4();
  const { position, rotation, scale } = poseOf(doc, o);
  return worldOf(doc, o.parent).multiply(new THREE.Matrix4().compose(new THREE.Vector3(...position), rotation, new THREE.Vector3(...scale)));
}

/** Object này và mọi con cháu của nó. */
export function familyOf(doc: SceneDoc, id: number): Set<number> {
  const family = new Set([id]);
  // Con có thể đứng trước cha trong danh sách, nên lặp tới khi không tìm thêm được ai
  for (let size = 0; size !== family.size;) {
    size = family.size;
    for (const o of doc.objects) if (o.parent && family.has(o.parent)) family.add(o.id);
  }
  return family;
}

const nextId = (doc: SceneDoc) => Math.max(0, ...doc.objects.map((o) => o.id)) + 1;
/** Cube, Cube (1), Cube (2)... như Unity. */
function freeName(doc: SceneDoc, name: string): string {
  const base = name.replace(/ \(\d+\)$/, "");
  const taken = new Set(doc.objects.map((o) => nameOf(doc, o)));
  let free = base;
  for (let i = 1; taken.has(free); i++) free = `${base} (${i})`;
  return free;
}

type Made = { doc: SceneDoc; id: number };
const NAMES: Record<Shape, string> = { empty: "GameObject", cube: "Cube", sphere: "Sphere", capsule: "Capsule", cylinder: "Cylinder", plane: "Plane", camera: "Camera", light: "Directional Light" };
export function create(doc: SceneDoc, shape: Shape, parent?: number): Made {
  const id = nextId(doc);
  // Đặt sẵn trên mặt đất cho dễ thấy
  const height = { cube: 0.5, sphere: 0.5, capsule: 1, cylinder: 1, camera: 2, light: 3 }[shape as string] ?? 0;
  const object: DocObject = {
    id, name: freeName(doc, NAMES[shape]), shape, components: toDoc([{ name: "", shape }]).objects[0].components.concat(COLLIDERS[shape] ?? []),
    position: parent ? [0, 0, 0] : [0, height, 0], rotation: shape === "light" ? [50, -30, 0] : undefined, parent,
  };
  return { id, doc: { ...doc, objects: [...doc.objects, object] } };
}

export function remove(doc: SceneDoc, id: number): SceneDoc {
  const gone = familyOf(doc, id);
  return { objects: doc.objects.filter((o) => !gone.has(o.id)), edits: doc.edits.filter((e) => !gone.has(e.id) && !(e.ref && gone.has(e.value as number))) };
}

export function duplicate(doc: SceneDoc, id: number): Made {
  let next = nextId(doc);
  const twins = new Map([...familyOf(doc, id)].map((old) => [old, next++]));
  const copies = doc.objects.filter((o) => twins.has(o.id)).map((o): DocObject => ({ ...o, id: twins.get(o.id)!, parent: (o.parent && twins.get(o.parent)) ?? o.parent }));
  const edits = doc.edits.filter((e) => twins.has(e.id)).map((e): Edit => ({ ...e, id: twins.get(e.id)!, value: e.ref ? (twins.get(e.value as number) ?? e.value) : e.value }));
  const name = freeName(doc, nameOf(doc, find(doc, id)!));
  const twin = twins.get(id)!;
  return { id: twin, doc: setField({ objects: [...doc.objects, ...copies], edits: [...doc.edits, ...edits] }, { id: twin, component: "GameObject", field: "name", value: name }) };
}

/** Đổi cha mà object vẫn đứng yên trong cảnh, như khi kéo trong Hierarchy của Unity. */
export function reparent(doc: SceneDoc, id: number, parent: number | undefined): SceneDoc {
  const o = find(doc, id);
  if (!o || o.parent === parent || (parent && familyOf(doc, id).has(parent))) return doc;
  const local = worldOf(doc, parent).invert().multiply(worldOf(doc, id));
  const [p, q, s] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  local.decompose(p, q, s);
  const round = (n: number) => Math.round(n * 1e4) / 1e4 || 0;
  // Đưa xuống cuối danh sách để thành con cuối cùng của cha mới
  let next: SceneDoc = { ...doc, objects: [...doc.objects.filter((x) => x !== o), { ...o, parent }] };
  // Cha có một chiều bằng 0 thì không tính ngược lại được: giữ nguyên số cũ
  if (![...p.toArray(), ...q.toArray(), ...s.toArray()].every(Number.isFinite)) return next;
  const set = (field: string, value: number[]) => { next = setField(next, { id, component: "Transform", field, value }); };
  set("localPosition", p.toArray().map(round));
  set("localEulerAngles", eulerOf(q).map(round));
  set("localScale", s.toArray().map(round));
  return next;
}
/** Góc xoay theo độ, từ 0 tới 360 như Inspector của Unity. */
export const eulerOf = (q: THREE.Quaternion): number[] => {
  const e = new THREE.Euler().setFromQuaternion(q, "YXZ");
  return [e.x, e.y, e.z].map((r) => (Math.round((THREE.MathUtils.radToDeg(r) + 360) * 1e4) / 1e4) % 360);
};

const mapObject = (doc: SceneDoc, id: number, change: (o: DocObject) => DocObject): SceneDoc => ({ ...doc, objects: doc.objects.map((o) => (o.id === id ? change(o) : o)) });
export const addComponent = (doc: SceneDoc, id: number, name: string) =>
  mapObject(doc, id, (o) => (o.components.includes(name) ? o : { ...o, components: [...o.components, name] }));
export function removeComponent(doc: SceneDoc, id: number, name: string, scripts: string[]): SceneDoc {
  const next = mapObject(doc, id, (o) => ({
    ...o,
    trigger: name.endsWith("Collider") ? undefined : o.trigger,
    components: o.components.flatMap((c) => (c === "*" && isScript(name) ? scripts : [c])).filter((c) => c !== name),
  }));
  return { ...next, edits: next.edits.filter((e) => e.id !== id || e.component !== name) };
}
/** Script đổi tên class thì vẫn gắn ở các object cũ. */
export const renameScript = (doc: SceneDoc, from: string, to: string): SceneDoc => ({
  objects: doc.objects.map((o) => (o.components.includes(from) ? { ...o, components: o.components.map((c) => (c === from ? to : c)) } : o)),
  edits: doc.edits.map((e) => (e.component === from ? { ...e, component: to } : e)),
});
export const deleteScript = (doc: SceneDoc, type: string): SceneDoc => ({
  objects: doc.objects.map((o) => (o.components.includes(type) ? { ...o, components: o.components.filter((c) => c !== type) } : o)),
  edits: doc.edits.filter((e) => e.component !== type),
});
