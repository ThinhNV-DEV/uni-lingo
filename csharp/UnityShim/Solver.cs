using System;
using System.Collections.Generic;
using Jitter2.Collision;
using Jitter2.Collision.Shapes;
using Jitter2.Dynamics;
using Jitter2.LinearMath;

namespace UnityEngine.Simulation
{
    /// <summary>Nối component của Unity với máy vật lý Jitter2: trước mỗi bước đưa cảnh vào, sau bước đưa kết quả ra.</summary>
    static class Solver
    {
        /// <summary>Một collider đang có mặt trong máy vật lý.</summary>
        sealed class Entry
        {
            public Body body;
            public RigidBodyShape shape;
            public Shape spec;
            public int seen;
        }
        /// <summary>Hình đã tính sẵn cỡ thật, đặt theo tâm khối lượng của Body.</summary>
        record struct Shape(char kind, Vector3 size, Vector3 at, Quaternion turn, bool trigger, float friction, float bounce,
            PhysicsMaterialCombine frictionCombine, PhysicsMaterialCombine bounceCombine)
        {
            public readonly float Volume => size.x * size.y * size.z;
            // Vị trí tính qua object cha có sai số nhỏ, đừng vì thế mà dựng lại hình
            public readonly bool Near(Shape o) => (this with { size = o.size, at = o.at, turn = o.turn }).Equals(o)
                && (size - o.size).sqrMagnitude < 1E-08f && (at - o.at).sqrMagnitude < 1E-08f && Quaternion.Angle(turn, o.turn) < 0.1f;
        }
        /// <summary>Một Rigidbody, hoặc một collider đứng yên không có Rigidbody.</summary>
        sealed class Body
        {
            public Rigidbody rb;
            public RigidBody jitter;
            public Vector3 center, position, before;
            public Quaternion rotation = Quaternion.identity;
            public float mass;
            public bool reshaped = true;
            public int seen;
            public readonly List<(Collider collider, Shape spec)> parts = new List<(Collider, Shape)>();
        }

        static Jitter2.World world;
        static readonly Dictionary<Collider, Entry> entries = new Dictionary<Collider, Entry>(ReferenceEqualityComparer.Instance);
        static readonly Dictionary<Component, Body> bodies = new Dictionary<Component, Body>(ReferenceEqualityComparer.Instance);
        static readonly Dictionary<ulong, Collider> byShape = new Dictionary<ulong, Collider>();
        static Dictionary<(Collider a, Collider b), (Vector3 point, Vector3 normal)> touching = new(), touched = new();
        static int stamp;

        public static void Reset()
        {
            world?.Dispose();
            world = null;
            entries.Clear(); bodies.Clear(); byShape.Clear(); touching.Clear(); touched.Clear();
        }

        static void Open()
        {
            world = new Jitter2.World { AllowDeactivation = false, SubstepCount = 2, SolverIterations = (8, 4), NarrowPhaseFilter = new Recorder() };
            world.ContactSettings.AllowedPenetration = 0.002f;
            // transform.Translate có thể đưa vật vào trong tường: đẩy ra nhanh và dứt khoát
            world.ContactSettings.MaximumBias = 1000f;
            world.ContactSettings.BiasFactor = 0.7f;
            world.ContactSettings.RestitutionThreshold = 0.5f;
        }

        static JVector J(Vector3 v) => new JVector(v.x, v.y, v.z);
        static JQuaternion J(Quaternion q) => new JQuaternion(q.x, q.y, q.z, q.w);
        static Vector3 U(in JVector v) => new Vector3(v.X, v.Y, v.Z);
        static Quaternion U(in JQuaternion q) => new Quaternion(q.X, q.Y, q.Z, q.W);
        static bool Finite(Vector3 v) => float.IsFinite(v.x) && float.IsFinite(v.y) && float.IsFinite(v.z);

        /// <summary>Collider thuộc về Rigidbody gần nhất ở object này hoặc cha của nó.</summary>
        public static Rigidbody OwnerOf(Collider c)
        {
            for (var t = c.transform; t is not null; t = t.above)
                if (t.gameObject.GetComponent<Rigidbody>() is { } rb) return rb;
            return null;
        }

        public static Vector3 CenterOf(Rigidbody rb)
        {
            Sync();
            return bodies.TryGetValue(rb, out var b) ? rb.position + rb.rotation * b.center : rb.position;
        }

