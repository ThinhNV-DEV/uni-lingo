using System;
using N = System.Numerics;

namespace UnityEngine
{
    public static class Mathf
    {
        public const float PI = MathF.PI;
        public const float Deg2Rad = PI / 180f;
        public const float Rad2Deg = 180f / PI;
        public const float Infinity = float.PositiveInfinity;
        public const float Epsilon = 1.401298E-45f;
        public static float Sin(float f) => MathF.Sin(f);
        public static float Cos(float f) => MathF.Cos(f);
        public static float Tan(float f) => MathF.Tan(f);
        public static float Atan2(float y, float x) => MathF.Atan2(y, x);
        public static float Sqrt(float f) => MathF.Sqrt(f);
        public static float Pow(float f, float p) => MathF.Pow(f, p);
        public static float Abs(float f) => MathF.Abs(f);
        public static int Abs(int f) => Math.Abs(f);
        public static float Sign(float f) => f >= 0f ? 1f : -1f;
        public static float Floor(float f) => MathF.Floor(f);
        public static float Ceil(float f) => MathF.Ceiling(f);
        public static float Round(float f) => MathF.Round(f);
        public static int FloorToInt(float f) => (int)MathF.Floor(f);
        public static int CeilToInt(float f) => (int)MathF.Ceiling(f);
        public static int RoundToInt(float f) => (int)MathF.Round(f);
        public static float Min(float a, float b) => a < b ? a : b;
        public static int Min(int a, int b) => a < b ? a : b;
        public static float Max(float a, float b) => a > b ? a : b;
        public static int Max(int a, int b) => a > b ? a : b;
        public static float Clamp(float v, float min, float max) => v < min ? min : v > max ? max : v;
        public static int Clamp(int v, int min, int max) => v < min ? min : v > max ? max : v;
        public static float Clamp01(float v) => Clamp(v, 0f, 1f);
        public static float Lerp(float a, float b, float t) => a + (b - a) * Clamp01(t);
        public static float MoveTowards(float a, float b, float d) => Abs(b - a) <= d ? b : a + Sign(b - a) * d;
        public static float Repeat(float t, float length) => Clamp(t - Floor(t / length) * length, 0f, length);
        public static float PingPong(float t, float length) => length - Abs(Repeat(t, length * 2f) - length);
        public static bool Approximately(float a, float b) =>
            Abs(b - a) < Max(1E-06f * Max(Abs(a), Abs(b)), Epsilon * 8f);
    }

    public struct Vector2 : IEquatable<Vector2>
    {
        public float x, y;
        public Vector2(float x, float y) { this.x = x; this.y = y; }
        public static Vector2 zero => new Vector2(0, 0);
        public static Vector2 one => new Vector2(1, 1);
        public static Vector2 up => new Vector2(0, 1);
        public static Vector2 down => new Vector2(0, -1);
        public static Vector2 left => new Vector2(-1, 0);
        public static Vector2 right => new Vector2(1, 0);
        public float sqrMagnitude => x * x + y * y;
        public float magnitude => MathF.Sqrt(sqrMagnitude);
        public Vector2 normalized { get { var m = magnitude; return m > 1E-05f ? this / m : zero; } }
        public static float Distance(Vector2 a, Vector2 b) => (a - b).magnitude;
        public static float Dot(Vector2 a, Vector2 b) => a.x * b.x + a.y * b.y;
        public static Vector2 operator +(Vector2 a, Vector2 b) => new Vector2(a.x + b.x, a.y + b.y);
        public static Vector2 operator -(Vector2 a, Vector2 b) => new Vector2(a.x - b.x, a.y - b.y);
        public static Vector2 operator -(Vector2 a) => new Vector2(-a.x, -a.y);
        public static Vector2 operator *(Vector2 a, float d) => new Vector2(a.x * d, a.y * d);
        public static Vector2 operator *(float d, Vector2 a) => a * d;
        public static Vector2 operator /(Vector2 a, float d) => new Vector2(a.x / d, a.y / d);
        public static bool operator ==(Vector2 a, Vector2 b) => (a - b).sqrMagnitude < 9.99999944E-11f;
        public static bool operator !=(Vector2 a, Vector2 b) => !(a == b);
        public static implicit operator Vector3(Vector2 v) => new Vector3(v.x, v.y, 0);
        public static implicit operator Vector2(Vector3 v) => new Vector2(v.x, v.y);
        public bool Equals(Vector2 o) => x == o.x && y == o.y;
        public override bool Equals(object o) => o is Vector2 v && Equals(v);
        public override int GetHashCode() => HashCode.Combine(x, y);
        public override string ToString() => $"({x:F2}, {y:F2})";
    }

