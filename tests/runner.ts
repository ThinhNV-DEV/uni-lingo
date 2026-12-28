import path from "node:path";
import { pathToFileURL } from "node:url";

// Đúng bản WebAssembly mà trình duyệt tải, không phải bản giả lập.
export type Runner = {
  Compile(code: string): string;
  CompileAll(files: string): string;
  Load(scene: string): string;
  Step(dt: number, keys: string): string;
  Inspect(id: number): string;
  Edit(edit: string): string;
};

export async function loadRunner(): Promise<Runner> {
  const url = pathToFileURL(path.resolve("public/csharp/_framework/dotnet.js")).href;
  const { dotnet } = await import(/* @vite-ignore */ url);
  const { getAssemblyExports } = await dotnet.create();
  return (await getAssemblyExports("Runner.dll")).Runner;
}
