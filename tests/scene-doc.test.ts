import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { challenges } from "@/content/challenges";
import { addComponent, create, duplicate, familyOf, isDoc, nameOf, poseOf, remove, removeComponent, renameScript, reparent, setField, toDoc, type SceneDoc } from "@/lib/scene-doc";
import { classNameOf, keysIn, newGame, scriptTemplate } from "@/lib/games";

const empty: SceneDoc = { objects: [], edits: [] };
const world = (doc: SceneDoc, id: number): THREE.Matrix4 => {
  const o = doc.objects.find((x) => x.id === id)!;
  const { position, rotation, scale } = poseOf(doc, o);
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...position), rotation, new THREE.Vector3(...scale));
  return o.parent ? world(doc, o.parent).multiply(m) : m;
};
const edit = (id: number, component: string, field: string, value: number | string | number[], ref?: boolean) => ({ id, component, field, value, ref });

describe("cảnh đang soạn", () => {
  it("đổi cảnh thử thách sang component đầy đủ", () => {
    const doc = toDoc(challenges.find((c) => c.id === "keyboard")!.scene);
    const of = (name: string) => doc.objects.find((o) => o.name === name)!;
    expect(of("Player").components).toEqual(["MeshRenderer", "BoxCollider", "Rigidbody", "*"]);
    expect(of("Coin1")).toMatchObject({ trigger: true, components: ["MeshRenderer", "SphereCollider"] });
    expect(of("Main Camera").components).toEqual(["Camera"]);
    expect(isDoc(JSON.parse(JSON.stringify(doc)))).toBe(true);
    expect(isDoc({ objects: [{}], edits: [] })).toBe(false);
  });
  it("tạo object đặt tên không trùng", () => {
    let { doc } = create(empty, "cube");
    ({ doc } = create(doc, "cube"));
    const made = create(doc, "sphere", 1);
    expect(made.doc.objects.map((o) => o.name)).toEqual(["Cube", "Cube (1)", "Sphere"]);
    expect(made.doc.objects[2]).toMatchObject({ id: 3, parent: 1, components: ["MeshRenderer", "SphereCollider"] });
  });
  it("đổi cha thì vẫn đứng yên, không cho làm con của con mình", () => {
    let { doc } = create(empty, "cube");
    ({ doc } = create(doc, "cube"));
    doc = setField(doc, edit(1, "Transform", "localPosition", [3, 1, 2]));
    doc = setField(doc, edit(1, "Transform", "localEulerAngles", [20, 90, 0]));
    doc = setField(doc, edit(1, "Transform", "localScale", [2, 2, 2]));
    doc = setField(doc, edit(2, "Transform", "localEulerAngles", [0, 30, 45]));
    const before = world(doc, 2);
    const child = reparent(doc, 2, 1);
    expect(child.objects.at(-1)).toMatchObject({ id: 2, parent: 1 });
    world(child, 2).elements.forEach((n, i) => expect(n).toBeCloseTo(before.elements[i], 2));
    const out = reparent(child, 2, undefined);
    world(out, 2).elements.forEach((n, i) => expect(n).toBeCloseTo(before.elements[i], 2));
    expect(reparent(child, 1, 2)).toBe(child);
  });
  it("nhân đôi và xóa tính cả con và tham chiếu", () => {
    let { doc } = create(empty, "empty");
    ({ doc } = create(doc, "cube", 1));
    ({ doc } = create(doc, "sphere"));
    doc = addComponent(doc, 1, "Gun");
    doc = setField(doc, edit(1, "Gun", "tip", 2, true));
    doc = setField(doc, edit(1, "Gun", "target", 3, true));
    const copy = duplicate(doc, 1);
    expect(copy.id).toBe(4);
    expect(copy.doc.objects.at(-1)).toMatchObject({ id: 5, parent: 4 });
    expect(copy.doc.edits.filter((e) => e.id === 4 && e.component === "Gun").map((e) => e.value)).toEqual([5, 3]);
    expect(nameOf(copy.doc, copy.doc.objects.find((o) => o.id === 4)!)).toBe("GameObject (1)");
    expect([...familyOf(copy.doc, 4)]).toEqual([4, 5]);
    const left = remove(remove(copy.doc, 1), 3);
    expect(left.objects.map((o) => o.id)).toEqual([4, 5]);
    expect(left.edits.filter((e) => e.component === "Gun")).toHaveLength(1);
  });
  it("gỡ component thì bỏ luôn các ô đã sửa, đổi tên class thì script vẫn còn", () => {
    let { doc } = create(empty, "cube");
    doc = addComponent(addComponent(doc, 1, "Rigidbody"), 1, "Rigidbody");
    doc = setField(addComponent(doc, 1, "Mover"), edit(1, "Mover", "speed", 4));
    expect(doc.objects[0].components).toEqual(["MeshRenderer", "BoxCollider", "Rigidbody", "Mover"]);
    const renamed = renameScript(doc, "Mover", "Runner");
    expect([renamed.objects[0].components.at(-1), renamed.edits[0].component]).toEqual(["Runner", "Runner"]);
    expect(removeComponent(renamed, 1, "Runner", []).edits).toEqual([]);
  });
});

describe("game tự làm", () => {
  it("scene mới hợp lệ, script mẫu đọc được tên class và phím", () => {
    expect(isDoc(JSON.parse(JSON.stringify(newGame().doc)))).toBe(true);
    expect(classNameOf(scriptTemplate("Player"))).toBe("Player");
    expect(keysIn("Keyboard.current.dKey.isPressed || k.spaceKey.wasPressedThisFrame").map((k) => k.id)).toEqual(["KeyD", "Space"]);
  });
});