        static Shape Measure(Collider c, Transform frame)
        {
            var t = c.transform;
            var s = t.lossyScale;
            s = new Vector3(Mathf.Abs(s.x), Mathf.Abs(s.y), Mathf.Abs(s.z));
            var wide = Mathf.Max(s.x, s.z);
            var center = Vector3.zero;
            var size = Vector3.one;
            var kind = 'b';
            switch (c)
            {
                case SphereCollider o: kind = 's'; center = o.center; size = Vector3.one * (o.radius * 2f * Mathf.Max(wide, s.y)); break;
                case CapsuleCollider o:
                    kind = 'c'; center = o.center;
                    size = new Vector3(o.radius * 2f * wide, Mathf.Max(o.height * s.y, o.radius * 2f * wide), o.radius * 2f * wide);
                    break;
                case BoxCollider o: center = o.center; size = Vector3.Scale(o.size, s); break;
                default:
                    var b = Collider.Bounds(c.gameObject.shape);
                    size = Vector3.Scale(b, s);
                    switch (c.gameObject.shape)
                    {
                        case "sphere": kind = 's'; size = Vector3.one * Mathf.Max(wide, s.y); break;
                        case "capsule": kind = 'c'; size = new Vector3(wide, Mathf.Max(2f * s.y, wide), wide); break;
                        case "cylinder": kind = 'y'; size = new Vector3(wide, 2f * s.y, wide); break;
                        // Mặt phẳng mỏng quá thì vật rơi nhanh sẽ lọt qua: cho nó dày xuống phía dưới
                        case "plane": size.y = 1f; center = new Vector3(0, s.y == 0f ? 0f : -0.5f / s.y, 0); break;
                    }
                    break;
            }
            size = new Vector3(Limit(size.x), Limit(size.y), Limit(size.z));
            var scaled = Vector3.Scale(center, t.lossyScale);
            var (at, turn) = ReferenceEquals(t, frame) ? (scaled, Quaternion.identity)
                : (Quaternion.Inverse(frame.rotation) * (t.position + t.rotation * scaled - frame.position), Quaternion.Inverse(frame.rotation) * t.rotation);
            var m = c.material;
            return new Shape(kind, size, at, turn, c.isTrigger, Mathf.Max(0f, m.dynamicFriction), Mathf.Clamp01(m.bounciness), m.frictionCombine, m.bounceCombine);
        }
        static float Limit(float v) => float.IsFinite(v) ? Mathf.Clamp(Mathf.Abs(v), 0.001f, 10000f) : 1f;

        static RigidBodyShape Build(Shape s)
        {
            RigidBodyShape shape = s.kind switch
            {
                's' => new SphereShape(s.size.x * 0.5f),
                'c' when s.size.y - s.size.x > 0.001f => new CapsuleShape(s.size.x * 0.5f, s.size.y - s.size.x),
                'c' => new SphereShape(s.size.x * 0.5f),
                'y' => new CylinderShape(s.size.y, s.size.x * 0.5f),
                _ => new BoxShape(J(s.size)),
            };
            if (s.at == Vector3.zero && s.turn.w > 0.999999f) return shape;
            return new TransformedShape(shape, J(s.at), JMatrix.CreateFromQuaternion(J(s.turn)));
        }

        /// <summary>Đưa mọi thay đổi của cảnh (dời, xoay, thêm, bớt component) vào máy vật lý.</summary>
        static void Sync()
        {
            if (world is null) Open();
            stamp++;
            foreach (var b in bodies.Values) b.parts.Clear();

            foreach (var g in World.InOrder())
            {
                if (!g.activeInHierarchy) continue;
                if (g.GetComponent<Rigidbody>() is { } rb) Claim(rb, rb);
                foreach (var part in g.components)
                    if (part is Collider { enabled: true, destroyed: false } c)
                    {
                        var owner = OwnerOf(c);
                        var body = owner is null ? Claim(c, null) : Claim(owner, owner);
                        body.parts.Add((c, Measure(c, owner is null ? c.transform : owner.transform)));
                    }
            }

            foreach (var (key, b) in bodies)
            {
                if (b.seen != stamp) continue;
                Place(b, key.transform);
                foreach (var (c, spec) in b.parts)
                {
                    var here = spec with { at = spec.at - b.center };
                    if (entries.TryGetValue(c, out var e))
                    {
                        if (ReferenceEquals(e.body, b) && e.spec.Near(here)) { e.seen = stamp; continue; }
                        Remove(c, e);
                    }
                    e = new Entry { body = b, shape = Build(here), spec = here, seen = stamp };
                    b.jitter.AddShape(e.shape, MassInertiaUpdateMode.Preserve);
                    entries[c] = e;
                    byShape[e.shape.ShapeId] = c;
                    b.reshaped = true;
                }
            }
            foreach (var (c, e) in entries) if (e.seen != stamp) Remove(c, e);
            foreach (var (key, b) in bodies) if (b.seen != stamp) { world.Remove(b.jitter); bodies.Remove(key); }
            foreach (var b in bodies.Values) if (b.rb is not null) Weigh(b);
        }

