using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Text.Json;
using UnityEngine;
using UnityEngine.Simulation;

/// <summary>Đọc và ghi các ô của cửa sổ Inspector trên object thật đang chạy.</summary>
static class Inspector
{
    static readonly Dictionary<Type, string[]> BuiltIn = new()
    {
        [typeof(Transform)] = new[] { "localPosition", "localEulerAngles", "localScale" },
        [typeof(BoxCollider)] = Surface("center", "size"),
        [typeof(SphereCollider)] = Surface("center", "radius"),
        [typeof(CapsuleCollider)] = Surface("center", "radius", "height"),
        [typeof(MeshCollider)] = Surface(),
        [typeof(Rigidbody)] = new[] { "mass", "linearDamping", "angularDamping", "useGravity", "isKinematic", "collisionDetectionMode", "constraints", "linearVelocity", "angularVelocity" },
        [typeof(Camera)] = new[] { "backgroundColor", "fieldOfView" },
        [typeof(Light)] = new[] { "color", "intensity" },
    };

    // Trong Unity, ma sát và độ nảy nằm ở asset Physics Material; ở đây sửa thẳng trên collider cho gọn
    static string[] Surface(params string[] size) =>
        new[] { "isTrigger" }.Concat(size).Concat(new[] { "material.dynamicFriction", "material.bounciness", "material.frictionCombine", "material.bounceCombine" }).ToArray();

    /// <summary>"material.bounciness" là thuộc tính bounciness của material.</summary>
    static (object owner, PropertyInfo property) Locate(object c, string path)
    {
        foreach (var name in path.Split('.').SkipLast(1)) c = c?.GetType().GetProperty(name)?.GetValue(c);
        return (c, c?.GetType().GetProperty(path.Split('.')[^1]));
    }

    // Unity hiện các trường public và các trường private có [SerializeField]
    static IEnumerable<FieldInfo> ScriptFields(Type type)
    {
        var chain = new Stack<Type>();
        for (var t = type; t != typeof(MonoBehaviour); t = t.BaseType) chain.Push(t);
        return chain.SelectMany(t => t.GetFields(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly))
            .Where(f => !f.IsInitOnly && !f.IsNotSerialized && f.GetCustomAttribute<HideInInspector>() is null
                && (f.IsPublic || f.GetCustomAttribute<SerializeField>() is not null) && KindOf(f.FieldType) is not null);
    }

    static string KindOf(Type t) =>
        t == typeof(float) || t == typeof(double) ? "float" :
        t == typeof(int) ? "int" :
        t == typeof(bool) ? "bool" :
        t == typeof(string) ? "string" :
        t == typeof(Vector3) ? "vector3" :
        t == typeof(Vector2) ? "vector2" :
        t == typeof(Color) ? "color" :
        t == typeof(RigidbodyConstraints) ? "constraints" :
        t.IsEnum ? "enum" :
        t == typeof(GameObject) || typeof(Component).IsAssignableFrom(t) ? "object" : null;

    public static void WriteObject(Utf8JsonWriter w, GameObject g)
    {
        w.WriteStartObject("inspected");
        w.WriteNumber("id", World.IdOf(g));
        w.WriteStartArray("components");
        foreach (var c in World.ComponentsOf(g))
        {
            if (!World.IsAlive(c)) continue;
            var script = c is MonoBehaviour;
            w.WriteStartObject();
            w.WriteString("type", c.GetType().Name);
            w.WriteBoolean("script", script);
            if (c.GetType().GetProperty("enabled") is { } enabled) w.WriteBoolean("enabled", (bool)enabled.GetValue(c));
            w.WriteStartArray("fields");
            if (script) foreach (var f in ScriptFields(c.GetType())) WriteField(w, f.Name, f.FieldType, f.GetValue(c), f);
            else if (c is Renderer renderer) WriteField(w, "color", typeof(Color), renderer.material.color, null);
            else if (BuiltIn.TryGetValue(c.GetType(), out var names))
                foreach (var name in names)
                {
                    var (owner, p) = Locate(c, name);
                    WriteField(w, name, p.PropertyType, p.GetValue(owner), null);
                }
            w.WriteEndArray();
            w.WriteEndObject();
        }
        w.WriteEndArray();
        w.WriteEndObject();
    }

