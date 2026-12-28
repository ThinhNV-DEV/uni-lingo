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
        const float Skin = 0.001f;

        public static readonly HashSet<string> keys = new HashSet<string>();
        public static readonly HashSet<string> previousKeys = new HashSet<string>();
        public static readonly List<(string level, string text)> logs = new List<(string, string)>();
        static readonly List<GameObject> objects = new List<GameObject>();
        static readonly List<(Object target, float at)> doomed = new List<(Object, float)>();
        static readonly Dictionary<(Type, string), MethodInfo> methods = new Dictionary<(Type, string), MethodInfo>();
        static HashSet<(Collider a, Collider b)> contacts = new HashSet<(Collider, Collider)>();
        static HashSet<(Collider a, Collider b)> nextContacts = new HashSet<(Collider, Collider)>();
        static float accumulator;
        static int lastId;

        public static IReadOnlyList<GameObject> Objects => objects;
        public static string ShapeOf(GameObject g) => g.shape;
        public static int IdOf(GameObject g) => g.id;
        public static IReadOnlyList<Component> ComponentsOf(GameObject g) => g.components;
        public static bool IsAlive(Object o) => o;

        public static void Reset()
        {
            objects.Clear(); doomed.Clear(); methods.Clear(); contacts.Clear(); nextContacts.Clear();
            keys.Clear(); previousKeys.Clear(); logs.Clear();
            accumulator = 0f; lastId = 0;
            Time.time = 0f; Time.frameCount = 0; Time.frameDelta = 0f; Time.inFixed = false; Time.timeScale = 1f;
            Physics.gravity = new Vector3(0, -9.81f, 0);
        }

        public static GameObject Spawn(string name, string shape, string tag)
        {
            var g = new GameObject(name) { tag = tag ?? "Untagged" };
            g.shape = shape;
            if (shape == "camera") g.AddComponent(new Camera());
            else if (shape == "light") g.AddComponent(new Light());
            else if (shape != "empty") g.AddComponent(new MeshRenderer());
            return g;
        }

        public static void Attach(GameObject g, Component c) => g.AddComponent(c);

        internal static void Add(GameObject g) { g.id = ++lastId; objects.Add(g); }
        internal static GameObject Find(Predicate<GameObject> match) =>
            objects.Find(g => !g.destroyed && g.activeSelf && match(g));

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
                    PhysicsStep();
                }
                finally { Time.inFixed = false; }
            }
            Time.time += Time.frameDelta;
            Time.frameCount++;
            Broadcast("Update");
            Broadcast("LateUpdate");
            Bury();
        }

        static List<MonoBehaviour> Active()
        {
            var list = new List<MonoBehaviour>();
            foreach (var g in objects)
                if (!g.destroyed && g.activeSelf)
                    foreach (var c in g.components)
                        if (c is MonoBehaviour m && !m.destroyed) list.Add(m);
            return list;
        }

        static void WakeUp()
        {
            foreach (var m in Active()) if (!m.awoken) { m.awoken = true; Send(m, "Awake"); if (m.enabled) Send(m, "OnEnable"); }
            foreach (var m in Active()) if (m.enabled && !m.started) { m.started = true; Send(m, "Start"); }
        }

        static void Broadcast(string message)
        {
            foreach (var m in Active()) if (m.started && m.isActiveAndEnabled && !m.destroyed) Send(m, message);
        }

        static void Send(MonoBehaviour m, string message, object arg = null)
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
            LoopGuard.Reset();
            var args = method.GetParameters().Length == 0 ? null : new[] { arg };
            try { method.Invoke(m, args); }
            catch (TargetInvocationException e) { ExceptionDispatchInfo.Capture(e.InnerException).Throw(); }
        }

        static void Bury()
        {
            for (var i = doomed.Count - 1; i >= 0; i--)
            {
                if (doomed[i].at > Time.time) continue;
                var target = doomed[i].target;
                doomed.RemoveAt(i);
                if (target is GameObject g) foreach (var c in g.components) Kill(c);
                Kill(target);
            }
            objects.RemoveAll(g => g.destroyed);
        }

        static void Kill(Object o)
        {
            if (o.destroyed) return;
            if (o is MonoBehaviour m && m.awoken) Send(m, "OnDestroy");
            o.destroyed = true;
        }

        // ---- Vật lý đơn giản: hộp thẳng trục, chưa tính xoay hay nảy ----

        static bool Overlaps(Collider a, Collider b, float skin = 0f)
        {
            var d = a.transform.position - b.transform.position;
            var s = (Size(a) + Size(b)) * 0.5f;
            return Mathf.Abs(d.x) < s.x + skin && Mathf.Abs(d.y) < s.y + skin && Mathf.Abs(d.z) < s.z + skin;
        }

        static Vector3 Size(Collider c)
        {
            var s = c.transform.localScale;
            return new Vector3(Mathf.Abs(s.x), Mathf.Abs(s.y), Mathf.Abs(s.z));
        }

        static void PhysicsStep()
        {
            var colliders = new List<Collider>();
            foreach (var g in objects)
                if (!g.destroyed && g.activeSelf && g.GetComponent<Collider>() is { enabled: true } c) colliders.Add(c);

            nextContacts.Clear();
            foreach (var g in objects.ToArray())
            {
                if (g.destroyed || !g.activeSelf) continue;
                var body = g.GetComponent<Rigidbody>();
                if (body is null) continue;
                Move(body, g.GetComponent<Collider>(), colliders);
            }

            for (var i = 0; i < colliders.Count; i++)
                for (var j = i + 1; j < colliders.Count; j++)
                {
                    Collider a = colliders[i], b = colliders[j];
                    if ((a.isTrigger || b.isTrigger) && Overlaps(a, b) &&
                        (a.GetComponent<Rigidbody>() is not null || b.GetComponent<Rigidbody>() is not null))
                        nextContacts.Add((a, b));
                }

            var before = contacts;
            contacts = nextContacts;
            nextContacts = new HashSet<(Collider, Collider)>();
            foreach (var p in contacts) Notify(p, before.Contains(p) ? "Stay" : "Enter");
            foreach (var p in before) if (!contacts.Contains(p)) Notify(p, "Exit");
        }

        static void Move(Rigidbody body, Collider self, List<Collider> colliders)
        {
            const float dt = 0.02f;
            var t = body.transform;
            Vector3 delta;
            if (body.isKinematic)
            {
                delta = body.moveTarget.HasValue ? body.moveTarget.Value - t.position : Vector3.zero;
                body.moveTarget = null;
                t.position += delta;
                return;
            }
            var v = body.linearVelocity + body.pendingVelocity;
            body.pendingVelocity = Vector3.zero;
            if (body.useGravity) v += Physics.gravity * dt;
            v *= Mathf.Clamp01(1f - body.linearDamping * dt);
            delta = body.moveTarget.HasValue ? body.moveTarget.Value - t.position : v * dt;
            body.moveTarget = null;

            if (self is null || !self.enabled || self.isTrigger) { t.position += delta; body.linearVelocity = v; return; }

            PushOut(self, colliders);
            // Chia nhỏ quãng đường để vật nhanh không xuyên qua vật mỏng
            var steps = Mathf.Clamp(Mathf.CeilToInt(delta.magnitude / 0.1f), 1, 200);
            for (var i = 0; i < steps; i++)
                for (var axis = 0; axis < 3; axis++)
                {
                    var d = Get(delta, axis) / steps;
                    if (d == 0f) continue;
                    t.position = Set(t.position, axis, Get(t.position, axis) + d);
                    foreach (var other in colliders)
                    {
                        if (ReferenceEquals(other, self) || other.isTrigger || !Overlaps(self, other)) continue;
                        var gap = (Get(Size(self), axis) + Get(Size(other), axis)) * 0.5f + Skin * 0.1f;
                        t.position = Set(t.position, axis, Get(other.transform.position, axis) - Mathf.Sign(d) * gap);
                        v = Set(v, axis, 0f);
                        delta = Set(delta, axis, 0f);
                        nextContacts.Add(Pair(self, other, colliders));
                    }
                }
            body.linearVelocity = v;
        }

        /// <summary>Transform.Translate có thể đưa vật vào trong tường: đẩy ra theo hướng ngắn nhất như Unity.</summary>
        static void PushOut(Collider self, List<Collider> colliders)
        {
            var t = self.transform;
            foreach (var other in colliders)
            {
                if (ReferenceEquals(other, self) || other.isTrigger || !Overlaps(self, other)) continue;
                var offset = t.position - other.transform.position;
                var reach = (Size(self) + Size(other)) * 0.5f;
                var axis = 0;
                for (var i = 1; i < 3; i++)
                    if (Get(reach, i) - Mathf.Abs(Get(offset, i)) < Get(reach, axis) - Mathf.Abs(Get(offset, axis))) axis = i;
                var gap = Get(reach, axis) + Skin * 0.1f;
                t.position = Set(t.position, axis, Get(other.transform.position, axis) + Mathf.Sign(Get(offset, axis)) * gap);
                nextContacts.Add(Pair(self, other, colliders));
            }
        }

        static (Collider, Collider) Pair(Collider a, Collider b, List<Collider> order) =>
            order.IndexOf(a) < order.IndexOf(b) ? (a, b) : (b, a);

        static float Get(Vector3 v, int axis) => axis == 0 ? v.x : axis == 1 ? v.y : v.z;
        static Vector3 Set(Vector3 v, int axis, float value)
        {
            if (axis == 0) v.x = value; else if (axis == 1) v.y = value; else v.z = value;
            return v;
        }

        static void Notify((Collider a, Collider b) p, string phase)
        {
            if (p.a.destroyed || p.b.destroyed) return;
            var trigger = p.a.isTrigger || p.b.isTrigger;
            Tell(p.a, p.b); Tell(p.b, p.a);
            void Tell(Collider to, Collider other)
            {
                if (!to.gameObject.activeSelf) return;
                foreach (var c in to.gameObject.components.ToArray())
                    if (c is MonoBehaviour { started: true, destroyed: false } m)
                        Send(m, (trigger ? "OnTrigger" : "OnCollision") + phase,
                            trigger ? other : new Collision { collider = other });
            }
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

    public sealed class InfiniteLoopException : Exception
    {
        public InfiniteLoopException() : base("Infinite loop") { }
    }
}