        static Body Claim(Component key, Rigidbody rb)
        {
            if (!bodies.TryGetValue(key, out var b))
            {
                b = new Body { rb = rb, jitter = world.CreateRigidBody(), position = new Vector3(float.NaN, 0, 0) };
                b.jitter.MotionType = rb is null ? MotionType.Static : MotionType.Dynamic;
                bodies[key] = b;
            }
            b.seen = stamp;
            return b;
        }

        static void Remove(Collider c, Entry e)
        {
            byShape.Remove(e.shape.ShapeId);
            entries.Remove(c);
            e.body.reshaped = true;
            e.body.jitter.RemoveShape(e.shape, MassInertiaUpdateMode.Preserve);
        }

        static void Place(Body b, Transform t)
        {
            // Tâm khối lượng là trung bình các collider, tính theo thể tích
            Vector3 sum = Vector3.zero;
            var volume = 0f;
            foreach (var (_, s) in b.parts) if (!s.trigger) { sum += s.at * s.Volume; volume += s.Volume; }
            var center = volume > 0f && b.rb is not null ? sum / volume : Vector3.zero;
            var (p, q) = (t.position, t.rotation);
            if (!Finite(p)) return;
            if (p == b.position && Same(q, b.rotation) && center == b.center) return;
            (b.position, b.rotation, b.center) = (p, q, center);
            b.jitter.Orientation = J(q);
            b.jitter.Position = J(p + q * center);
        }
        static bool Same(Quaternion a, Quaternion b) => a.x == b.x && a.y == b.y && a.z == b.z && a.w == b.w;

        static void Weigh(Body b)
        {
            var type = b.rb.isKinematic ? MotionType.Kinematic : MotionType.Dynamic;
            if (b.jitter.MotionType != type) b.jitter.MotionType = type;
            b.jitter.AffectedByGravity = b.rb.useGravity;
            b.jitter.EnableCcd = b.rb.collisionDetectionMode != CollisionDetectionMode.Discrete && !b.rb.isKinematic;
            b.jitter.Damping = (Mathf.Clamp01(b.rb.linearDamping * Time.fixedDeltaTime), Mathf.Clamp01(b.rb.angularDamping * Time.fixedDeltaTime));
            // Trong Jitter, trục bit 0-2 là dời, 3-5 là xoay; của Unity lệch một bit và mang nghĩa ngược lại
            var allowed = (MotionAxes)(~((int)b.rb.constraints >> 1) & (int)MotionAxes.All);
            if (b.jitter.AllowedMotion != allowed) b.jitter.AllowedMotion = allowed;

            var mass = Mathf.Clamp(b.rb.mass, 1E-04f, 1E+06f);
            if (!b.reshaped && mass == b.mass) return;
            (b.reshaped, b.mass) = (false, mass);
            var inertia = JSymmetricMatrix.Zero;
            var weight = 0f;
            foreach (var (c, s) in b.parts)
            {
                if (s.trigger) continue;
                entries[c].shape.CalculateMassInertia(out var i, out _, out var m);
                inertia += i;
                weight += m;
            }
            if (weight > 0f && JSymmetricMatrix.Inverse(inertia * (mass / weight), out var inverse)) b.jitter.SetMassInertia(inverse, 1f / mass, true);
            else b.jitter.SetMassInertia(JSymmetricMatrix.Identity * (0.1f * mass), mass, false);
        }

        static float Combine(float a, float b, PhysicsMaterialCombine x, PhysicsMaterialCombine y) => (x > y ? x : y) switch
        {
            PhysicsMaterialCombine.Multiply => a * b,
            PhysicsMaterialCombine.Minimum => Mathf.Min(a, b),
            PhysicsMaterialCombine.Maximum => Mathf.Max(a, b),
            _ => (a + b) * 0.5f,
        };

        /// <summary>
        /// Ma sát và độ nảy là kết hợp của hai bề mặt. Jitter chỉ đọc chúng từ hai vật, ngay sau bộ lọc này,
        /// nên đặt giá trị của riêng cặp này lên cả hai.
        /// </summary>
        static void Blend(Entry x, Entry y)
        {
            Shape a = x.spec, b = y.spec;
            RigidBody p = x.body.jitter, q = y.body.jitter;
            p.Friction = q.Friction = Combine(a.friction, b.friction, a.frictionCombine, b.frictionCombine);
            p.Restitution = q.Restitution = Combine(a.bounce, b.bounce, a.bounceCombine, b.bounceCombine);
        }