    public struct Vector3 : IEquatable<Vector3>
    {
        public float x, y, z;
        public Vector3(float x, float y, float z) { this.x = x; this.y = y; this.z = z; }
        public Vector3(float x, float y) { this.x = x; this.y = y; z = 0; }
        public static Vector3 zero => new Vector3(0, 0, 0);
        public static Vector3 one => new Vector3(1, 1, 1);
        public static Vector3 up => new Vector3(0, 1, 0);
        public static Vector3 down => new Vector3(0, -1, 0);
        public static Vector3 left => new Vector3(-1, 0, 0);
        public static Vector3 right => new Vector3(1, 0, 0);
        public static Vector3 forward => new Vector3(0, 0, 1);
        public static Vector3 back => new Vector3(0, 0, -1);
        public float sqrMagnitude => x * x + y * y + z * z;
        public float magnitude => MathF.Sqrt(sqrMagnitude);
        public Vector3 normalized { get { var m = magnitude; return m > 1E-05f ? this / m : zero; } }
        public void Normalize() { this = normalized; }
        public static float Distance(Vector3 a, Vector3 b) => (a - b).magnitude;
        public static float Dot(Vector3 a, Vector3 b) => a.x * b.x + a.y * b.y + a.z * b.z;
        public static Vector3 Cross(Vector3 a, Vector3 b) =>
            new Vector3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
        public static Vector3 Lerp(Vector3 a, Vector3 b, float t) => a + (b - a) * Mathf.Clamp01(t);
        public static Vector3 MoveTowards(Vector3 a, Vector3 b, float d)
        {
            var v = b - a; var m = v.magnitude;
            return m <= d || m == 0f ? b : a + v / m * d;
        }
        public static Vector3 Scale(Vector3 a, Vector3 b) => new Vector3(a.x * b.x, a.y * b.y, a.z * b.z);
        public static Vector3 ClampMagnitude(Vector3 v, float max) => v.sqrMagnitude > max * max ? v.normalized * max : v;
        public static Vector3 Project(Vector3 v, Vector3 onto) => onto.sqrMagnitude < 1E-10f ? zero : onto * (Dot(v, onto) / onto.sqrMagnitude);
        public static Vector3 ProjectOnPlane(Vector3 v, Vector3 normal) => v - Project(v, normal);
        public static Vector3 Reflect(Vector3 v, Vector3 normal) => v - normal * (2f * Dot(v, normal));
        public static float Angle(Vector3 a, Vector3 b) => MathF.Acos(Mathf.Clamp(Dot(a.normalized, b.normalized), -1f, 1f)) * Mathf.Rad2Deg;
        public static Vector3 operator +(Vector3 a, Vector3 b) => new Vector3(a.x + b.x, a.y + b.y, a.z + b.z);
        public static Vector3 operator -(Vector3 a, Vector3 b) => new Vector3(a.x - b.x, a.y - b.y, a.z - b.z);
        public static Vector3 operator -(Vector3 a) => new Vector3(-a.x, -a.y, -a.z);
        public static Vector3 operator *(Vector3 a, float d) => new Vector3(a.x * d, a.y * d, a.z * d);
        public static Vector3 operator *(float d, Vector3 a) => a * d;
        public static Vector3 operator /(Vector3 a, float d) => new Vector3(a.x / d, a.y / d, a.z / d);
        public static bool operator ==(Vector3 a, Vector3 b) => (a - b).sqrMagnitude < 9.99999944E-11f;
        public static bool operator !=(Vector3 a, Vector3 b) => !(a == b);
        public bool Equals(Vector3 o) => x == o.x && y == o.y && z == o.z;
        public override bool Equals(object o) => o is Vector3 v && Equals(v);
        public override int GetHashCode() => HashCode.Combine(x, y, z);
        public override string ToString() => $"({x:F2}, {y:F2}, {z:F2})";
    }

    public struct Quaternion
    {
        public float x, y, z, w;
        public Quaternion(float x, float y, float z, float w) { this.x = x; this.y = y; this.z = z; this.w = w; }
        Quaternion(N.Quaternion q) : this(q.X, q.Y, q.Z, q.W) { }
        N.Quaternion Num => new N.Quaternion(x, y, z, w);
        public static Quaternion identity => new Quaternion(0, 0, 0, 1);

