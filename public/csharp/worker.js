// Chạy C# ngoài luồng giao diện. Nếu worker treo, phía client sẽ tắt và tạo lại.
import { dotnet } from "./_framework/dotnet.js";

let runner;
const ready = (async () => {
  const { getAssemblyExports } = await dotnet
    .withModuleConfig({
      onDownloadResourceProgress: (loaded, total) => self.postMessage({ progress: total ? loaded / total : 0 }),
    })
    .create();
  runner = (await getAssemblyExports("Runner.dll")).Runner;
  // Lần biên dịch đầu tiên rất chậm, làm sẵn để người học không phải chờ
  runner.Compile("using UnityEngine; public class Warm : MonoBehaviour { void Update() { transform.Rotate(0, Time.deltaTime, 0); } }");
})();
ready.then(
  () => self.postMessage({ ready: true }),
  (error) => self.postMessage({ failed: String(error) }),
);

self.onmessage = async ({ data: { id, method, args } }) => {
  try {
    await ready;
    self.postMessage({ id, result: JSON.parse(runner[method](...args)) });
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