        /// <summary>Ghi lại mọi cặp đang chạm. Trigger thì ghi nhận nhưng không cản.</summary>
        sealed class Recorder : INarrowPhaseFilter
        {
            public bool Filter(RigidBodyShape a, RigidBodyShape b, ref JVector pointA, ref JVector pointB, ref JVector normal, ref float penetration)
            {
                if (!byShape.TryGetValue(a.ShapeId, out var ca) || !byShape.TryGetValue(b.ShapeId, out var cb)) return true;
                var trigger = ca.isTrigger || cb.isTrigger;
                if (trigger && penetration <= 0f) return false;
                touching.TryAdd((ca, cb), (U(pointA), U(normal)));
                if (trigger) return false;
                Blend(entries[ca], entries[cb]);
                return true;
            }
        }

        public static void Step(float dt)
        {
            Sync();
            world.Gravity = J(Physics.gravity);
            foreach (var b in bodies.Values)
            {
                if (b.rb is not { } rb) continue;
                if (rb.isKinematic)
                {
                    rb.push = rb.twist = rb.spin = Vector3.zero;
                    // MovePosition cho vận tốc thật, nên đẩy được vật khác
                    var to = rb.moveTarget ?? rb.position;
                    var turn = rb.turnTarget ?? rb.rotation;
                    b.before = (to + turn * b.center - (rb.position + rb.rotation * b.center)) / dt;
                    b.jitter.Velocity = J(b.before);
                    b.jitter.AngularVelocity = J(Spin(rb.rotation, turn) / dt);
                    continue;
                }
                if (rb.moveTarget is { } target) { rb.position = target; b.jitter.Position = J(target + rb.rotation * b.center); }
                if (rb.turnTarget is { } facing) { rb.rotation = facing; b.jitter.Orientation = J(facing); b.jitter.Position = J(rb.position + facing * b.center); }
                var inverse = b.jitter.InverseInertia;
                var local = Quaternion.Inverse(rb.rotation) * rb.twist;
                var gain = new Vector3(
                    inverse.M11 * local.x + inverse.M12 * local.y + inverse.M13 * local.z,
                    inverse.M12 * local.x + inverse.M22 * local.y + inverse.M23 * local.z,
                    inverse.M13 * local.x + inverse.M23 * local.y + inverse.M33 * local.z);
                var v = rb.linearVelocity + rb.push;
                var w = Vector3.ClampMagnitude(rb.angularVelocity + rb.spin + rb.rotation * gain, rb.maxAngularVelocity);
                rb.push = rb.twist = rb.spin = Vector3.zero;
                b.before = Finite(v) ? v : Vector3.zero;
                b.jitter.Velocity = J(b.before);
                b.jitter.AngularVelocity = J(Finite(w) ? w : Vector3.zero);
            }

            (touched, touching) = (touching, touched);
            touching.Clear();
            world.Step(dt, false);
            TouchStill();

            // Cha trước con: ghi vị trí của cha sẽ kéo con theo, rồi con có Rigidbody riêng tự về đúng chỗ
            foreach (var g in World.InOrder())
            {
                if (g.GetComponent<Rigidbody>() is not { } rb || !bodies.TryGetValue(rb, out var b) || b.seen != stamp) continue;
                if (rb.isKinematic)
                {
                    if (rb.moveTarget is { } to) rb.position = to;
                    if (rb.turnTarget is { } turn) rb.rotation = turn;
                }
                else
                {
                    rb.linearVelocity = U(b.jitter.Velocity);
                    rb.angularVelocity = Vector3.ClampMagnitude(U(b.jitter.AngularVelocity), rb.maxAngularVelocity);
                    var q = rb.freezeRotation ? rb.rotation : U(b.jitter.Orientation);
                    var p = U(b.jitter.Position) - q * b.center;
                    if (!Same(q, rb.rotation)) rb.rotation = q;
                    rb.position = p;
                }
                rb.moveTarget = null;
                rb.turnTarget = null;
                (b.position, b.rotation) = (rb.position, rb.rotation);
                // Đặt lại đúng đích khi sai số đã đủ lớn, vì đặt lại sẽ làm mất các điểm chạm đang có
                if (rb.isKinematic && (U(b.jitter.Position) - (b.position + b.rotation * b.center)).sqrMagnitude > 1E-08f) b.position.x = float.NaN;
            }

            foreach (var (pair, contact) in new List<KeyValuePair<(Collider, Collider), (Vector3, Vector3)>>(touching))
                Notify(pair, contact, touched.ContainsKey(pair) ? "Stay" : "Enter");
            foreach (var (pair, contact) in new List<KeyValuePair<(Collider, Collider), (Vector3, Vector3)>>(touched))
                if (!touching.ContainsKey(pair)) Notify(pair, contact, "Exit");
        }