        // Unity xoay theo thứ tự Z, X, Y
        public static Quaternion Euler(float x, float y, float z) => new Quaternion(
            N.Quaternion.CreateFromYawPitchRoll(y * Mathf.Deg2Rad, x * Mathf.Deg2Rad, z * Mathf.Deg2Rad));
        public static Quaternion Euler(Vector3 e) => Euler(e.x, e.y, e.z);
        public static Quaternion AngleAxis(float angle, Vector3 axis)
        {
            var a = axis.normalized;
            return new Quaternion(N.Quaternion.CreateFromAxisAngle(new N.Vector3(a.x, a.y, a.z), angle * Mathf.Deg2Rad));
        }
        /// <summary>Hướng trục Z về phía forward, trục Y gần upwards nhất.</summary>
        public static Quaternion LookRotation(Vector3 forward) => LookRotation(forward, Vector3.up);
        public static Quaternion LookRotation(Vector3 forward, Vector3 upwards)
        {
            var z = forward.normalized;
            if (z == Vector3.zero) return identity;
            var x = Vector3.Cross(upwards, z).normalized;
            if (x == Vector3.zero) x = Vector3.Cross(Mathf.Abs(z.y) < 0.9f ? Vector3.up : Vector3.forward * -Mathf.Sign(z.y), z).normalized;
            var y = Vector3.Cross(z, x);
            return new Quaternion(N.Quaternion.CreateFromRotationMatrix(new N.Matrix4x4(
                x.x, x.y, x.z, 0, y.x, y.y, y.z, 0, z.x, z.y, z.z, 0, 0, 0, 0, 1)));
        }
        public static float Angle(Quaternion a, Quaternion b) =>
            2f * MathF.Acos(Mathf.Clamp(Mathf.Abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w), 0f, 1f)) * Mathf.Rad2Deg;
        public static Quaternion RotateTowards(Quaternion a, Quaternion b, float maxDegrees)
        {
            var angle = Angle(a, b);
            return angle < 0.01f ? b : Slerp(a, b, maxDegrees / angle);
        }
        public static Quaternion Lerp(Quaternion a, Quaternion b, float t) =>
            new Quaternion(N.Quaternion.Lerp(a.Num, b.Num, Mathf.Clamp01(t)));
        public static Quaternion Slerp(Quaternion a, Quaternion b, float t) =>
            new Quaternion(N.Quaternion.Slerp(a.Num, b.Num, Mathf.Clamp01(t)));
        public static Quaternion Inverse(Quaternion q) => new Quaternion(N.Quaternion.Inverse(q.Num));

        public Vector3 eulerAngles
        {
            get
            {
                var sx = Mathf.Clamp(2f * (w * x - y * z), -1f, 1f);
                float ex = MathF.Asin(sx), ey, ez;
                if (MathF.Abs(sx) > 0.99999f)
                {
                    ey = MathF.Atan2(-2f * (x * z - w * y), 1f - 2f * (y * y + z * z));
                    ez = 0f;
                }
                else
                {
                    ey = MathF.Atan2(2f * (x * z + w * y), 1f - 2f * (x * x + y * y));
                    ez = MathF.Atan2(2f * (x * y + w * z), 1f - 2f * (x * x + z * z));
                }
                return new Vector3(Deg(ex), Deg(ey), Deg(ez));
            }
        }
        static float Deg(float r)
        {
            var d = r * Mathf.Rad2Deg;
            if (MathF.Abs(d) < 1E-04f) return 0f;
            return d < 0f ? d + 360f : d;
        }
        public static Quaternion operator *(Quaternion a, Quaternion b) => new Quaternion(N.Quaternion.Normalize(a.Num * b.Num));
        public static Vector3 operator *(Quaternion q, Vector3 v)
        {
            var r = N.Vector3.Transform(new N.Vector3(v.x, v.y, v.z), q.Num);
            return new Vector3(r.X, r.Y, r.Z);
        }
        public override string ToString() => $"({x:F5}, {y:F5}, {z:F5}, {w:F5})";
    }

    public struct Color
    {
        public float r, g, b, a;
        public Color(float r, float g, float b, float a = 1f) { this.r = r; this.g = g; this.b = b; this.a = a; }
        public static Color red => new Color(1, 0, 0);
        public static Color green => new Color(0, 1, 0);
        public static Color blue => new Color(0, 0, 1);
        public static Color white => new Color(1, 1, 1);
        public static Color black => new Color(0, 0, 0);
        public static Color yellow => new Color(1, 0.92156863f, 0.015686275f);
        public static Color cyan => new Color(0, 1, 1);
        public static Color magenta => new Color(1, 0, 1);
        public static Color gray => new Color(0.5f, 0.5f, 0.5f);
        public static Color Lerp(Color a, Color b, float t) => new Color(
            Mathf.Lerp(a.r, b.r, t), Mathf.Lerp(a.g, b.g, t), Mathf.Lerp(a.b, b.b, t), Mathf.Lerp(a.a, b.a, t));
        public override string ToString() => $"RGBA({r:F3}, {g:F3}, {b:F3}, {a:F3})";
    }

    public static class Random
    {
        static System.Random rng = new System.Random();
        public static void InitState(int seed) => rng = new System.Random(seed);
        public static float value => rng.NextSingle();
        public static float Range(float min, float max) => min + (max - min) * rng.NextSingle();
        public static int Range(int min, int maxExclusive) => maxExclusive <= min ? min : rng.Next(min, maxExclusive);
    }
}
