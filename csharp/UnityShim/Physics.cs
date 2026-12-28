using System;
using System.Collections.Generic;
using UnityEngine.Simulation;

namespace UnityEngine
{
    public enum PhysicsMaterialCombine { Average = 0, Multiply = 1, Minimum = 2, Maximum = 3 }

    public sealed class PhysicsMaterial : Object
    {
        public float dynamicFriction { get; set; } = 0.6f;
        public float staticFriction { get; set; } = 0.6f;
        public float bounciness { get; set; }
        public PhysicsMaterialCombine frictionCombine { get; set; }
        public PhysicsMaterialCombine bounceCombine { get; set; }
        internal PhysicsMaterial Copy() => (PhysicsMaterial)MemberwiseClone();
    }

    public class Collider : Component
    {
        PhysicsMaterial surface = new PhysicsMaterial();
        public bool enabled { get; set; } = true;
        public bool isTrigger { get; set; }
        public PhysicsMaterial material { get => surface; set => surface = value ?? new PhysicsMaterial(); }
        public Rigidbody attachedRigidbody => Solver.OwnerOf(this);
        /// <summary>Vừa khít với hình của object, như khi bấm Add Component trong Unity.</summary>
        internal virtual void Fit(string shape) { }
        internal static Vector3 Bounds(string shape) =>
            shape is "capsule" or "cylinder" ? new Vector3(1, 2, 1) : shape == "plane" ? new Vector3(10, 0, 10) : Vector3.one;
    }
    public sealed class BoxCollider : Collider
    {
        public Vector3 center { get; set; }
        public Vector3 size { get; set; } = Vector3.one;
        internal override void Fit(string shape) => size = Bounds(shape);
    }
    public sealed class SphereCollider : Collider
    {
        public Vector3 center { get; set; }
        public float radius { get; set; } = 0.5f;
        internal override void Fit(string shape) { var b = Bounds(shape); radius = Mathf.Max(b.x, Mathf.Max(b.y, b.z)) * 0.5f; }
    }
    public sealed class CapsuleCollider : Collider
    {
        public Vector3 center { get; set; }
        public float radius { get; set; } = 0.5f;
        public float height { get; set; } = 2f;
        internal override void Fit(string shape) { var b = Bounds(shape); radius = b.x * 0.5f; height = b.y; }
    }
    /// <summary>Theo đúng hình của object.</summary>
    public sealed class MeshCollider : Collider { }

    public struct ContactPoint
    {
        public Vector3 point { get; internal set; }
        /// <summary>Hướng từ vật kia tới vật này.</summary>
        public Vector3 normal { get; internal set; }
        public Collider thisCollider { get; internal set; }
        public Collider otherCollider { get; internal set; }
    }

    public sealed class Collision
    {
        public Collider collider { get; internal set; }
        public Rigidbody rigidbody => collider.attachedRigidbody;
        public GameObject gameObject => rigidbody ? rigidbody.gameObject : collider.gameObject;
        public Transform transform => gameObject.transform;
        public Vector3 relativeVelocity { get; internal set; }
        public ContactPoint[] contacts { get; internal set; }
        public int contactCount => contacts.Length;
        public ContactPoint GetContact(int index) => contacts[index];
    }

    public enum ForceMode { Force = 0, Impulse = 1, VelocityChange = 2, Acceleration = 5 }
    public enum CollisionDetectionMode { Discrete = 0, Continuous = 1, ContinuousDynamic = 2, ContinuousSpeculative = 3 }
    [Flags]
    public enum RigidbodyConstraints
    {
        None = 0,
        FreezePositionX = 2, FreezePositionY = 4, FreezePositionZ = 8, FreezePosition = 14,
        FreezeRotationX = 16, FreezeRotationY = 32, FreezeRotationZ = 64, FreezeRotation = 112,
        FreezeAll = 126,
    }