        /// <summary>Jitter bỏ qua cặp không có vật Dynamic, còn Unity vẫn báo trigger khi có vật Kinematic.</summary>
        static void TouchStill()
        {
            foreach (var (c, e) in entries)
            {
                if (e.body.rb is not { isKinematic: true }) continue;
                foreach (var (other, o) in entries)
                {
                    if (ReferenceEquals(o.body, e.body) || !e.spec.trigger && !o.spec.trigger || o.body.rb is { isKinematic: false }) continue;
                    if (touching.ContainsKey((c, other)) || touching.ContainsKey((other, c))) continue;
                    RigidBody a = e.body.jitter, b = o.body.jitter;
                    if (!JBoundingBox.Disjoint(e.shape.WorldBoundingBox, o.shape.WorldBoundingBox)
                        && NarrowPhase.Overlap(e.shape, o.shape, a.Orientation, b.Orientation, a.Position, b.Position)) touching[(c, other)] = default;
                }
            }
        }

        static Vector3 Spin(Quaternion from, Quaternion to)
        {
            var q = to * Quaternion.Inverse(from);
            if (q.w < 0f) q = new Quaternion(-q.x, -q.y, -q.z, -q.w);
            var axis = new Vector3(q.x, q.y, q.z);
            return axis.normalized * (2f * MathF.Atan2(axis.magnitude, q.w));
        }

        static void Notify((Collider a, Collider b) p, (Vector3 point, Vector3 normal) contact, string phase)
        {
            if (p.a.destroyed || p.b.destroyed) return;
            var trigger = p.a.isTrigger || p.b.isTrigger;
            Vector3 va = Speed(p.a), vb = Speed(p.b);
            Tell(p.a, p.b, -contact.normal, vb - va);
            Tell(p.b, p.a, contact.normal, va - vb);

            void Tell(Collider to, Collider other, Vector3 normal, Vector3 relative)
            {
                object arg = trigger ? other : new Collision
                {
                    collider = other, relativeVelocity = relative,
                    contacts = phase == "Exit" ? Array.Empty<ContactPoint>()
                        : new[] { new ContactPoint { point = contact.point, normal = normal, thisCollider = to, otherCollider = other } },
                };
                Send(to.gameObject);
                // Collider của object con cũng báo cho object cha có Rigidbody
                if (OwnerOf(to) is { } owner && !ReferenceEquals(owner.gameObject, to.gameObject)) Send(owner.gameObject);

                void Send(GameObject g)
                {
                    if (!g.activeInHierarchy) return;
                    foreach (var c in g.components.ToArray())
                        if (c is MonoBehaviour { started: true, destroyed: false } m)
                            World.Send(m, (trigger ? "OnTrigger" : "OnCollision") + phase, arg);
                }
            }
        }
        static Vector3 Speed(Collider c) => entries.TryGetValue(c, out var e) ? e.body.before : Vector3.zero;

        public static bool Raycast(Vector3 origin, Vector3 direction, float maxDistance, out RaycastHit hit)
        {
            hit = default;
            var d = direction.normalized;
            if (d == Vector3.zero || !Finite(origin) || !(maxDistance > 0f)) return false;
            Sync();
            // lambda bằng 0: tia bắt đầu từ bên trong vật, Unity bỏ qua vật đó
            if (!world.DynamicTree.RayCast(J(origin), J(d), Mathf.Min(maxDistance, 1E+06f), p => p is RigidBodyShape, r => r.Lambda > 0f,
                out var proxy, out var normal, out var distance)) return false;
            if (proxy is not RigidBodyShape shape || !byShape.TryGetValue(shape.ShapeId, out var c)) return false;
            hit = new RaycastHit { collider = c, distance = distance, normal = U(normal), point = origin + d * distance };
            return true;
        }

        public static Collider[] OverlapSphere(Vector3 center, float radius)
        {
            Sync();
            var found = new List<Collider>();
            var ball = new SphereShape(Mathf.Max(radius, 0.0001f));
            foreach (var (c, e) in entries)
                if (NarrowPhase.Overlap(e.shape, ball, e.body.jitter.Orientation, JQuaternion.Identity, e.body.jitter.Position, J(center))) found.Add(c);
            return found.ToArray();
        }
    }
}
