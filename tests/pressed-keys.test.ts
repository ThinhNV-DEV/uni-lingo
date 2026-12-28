import { expect, it } from "vitest";
import { PressedKeys } from "@/lib/pressed-keys";

it("không bỏ sót phím nhấn rồi thả thật nhanh", () => {
  const keys = new PressedKeys();
  keys.press("Space");
  keys.release("Space");
  keys.press("KeyD");
  expect(keys.take().sort()).toEqual(["KeyD", "Space"]);
  expect(keys.take()).toEqual(["KeyD"]);
  keys.release("KeyD");
  expect(keys.take()).toEqual([]);
});
