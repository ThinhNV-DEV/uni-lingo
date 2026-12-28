using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Reflection;
using System.Runtime.ExceptionServices;

namespace UnityEngine.Simulation
{
    /// <summary>Vòng lặp game: chạy các hàm sự kiện theo đúng thứ tự của Unity.</summary>
    public static class World
    {
        const int MaxLogs = 200;
        /// <summary>Quá số này thì gần như chắc là code tạo object mãi không dừng.</summary>
        const int MaxObjects = 1000;

        public static readonly HashSet<string> keys = new HashSet<string>();
        public static readonly HashSet<string> previousKeys = new HashSet<string>();
        public static readonly List<(string level, string text)> logs = new List<(string, string)>();
        static readonly List<GameObject> objects = new List<GameObject>();
        static readonly List<(Object target, float at)> doomed = new List<(Object, float)>();
        static readonly Dictionary<(Type, string), MethodInfo> methods = new Dictionary<(Type, string), MethodInfo>();
        static float accumulator;
        static int lastId;
        /// <summary>Đang Play: object tạo thêm phải chạy Awake ngay.</summary>
        static bool playing;
        static int depth, tick;

        public static IReadOnlyList<GameObject> Objects => objects;
        public static string ShapeOf(GameObject g) => g.shape;
        public static int IdOf(GameObject g) => g.id;
        public static IReadOnlyList<Component> ComponentsOf(GameObject g) => g.components;
        public static bool IsAlive(Object o) => o;

        public static void Reset()
        {
            objects.Clear(); doomed.Clear(); methods.Clear(); Solver.Reset();
            keys.Clear(); previousKeys.Clear(); logs.Clear();
            accumulator = 0f; lastId = 0; playing = false; depth = 0;
            Time.time = 0f; Time.frameCount = 0; Time.frameDelta = 0f; Time.inFixed = false; Time.timeScale = 1f;
            Physics.gravity = new Vector3(0, -9.81f, 0);
        }

        /// <summary>Tạo object trống, chưa có component nào ngoài Transform.</summary>
        public static GameObject Create(string name, string shape, string tag, int id = 0)
        {
            var g = new GameObject(name) { tag = tag ?? "Untagged", shape = shape };
            if (id > 0) { g.id = id; lastId = Math.Max(lastId, id); }
            return g;
        }

        public static GameObject Spawn(string name, string shape, string tag, int id = 0)
        {
            var g = Create(name, shape, tag, id);
            if (shape == "camera") g.AddComponent(new Camera());
            else if (shape == "light") g.AddComponent(new Light());
            else if (shape != "empty") g.AddComponent(new MeshRenderer());
            return g;
        }

        public static Component Attach(GameObject g, Component c)
        {
            foreach (var need in c.GetType().GetCustomAttributes<RequireComponent>(true))
                if (!g.components.Exists(x => need.type.IsInstanceOfType(x) && !x.destroyed))
                    Attach(g, (Component)Activator.CreateInstance(need.type));
            if (c is Collider collider) collider.Fit(g.shape);
            return g.AddComponent(c);
        }

        /// <summary>Mọi object còn sống, cha trước con, đúng thứ tự trong Hierarchy.</summary>
        public static List<GameObject> InOrder()
        {
            var list = new List<GameObject>(objects.Count);
            foreach (var g in objects) if (g.transform.above is null) Visit(g);
            return list;
            void Visit(GameObject g)
            {
                if (!g.destroyed) list.Add(g);
                foreach (var child in g.transform.children) Visit(child.gameObject);
            }
        }
        public static int ParentOf(GameObject g) => g.transform.above?.gameObject.id ?? 0;

        internal static void Add(GameObject g)
        {
            if (playing && objects.Count >= MaxObjects) throw new TooManyObjectsException();
            g.id = ++lastId;
            objects.Add(g);
        }
        internal static GameObject Find(Predicate<GameObject> match) =>
            objects.Find(g => !g.destroyed && g.activeInHierarchy && match(g));
        internal static GameObject[] FindAll(Predicate<GameObject> match) =>
            objects.FindAll(g => !g.destroyed && g.activeInHierarchy && match(g)).ToArray();

        internal static void Log(string level, object message)
        {
            if (logs.Count < MaxLogs) logs.Add((level, message is null ? "Null" : message.ToString()));
        }

        internal static void Destroy(Object target, float delay)
        {
            if (target) doomed.Add((target, Time.time + delay));
        }

        /// <summary>Chạy một frame.</summary>
        public static void Step(float dt, IEnumerable<string> pressed)
        {
            previousKeys.Clear(); previousKeys.UnionWith(keys);
            keys.Clear(); keys.UnionWith(pressed);

            playing = true;
            tick++;
            depth = 0;
            Time.frameDelta = dt * Time.timeScale;
            WakeUp();
            accumulator += Time.frameDelta;
            while (accumulator >= Time.fixedDeltaTime - 1E-06f)
            {
                accumulator -= Time.fixedDeltaTime;
                Time.inFixed = true;
                try
                {
                    Broadcast("FixedUpdate");
                    Solver.Step(Time.fixedDeltaTime);
                }
                finally { Time.inFixed = false; }
            }
            Time.time += Time.frameDelta;
            Time.frameCount++;
            Broadcast("Update");
            RunCoroutines();
            Broadcast("LateUpdate");
            Bury();
        }