    public sealed class Rigidbody : Component
    {
        // Lực được cộng dồn, tới bước vật lý kế tiếp mới có tác dụng như Unity
        internal Vector3 push, twist, spin;
        internal Vector3? moveTarget;
        internal Quaternion? turnTarget;
        public float mass { get; set; } = 1f;
        public float linearDamping { get; set; }
        public float angularDamping { get; set; } = 0.05f;
        public bool useGravity { get; set; } = true;
        public bool isKinematic { get; set; }
        public CollisionDetectionMode collisionDetectionMode { get; set; }
        public RigidbodyConstraints constraints { get; set; }
        public bool freezeRotation
        {
            get => (constraints & RigidbodyConstraints.FreezeRotation) == RigidbodyConstraints.FreezeRotation;
            set => constraints = value ? constraints | RigidbodyConstraints.FreezeRotation : constraints & ~RigidbodyConstraints.FreezeRotation;
        }
        public float maxAngularVelocity { get; set; } = 7f;
        public Vector3 linearVelocity { get; set; }
        /// <summary>Tốc độ xoay, radian mỗi giây.</summary>
        public Vector3 angularVelocity { get; set; }
        public Vector3 position { get => transform.position; set => transform.position = value; }
        public Quaternion rotation { get => transform.rotation; set => transform.rotation = value; }
        public Vector3 worldCenterOfMass => Solver.CenterOf(this);
        public void MovePosition(Vector3 target) => moveTarget = target;
        public void MoveRotation(Quaternion target) => turnTarget = target;
        public void AddForce(float x, float y, float z, ForceMode mode = ForceMode.Force) =>
            AddForce(new Vector3(x, y, z), mode);
        public void AddForce(Vector3 force, ForceMode mode = ForceMode.Force)
        {
            if (!isKinematic) push += mode is ForceMode.Force or ForceMode.Impulse ? Timed(force, mode) / Mathf.Max(mass, 1E-07f) : Timed(force, mode);
        }
        public void AddRelativeForce(Vector3 force, ForceMode mode = ForceMode.Force) => AddForce(rotation * force, mode);
        public void AddTorque(float x, float y, float z, ForceMode mode = ForceMode.Force) => AddTorque(new Vector3(x, y, z), mode);
        public void AddTorque(Vector3 torque, ForceMode mode = ForceMode.Force)
        {
            if (isKinematic) return;
            if (mode is ForceMode.Force or ForceMode.Impulse) twist += Timed(torque, mode); else spin += Timed(torque, mode);
        }
        public void AddForceAtPosition(Vector3 force, Vector3 position, ForceMode mode = ForceMode.Force)
        {
            AddForce(force, mode);
            AddTorque(Vector3.Cross(position - worldCenterOfMass, force), mode);
        }
        public void AddExplosionForce(float force, Vector3 center, float radius, float upwards = 0f, ForceMode mode = ForceMode.Force)
        {
            var away = worldCenterOfMass - center;
            var fade = radius <= 0f ? 1f : 1f - away.magnitude / radius;
            if (fade > 0f) AddForce((away + Vector3.up * upwards).normalized * (force * fade), mode);
        }
        static Vector3 Timed(Vector3 v, ForceMode mode) =>
            mode is ForceMode.Force or ForceMode.Acceleration ? v * Time.fixedDeltaTime : v;
    }

    public struct RaycastHit
    {
        public Vector3 point { get; internal set; }
        public Vector3 normal { get; internal set; }
        public float distance { get; internal set; }
        public Collider collider { get; internal set; }
        public Transform transform => rigidbody ? rigidbody.transform : collider ? collider.transform : null;
        public Rigidbody rigidbody => collider ? collider.attachedRigidbody : null;
    }

    public struct Ray
    {
        public Vector3 origin { get; set; }
        public Vector3 direction { get; set; }
        public Ray(Vector3 origin, Vector3 direction) { this.origin = origin; this.direction = direction.normalized; }
        public Vector3 GetPoint(float distance) => origin + direction * distance;
    }

    public static class Physics
    {
        public static Vector3 gravity { get; set; } = new Vector3(0, -9.81f, 0);
        public static bool Raycast(Vector3 origin, Vector3 direction, float maxDistance = Mathf.Infinity) =>
            Raycast(origin, direction, out _, maxDistance);
        public static bool Raycast(Vector3 origin, Vector3 direction, out RaycastHit hit, float maxDistance = Mathf.Infinity) =>
            Solver.Raycast(origin, direction, maxDistance, out hit);
        public static bool Raycast(Ray ray, float maxDistance = Mathf.Infinity) => Raycast(ray.origin, ray.direction, maxDistance);
        public static bool Raycast(Ray ray, out RaycastHit hit, float maxDistance = Mathf.Infinity) =>
            Raycast(ray.origin, ray.direction, out hit, maxDistance);
        public static Collider[] OverlapSphere(Vector3 center, float radius) => Solver.OverlapSphere(center, radius);
        public static bool CheckSphere(Vector3 center, float radius) => OverlapSphere(center, radius).Length > 0;
    }
}