    static void WriteField(Utf8JsonWriter w, string name, Type type, object value, FieldInfo field)
    {
        w.WriteStartObject();
        w.WriteString("name", name);
        w.WriteString("kind", KindOf(type));
        switch (value)
        {
            case float v: w.WriteNumber("value", float.IsFinite(v) ? v : 0f); break;
            case double v: w.WriteNumber("value", double.IsFinite(v) ? v : 0d); break;
            case int v: w.WriteNumber("value", v); break;
            case bool v: w.WriteBoolean("value", v); break;
            case Vector3 v: Runner.Numbers(w, "value", v.x, v.y, v.z); break;
            case Vector2 v: Runner.Numbers(w, "value", v.x, v.y); break;
            case Color v: Write(w, "value", v); break;
            case RigidbodyConstraints v: w.WriteNumber("value", (int)v); break;
            case Enum v:
                w.WriteString("value", v.ToString());
                w.WriteStartArray("options");
                foreach (var n in Enum.GetNames(type)) w.WriteStringValue(n);
                w.WriteEndArray();
                break;
            default:
                if (type == typeof(string)) { w.WriteString("value", (string)value ?? ""); break; }
                var target = value as GameObject ?? (value as Component)?.gameObject;
                w.WriteNumber("value", World.IsAlive(target) ? World.IdOf(target) : 0);
                w.WriteString("type", type.Name);
                w.WriteStartArray("options");
                foreach (var g in World.InOrder()) if (Resolve(g, type) is not null) w.WriteNumberValue(World.IdOf(g));
                w.WriteEndArray();
                break;
        }
        if (field?.GetCustomAttribute<HeaderAttribute>() is { } header) w.WriteString("header", header.header);
        if (field?.GetCustomAttribute<RangeAttribute>() is { } range) Runner.Numbers(w, "range", range.min, range.max);
        w.WriteEndObject();
    }

    public static void Write(Utf8JsonWriter w, string name, Color c) => Runner.Numbers(w, name, c.r, c.g, c.b, c.a);

    static object Resolve(GameObject g, Type type) =>
        type == typeof(GameObject) ? g : World.ComponentsOf(g).FirstOrDefault(c => type.IsInstanceOfType(c));

    /// <summary>Bỏ qua ô không còn tồn tại, ví dụ người học vừa đổi tên biến trong code.</summary>
    public static void Apply(JsonElement edit)
    {
        var id = edit.GetProperty("id").GetInt32();
        var g = World.Objects.FirstOrDefault(o => World.IdOf(o) == id);
        if (g is null) return;
        var type = edit.GetProperty("component").GetString();
        var name = edit.GetProperty("field").GetString();
        var value = edit.GetProperty("value");
        if (type == "GameObject")
        {
            if (name == "active") g.SetActive(value.GetBoolean());
            else if (name == "name") g.name = value.GetString();
            else if (name == "tag") g.tag = value.GetString();
            return;
        }

        var c = World.ComponentsOf(g).FirstOrDefault(x => x.GetType().Name == type);
        if (c is null) return;
        if (c is Transform t && name == "localEulerAngles" && value.GetArrayLength() == 4)
        {
            t.localRotation = new Quaternion(F(value, 0), F(value, 1), F(value, 2), F(value, 3));
            return;
        }
        if (c is Renderer r && name == "color") { r.material.color = (Color)Read(value, typeof(Color)); return; }

        var field = c is MonoBehaviour && name != "enabled" ? ScriptFields(c.GetType()).FirstOrDefault(f => f.Name == name) : null;
        var (owner, property) = field is null ? Locate(c, name) : (null, null);
        var target = field?.FieldType ?? property?.PropertyType;
        if (target is null) return;
        try
        {
            var parsed = Read(value, target);
            if (field is not null) field.SetValue(c, parsed); else property.SetValue(owner, parsed);
        }
        catch (Exception e) when (e is InvalidOperationException or FormatException or ArgumentException) { } // Biến đã đổi kiểu
    }

    static float F(JsonElement e, int i) => e[i].GetSingle();

    static object Read(JsonElement e, Type t)
    {
        if (t == typeof(float)) return e.GetSingle();
        if (t == typeof(double)) return e.GetDouble();
        if (t == typeof(int)) return e.GetInt32();
        if (t == typeof(bool)) return e.GetBoolean();
        if (t == typeof(string)) return e.GetString();
        if (t == typeof(Vector3)) return new Vector3(F(e, 0), F(e, 1), F(e, 2));
        if (t == typeof(Vector2)) return new Vector2(F(e, 0), F(e, 1));
        if (t == typeof(Color)) return new Color(F(e, 0), F(e, 1), F(e, 2), F(e, 3));
        if (t == typeof(RigidbodyConstraints)) return (RigidbodyConstraints)(e.GetInt32() & 126);
        if (t.IsEnum) return Enum.Parse(t, e.GetString());
        var id = e.GetInt32();
        var g = World.Objects.FirstOrDefault(o => World.IdOf(o) == id);
        return g is null ? null : Resolve(g, t);
    }
}