        static List<MonoBehaviour> Active()
        {
            var list = new List<MonoBehaviour>();
            foreach (var g in InOrder())
                if (g.activeInHierarchy)
                    foreach (var c in g.components)
                        if (c is MonoBehaviour m && !m.destroyed) list.Add(m);
            return list;
        }

        static void WakeUp()
        {
            foreach (var m in Active()) Awaken(m);
            foreach (var m in Active()) if (m.enabled && !m.started) { m.started = true; Send(m, "Start"); }
        }

        static void Awaken(MonoBehaviour m)
        {
            if (m.awoken) return;
            m.awoken = true;
            Send(m, "Awake");
            if (m.enabled) Send(m, "OnEnable");
        }

        /// <summary>Object vừa tạo hoặc vừa bật giữa lúc chơi.</summary>
        internal static void Awaken(GameObject g)
        {
            if (!playing || !g.activeInHierarchy) return;
            foreach (var member in new List<GameObject>(g.Family()))
                if (member.activeInHierarchy) foreach (var m in member.GetComponents<MonoBehaviour>()) Awaken(m);
        }

        static void RunCoroutines()
        {
            foreach (var m in Active())
            {
                if (m.coroutines.Count == 0) continue;
                foreach (var c in m.coroutines.ToArray())
                    if (!c.done && c.tick < tick && Time.time >= c.wakeAt && (c.waitFor is null || c.waitFor.done)) Advance(c);
                m.coroutines.RemoveAll(c => c.done);
            }
        }
        internal static void Advance(Coroutine c)
        {
            if (depth == 0) LoopGuard.Reset();
            c.waitFor = null;
            c.tick = tick;
            if (!c.routine.MoveNext()) { c.done = true; return; }
            if (c.routine.Current is WaitForSeconds wait) c.wakeAt = Time.time + wait.seconds;
            else if (c.routine.Current is Coroutine other) c.waitFor = other;
        }

        static void Broadcast(string message)
        {
            foreach (var m in Active()) if (m.started && m.isActiveAndEnabled && !m.destroyed) Send(m, message);
        }

        internal static void Send(MonoBehaviour m, string message, object arg = null)
        {
            var key = (m.GetType(), message);
            if (!methods.TryGetValue(key, out var method))
            {
                for (var t = m.GetType(); t != typeof(MonoBehaviour) && method is null; t = t.BaseType)
                    method = t.GetMethod(message, BindingFlags.Instance | BindingFlags.Public |
                        BindingFlags.NonPublic | BindingFlags.DeclaredOnly);
                methods[key] = method;
            }
            if (method is null) return;
            // Hàm sự kiện gọi lồng nhau (Instantiate gọi Awake) không được làm mới đồng hồ của vòng lặp ngoài
            if (depth == 0) LoopGuard.Reset();
            var args = method.GetParameters().Length == 0 ? null : new[] { arg };
            depth++;
            try { method.Invoke(m, args); }
            catch (TargetInvocationException e) { ExceptionDispatchInfo.Capture(e.InnerException).Throw(); }
            finally { depth--; }
        }

        static void Bury()
        {
            for (var i = doomed.Count - 1; i >= 0; i--)
            {
                if (doomed[i].at > Time.time) continue;
                var target = doomed[i].target;
                doomed.RemoveAt(i);
                if (target is Transform) continue; // Unity cũng không cho xóa Transform
                if (target is not GameObject g) { Kill(target); continue; }
                foreach (var member in new List<GameObject>(g.Family()))
                {
                    foreach (var c in member.components.ToArray()) Kill(c);
                    Kill(member);
                }
                g.transform.above?.children.Remove(g.transform);
            }
            objects.RemoveAll(g => g.destroyed);
        }

        static void Kill(Object o)
        {
            if (o.destroyed) return;
            if (o is MonoBehaviour m && m.awoken) Send(m, "OnDestroy");
            o.destroyed = true;
        }
    }

    /// <summary>Trình biên dịch chèn Tick() vào mỗi vòng lặp để vòng lặp vô hạn không làm treo trang.</summary>
    public static class LoopGuard
    {
        const long LimitMs = 1000;
        static int count;
        static long startedAt;
        public static void Reset() { count = 0; startedAt = Stopwatch.GetTimestamp(); }
        public static void Tick()
        {
            if ((++count & 1023) == 0 && Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds > LimitMs)
                throw new InfiniteLoopException();
        }
    }

    public sealed class TooManyObjectsException : Exception
    {
        public TooManyObjectsException() : base("Too many objects") { }
    }

    public sealed class InfiniteLoopException : Exception
    {
        public InfiniteLoopException() : base("Infinite loop") { }
    }
}
