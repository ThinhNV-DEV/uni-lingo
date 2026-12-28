using System;
using System.Collections.Generic;
using UnityEngine.Simulation;

namespace UnityEngine
{
    public class Object
    {
        internal bool destroyed;
        public virtual string name { get; set; }

        // Giống Unity: object đã Destroy thì == null trả về true
        public static bool operator ==(Object a, Object b) =>
            Dead(a) ? Dead(b) : !Dead(b) && ReferenceEquals(a, b);
        public static bool operator !=(Object a, Object b) => !(a == b);
        public static implicit operator bool(Object o) => !Dead(o);
        static bool Dead(Object o) => o is null || o.destroyed;
        public override bool Equals(object o) => o is Object u && this == u;
        public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);
        public override string ToString() => $"{name} ({GetType().Name})";

        public static void Destroy(Object target) => World.Destroy(target, 0f);
        public static void Destroy(Object target, float delay) => World.Destroy(target, delay);
        public static void print(object message) => Debug.Log(message);
    }

    public class Component : Object
    {
        public GameObject gameObject { get; internal set; }
        public Transform transform => gameObject.transform;
        public string tag { get => gameObject.tag; set => gameObject.tag = value; }
        public override string name { get => gameObject.name; set => gameObject.name = value; }
        public T GetComponent<T>() => gameObject.GetComponent<T>();
        public bool TryGetComponent<T>(out T component) => gameObject.TryGetComponent(out component);
        public bool CompareTag(string tag) => gameObject.CompareTag(tag);
    }

    public class Behaviour : Component
    {
        public bool enabled { get; set; } = true;
        public bool isActiveAndEnabled => enabled && gameObject.activeSelf;
    }

    public class MonoBehaviour : Behaviour
    {
        internal bool awoken, started;
    }

    public enum Space { World, Self }

    public sealed class Transform : Component
    {
        public Vector3 position { get; set; }
        public Quaternion rotation { get; set; } = Quaternion.identity;
        public Vector3 localScale { get; set; } = Vector3.one;
        public Vector3 localPosition { get => position; set => position = value; }
        public Quaternion localRotation { get => rotation; set => rotation = value; }
        public Vector3 eulerAngles { get => rotation.eulerAngles; set => rotation = Quaternion.Euler(value); }
        public Vector3 localEulerAngles { get => eulerAngles; set => eulerAngles = value; }
        public Vector3 forward => rotation * Vector3.forward;
        public Vector3 right => rotation * Vector3.right;
        public Vector3 up => rotation * Vector3.up;

        public void Translate(Vector3 delta, Space relativeTo = Space.Self) =>
            position += relativeTo == Space.Self ? rotation * delta : delta;
        public void Translate(float x, float y, float z, Space relativeTo = Space.Self) =>
            Translate(new Vector3(x, y, z), relativeTo);
        public void Rotate(Vector3 euler, Space relativeTo = Space.Self)
        {
            var q = Quaternion.Euler(euler);
            rotation = relativeTo == Space.Self ? rotation * q : q * rotation;
        }
        public void Rotate(float x, float y, float z, Space relativeTo = Space.Self) =>
            Rotate(new Vector3(x, y, z), relativeTo);
        public void Rotate(Vector3 axis, float angle, Space relativeTo = Space.Self)
        {
            var q = Quaternion.AngleAxis(angle, axis);
            rotation = relativeTo == Space.Self ? rotation * q : q * rotation;
        }
    }

    public sealed class GameObject : Object
    {
        internal readonly List<Component> components = new List<Component>();
        internal int id;
        internal string shape = "empty";
        public string tag { get; set; } = "Untagged";
        public bool activeSelf { get; private set; } = true;
        public bool activeInHierarchy => activeSelf;
        public Transform transform { get; }

        public GameObject() : this("New Game Object") { }
        public GameObject(string name)
        {
            this.name = name;
            transform = new Transform { gameObject = this };
            components.Add(transform);
            World.Add(this);
        }
        public void SetActive(bool value) => activeSelf = value;
        public bool CompareTag(string tag) => this.tag == tag;
        public T GetComponent<T>()
        {
            foreach (var c in components) if (c is T t && !c.destroyed) return t;
            return default;
        }
        public bool TryGetComponent<T>(out T component)
        {
            component = GetComponent<T>();
            return component != null;
        }
        public T AddComponent<T>() where T : Component, new() => (T)AddComponent(new T());
        internal Component AddComponent(Component c)
        {
            c.gameObject = this;
            components.Add(c);
            return c;
        }
        public static GameObject Find(string name) => World.Find(g => g.name == name);
        public static GameObject FindWithTag(string tag) => World.Find(g => g.tag == tag);
        public static GameObject FindGameObjectWithTag(string tag) => FindWithTag(tag);
    }

    public sealed class Material : Object { public Color color { get; set; } = Color.white; }
    public class Renderer : Component
    {
        public bool enabled { get; set; } = true;
        public Material material { get; } = new Material();
    }
    public sealed class MeshRenderer : Renderer { }

    public sealed class Camera : Behaviour
    {
        public static Camera main => GameObject.FindWithTag("MainCamera")?.GetComponent<Camera>();
        public float fieldOfView { get; set; } = 60f;
        public Color backgroundColor { get; set; } = new Color(0.81f, 0.9f, 1f);
    }

    public sealed class Light : Behaviour
    {
        public Color color { get; set; } = new Color(1f, 0.957f, 0.87f);
        public float intensity { get; set; } = 1f;
    }

    public class Collider : Component
    {
        public bool enabled { get; set; } = true;
        public bool isTrigger { get; set; }
    }
    public sealed class BoxCollider : Collider { }
    public sealed class SphereCollider : Collider { }

    public sealed class Collision
    {
        public Collider collider { get; internal set; }
        public GameObject gameObject => collider.gameObject;
        public Transform transform => collider.transform;
    }

    public enum ForceMode { Force = 0, Impulse = 1, VelocityChange = 2, Acceleration = 5 }

    public sealed class Rigidbody : Component
    {
        internal Vector3 pendingVelocity;
        internal Vector3? moveTarget;
        public float mass { get; set; } = 1f;
        public float linearDamping { get; set; }
        public bool useGravity { get; set; } = true;
        public bool isKinematic { get; set; }
        public Vector3 linearVelocity { get; set; }
        public Vector3 position { get => transform.position; set => transform.position = value; }
        public void MovePosition(Vector3 target) => moveTarget = target;
        public void AddForce(float x, float y, float z, ForceMode mode = ForceMode.Force) =>
            AddForce(new Vector3(x, y, z), mode);
        public void AddForce(Vector3 force, ForceMode mode = ForceMode.Force)
        {
            if (isKinematic) return;
            pendingVelocity += mode switch
            {
                ForceMode.Impulse => force / mass,
                ForceMode.VelocityChange => force,
                ForceMode.Acceleration => force * Time.fixedDeltaTime,
                _ => force / mass * Time.fixedDeltaTime,
            };
        }
    }

    public static class Physics { public static Vector3 gravity { get; set; } = new Vector3(0, -9.81f, 0); }

    public static class Time
    {
        internal static float frameDelta;
        internal static bool inFixed;
        public static float time { get; internal set; }
        public static int frameCount { get; internal set; }
        public static float fixedDeltaTime { get; } = 0.02f;
        public static float deltaTime => inFixed ? fixedDeltaTime : frameDelta;
        public static float timeScale { get; set; } = 1f;
    }

    public static class Debug
    {
        public static void Log(object message) => World.Log("log", message);
        public static void LogWarning(object message) => World.Log("warning", message);
        public static void LogError(object message) => World.Log("error", message);
    }

    [AttributeUsage(AttributeTargets.Field)] public sealed class SerializeField : Attribute { }
    [AttributeUsage(AttributeTargets.Field)] public sealed class HeaderAttribute : Attribute { public readonly string header; public HeaderAttribute(string header) { this.header = header; } }
    [AttributeUsage(AttributeTargets.Field)] public sealed class HideInInspector : Attribute { }
    [AttributeUsage(AttributeTargets.Field)] public sealed class TooltipAttribute : Attribute { public TooltipAttribute(string t) { } }
    [AttributeUsage(AttributeTargets.Field)] public sealed class RangeAttribute : Attribute { public readonly float min, max; public RangeAttribute(float min, float max) { this.min = min; this.max = max; } }
    [AttributeUsage(AttributeTargets.Class, AllowMultiple = true)]
    public sealed class RequireComponent : Attribute { public RequireComponent(Type t) { } }
}

