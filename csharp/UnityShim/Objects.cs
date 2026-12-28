using System;
using System.Collections;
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

        public static T Instantiate<T>(T original) where T : Object => (T)Cloner.Clone(original, null);
        public static T Instantiate<T>(T original, Transform parent) where T : Object => (T)Cloner.Clone(original, parent);
        public static T Instantiate<T>(T original, Vector3 position, Quaternion rotation, Transform parent = null) where T : Object =>
            (T)Cloner.Clone(original, parent, position, rotation);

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
        public T[] GetComponents<T>() => gameObject.GetComponents<T>();
        public T GetComponentInChildren<T>() => gameObject.GetComponentInChildren<T>();
        public T GetComponentInParent<T>() => gameObject.GetComponentInParent<T>();
        public T[] GetComponentsInChildren<T>() => gameObject.GetComponentsInChildren<T>();
        public bool CompareTag(string tag) => gameObject.CompareTag(tag);
    }

    public class Behaviour : Component
    {
        public bool enabled { get; set; } = true;
        public bool isActiveAndEnabled => enabled && gameObject.activeInHierarchy;
    }

    public class YieldInstruction { }
    public sealed class WaitForSeconds : YieldInstruction
    {
        internal readonly float seconds;
        public WaitForSeconds(float seconds) { this.seconds = seconds; }
    }
    public sealed class Coroutine : YieldInstruction
    {
        internal readonly IEnumerator routine;
        internal bool done;
        internal int tick;
        internal float wakeAt;
        internal Coroutine waitFor;
        internal Coroutine(IEnumerator routine) { this.routine = routine; }
    }

    public class MonoBehaviour : Behaviour
    {
        internal bool awoken, started;
        internal readonly List<Coroutine> coroutines = new List<Coroutine>();
        public Coroutine StartCoroutine(IEnumerator routine)
        {
            var c = new Coroutine(routine);
            coroutines.Add(c);
            World.Advance(c); // Chạy ngay tới yield đầu tiên
            return c;
        }
        public void StopCoroutine(Coroutine c) { if (c != null) c.done = true; }
        public void StopAllCoroutines() { foreach (var c in coroutines) c.done = true; }
    }

    public enum PrimitiveType { Sphere, Capsule, Cylinder, Cube, Plane }

    public sealed class GameObject : Object
    {
        internal readonly List<Component> components = new List<Component>();
        internal int id;
        internal string shape = "empty";
        public string tag { get; set; } = "Untagged";
        public bool activeSelf { get; private set; } = true;
        public bool activeInHierarchy
        {
            get
            {
                for (var t = transform; t is not null; t = t.above) if (!t.gameObject.activeSelf) return false;
                return true;
            }
        }
        public Transform transform { get; }

        public GameObject() : this("New Game Object") { }
        public GameObject(string name)
        {
            this.name = name;
            transform = new Transform { gameObject = this };
            components.Add(transform);
            World.Add(this);
        }
        public void SetActive(bool value) { activeSelf = value; if (value) World.Awaken(this); }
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
        public T[] GetComponents<T>()
        {
            var found = new List<T>();
            foreach (var c in components) if (c is T t && !c.destroyed) found.Add(t);
            return found.ToArray();
        }
        public T GetComponentInParent<T>()
        {
            for (var t = transform; t is not null; t = t.above) if (t.gameObject.GetComponent<T>() is { } found) return found;
            return default;
        }
        public T GetComponentInChildren<T>()
        {
            foreach (var g in Family()) if (g.activeInHierarchy && g.GetComponent<T>() is { } found) return found;
            return default;
        }
        public T[] GetComponentsInChildren<T>()
        {
            var found = new List<T>();
            foreach (var g in Family()) if (g.activeInHierarchy) found.AddRange(g.GetComponents<T>());
            return found.ToArray();
        }
        /// <summary>Object này rồi tới con cháu, theo thứ tự trong Hierarchy.</summary>
        internal IEnumerable<GameObject> Family()
        {
            yield return this;
            foreach (var child in transform.children.ToArray())
                foreach (var g in child.gameObject.Family()) yield return g;
        }
        public T AddComponent<T>() where T : Component, new()
        {
            var c = (T)World.Attach(this, new T());
            World.Awaken(this);
            return c;
        }
        public static GameObject CreatePrimitive(PrimitiveType type)
        {
            var g = World.Spawn(type.ToString(), type.ToString().ToLowerInvariant(), null);
            World.Attach(g, type switch
            {
                PrimitiveType.Sphere => new SphereCollider(),
                PrimitiveType.Capsule or PrimitiveType.Cylinder => new CapsuleCollider(),
                PrimitiveType.Plane => new MeshCollider(),
                _ => new BoxCollider(),
            });
            return g;
        }
        internal Component AddComponent(Component c)
        {
            c.gameObject = this;
            components.Add(c);
            return c;
        }
        public static GameObject Find(string name) => World.Find(g => g.name == name);
        public static GameObject FindWithTag(string tag) => World.Find(g => g.tag == tag);
        public static GameObject FindGameObjectWithTag(string tag) => FindWithTag(tag);
        public static GameObject[] FindGameObjectsWithTag(string tag) => World.FindAll(g => g.tag == tag);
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
    public sealed class RequireComponent : Attribute { internal readonly Type type; public RequireComponent(Type t) { type = t; } }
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
        public KeyControl qKey { get; } = new KeyControl("KeyQ");
        public KeyControl fKey { get; } = new KeyControl("KeyF");
        public KeyControl spaceKey { get; } = new KeyControl("Space");
        public KeyControl enterKey { get; } = new KeyControl("Enter");
        public KeyControl leftShiftKey { get; } = new KeyControl("ShiftLeft");
        public KeyControl upArrowKey { get; } = new KeyControl("ArrowUp");
        public KeyControl downArrowKey { get; } = new KeyControl("ArrowDown");
        public KeyControl leftArrowKey { get; } = new KeyControl("ArrowLeft");
        public KeyControl rightArrowKey { get; } = new KeyControl("ArrowRight");
    }
}