namespace UnityEngine.InputSystem
{
    public sealed class KeyControl
    {
        readonly string code;
        internal KeyControl(string code) { this.code = code; }
        public bool isPressed => World.keys.Contains(code);
        public bool wasPressedThisFrame => World.keys.Contains(code) && !World.previousKeys.Contains(code);
        public bool wasReleasedThisFrame => !World.keys.Contains(code) && World.previousKeys.Contains(code);
    }

    // Tên phím khớp KeyboardEvent.code của trình duyệt
    public sealed class Keyboard
    {
        public static Keyboard current { get; } = new Keyboard();
        public KeyControl wKey { get; } = new KeyControl("KeyW");
        public KeyControl aKey { get; } = new KeyControl("KeyA");
        public KeyControl sKey { get; } = new KeyControl("KeyS");
        public KeyControl dKey { get; } = new KeyControl("KeyD");
        public KeyControl eKey { get; } = new KeyControl("KeyE");
        public KeyControl rKey { get; } = new KeyControl("KeyR");
        public KeyControl spaceKey { get; } = new KeyControl("Space");
        public KeyControl enterKey { get; } = new KeyControl("Enter");
        public KeyControl leftShiftKey { get; } = new KeyControl("ShiftLeft");
        public KeyControl upArrowKey { get; } = new KeyControl("ArrowUp");
        public KeyControl downArrowKey { get; } = new KeyControl("ArrowDown");
        public KeyControl leftArrowKey { get; } = new KeyControl("ArrowLeft");
        public KeyControl rightArrowKey { get; } = new KeyControl("ArrowRight");
    }
}
