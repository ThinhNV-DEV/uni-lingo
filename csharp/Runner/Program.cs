using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;
using System.Text;
using System.Text.Json;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using UnityEngine;
using UnityEngine.Simulation;

[assembly: SupportedOSPlatform("browser")]

public static partial class Runner
{
    static readonly MetadataReference[] References = LoadReferences();
    static readonly CSharpParseOptions ParseOptions = new(LanguageVersion.CSharp9); // Unity 6 dùng C# 9
    static Assembly compiled;
    static int version;

    public static void Main() { }

    static MetadataReference[] LoadReferences()
    {
        var self = typeof(Runner).Assembly;
        return self.GetManifestResourceNames().Where(n => n.StartsWith("ref/")).Select(n =>
        {
            using var stream = self.GetManifestResourceStream(n);
            return (MetadataReference)MetadataReference.CreateFromStream(stream);
        }).ToArray();
    }

    /// <summary>Biên dịch code người học. Trả về JSON { ok, diagnostics }.</summary>
    [JSExport]
    public static string Compile(string code)
    {
        compiled = null;
        var options = new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary,
            optimizationLevel: OptimizationLevel.Release, concurrentBuild: false);
        var tree = CSharpSyntaxTree.ParseText(code, ParseOptions, "Script.cs");
        var compilation = CSharpCompilation.Create("Script" + ++version, new[] { tree }, References, options);

        var diagnostics = compilation.GetDiagnostics();
        var ok = !diagnostics.Any(d => d.Severity == DiagnosticSeverity.Error);
        if (ok)
        {
            var guarded = tree.WithRootAndOptions(new LoopGuardRewriter().Visit(tree.GetRoot()), ParseOptions);
            using var output = new MemoryStream();
            var result = compilation.ReplaceSyntaxTree(tree, guarded).Emit(output);
            ok = result.Success;
            if (ok) compiled = Assembly.Load(output.ToArray());
            else diagnostics = result.Diagnostics;
        }

        return Json(w =>
        {
            w.WriteStartObject();
            w.WriteBoolean("ok", ok);
            w.WriteStartArray("diagnostics");
            foreach (var d in diagnostics.Where(d => d.Severity >= DiagnosticSeverity.Warning)
                         .OrderByDescending(d => d.Severity).ThenBy(d => d.Location.SourceSpan.Start).Take(20))
            {
                var span = d.Location.GetLineSpan().Span;
                w.WriteStartObject();
                w.WriteString("id", d.Id);
                w.WriteString("severity", d.Severity == DiagnosticSeverity.Error ? "error" : "warning");
                w.WriteString("message", d.GetMessage());
                w.WriteNumber("line", span.Start.Line + 1);
                w.WriteNumber("column", span.Start.Character + 1);
                w.WriteNumber("from", d.Location.SourceSpan.Start);
                w.WriteNumber("to", d.Location.SourceSpan.End);
                w.WriteEndObject();
            }
            w.WriteEndArray();
            w.WriteEndObject();
        });
    }

    /// <summary>Dựng cảnh và gắn script. Trả về snapshot đầu tiên.</summary>
    [JSExport]
    public static string Load(string sceneJson)
    {
        World.Reset();
        using var doc = JsonDocument.Parse(sceneJson);
        var scripts = compiled is null ? new List<Type>() : compiled.GetTypes()
            .Where(t => !t.IsAbstract && typeof(MonoBehaviour).IsAssignableFrom(t)).ToList();
        inspected = 0;

        try
        {
            foreach (var o in doc.RootElement.GetProperty("objects").EnumerateArray())
            {
                var shape = Str(o, "shape") ?? "empty";
                var g = World.Spawn(Str(o, "name"), shape, Str(o, "tag"));
                if (o.TryGetProperty("position", out var p)) g.transform.position = Vec(p);
                if (o.TryGetProperty("rotation", out var r)) g.transform.eulerAngles = Vec(r);
                if (o.TryGetProperty("scale", out var s)) g.transform.localScale = Vec(s);
                if (Str(o, "color") is { } hex && g.GetComponent<Renderer>() is { } renderer)
                    renderer.material.color = Hex(hex);
                if (Str(o, "collider") is { } kind)
                {
                    Collider c = shape == "sphere" ? new SphereCollider() : new BoxCollider();
                    c.isTrigger = kind == "trigger";
                    World.Attach(g, c);
                }
                if (Flag(o, "rigidbody")) World.Attach(g, new Rigidbody());
                if (Flag(o, "script"))
                    foreach (var t in scripts) World.Attach(g, (MonoBehaviour)Activator.CreateInstance(t));
            }
        }
        catch (TargetInvocationException e) { return Snapshot(e.InnerException.GetType().Name, e.InnerException.Message); }
        if (doc.RootElement.TryGetProperty("edits", out var edits))
            foreach (var edit in edits.EnumerateArray()) Inspector.Apply(edit);
        if (doc.RootElement.TryGetProperty("inspect", out var id)) inspected = id.GetInt32();
        return compiled is not null && scripts.Count == 0 ? Snapshot("NoMonoBehaviour", "") : Snapshot(null, null);
    }

    static int inspected;

    /// <summary>Chọn object để snapshot kèm chi tiết các component của nó.</summary>
    [JSExport]
    public static string Inspect(int id)
    {
        inspected = id;
        return Snapshot(null, null);
    }

    /// <summary>Sửa một ô trong Inspector: { id, component, field, value }.</summary>
    [JSExport]
    public static string Edit(string json)
    {
        using var doc = JsonDocument.Parse(json);
        Inspector.Apply(doc.RootElement);
        return Snapshot(null, null);
    }

    /// <summary>Chạy một frame. keys: các KeyboardEvent.code đang giữ, cách nhau bằng dấu phẩy.</summary>
    [JSExport]
    public static string Step(double dt, string keys)
    {
        try
        {
            World.Step((float)dt, keys.Split(',', StringSplitOptions.RemoveEmptyEntries));
            return Snapshot(null, null);
        }
        catch (Exception e) { return Snapshot(e.GetType().Name, e.Message); }
    }

    static string Snapshot(string errorType, string errorMessage) => Json(w =>
    {
        w.WriteStartObject();
        w.WriteNumber("time", UnityEngine.Time.time);
        w.WriteStartArray("objects");
        foreach (var g in World.Objects)
        {
            var renderer = g.GetComponent<Renderer>();
            var t = g.transform; var c = renderer?.material.color ?? Color.white; var q = t.rotation;
            w.WriteStartObject();
            w.WriteNumber("id", World.IdOf(g));
            w.WriteBoolean("active", g.activeSelf);
            w.WriteBoolean("visible", g.activeSelf && renderer is { enabled: true });
            w.WriteString("name", g.name);
            w.WriteString("tag", g.tag);
            w.WriteString("shape", World.ShapeOf(g));
            Numbers(w, "position", t.position.x, t.position.y, t.position.z);
            Numbers(w, "rotation", q.x, q.y, q.z, q.w);
            Numbers(w, "scale", t.localScale.x, t.localScale.y, t.localScale.z);
            Numbers(w, "color", c.r, c.g, c.b, c.a);
            w.WriteEndObject();
        }
        w.WriteEndArray();
        foreach (var g in World.Objects)
            if (g.activeSelf && g.GetComponent<Camera>() is { enabled: true } camera)
            {
                w.WriteStartObject("camera");
                Pose(w, g.transform);
                w.WriteNumber("fov", Mathf.Clamp(camera.fieldOfView, 1f, 179f));
                Inspector.Write(w, "background", camera.backgroundColor);
                w.WriteEndObject();
                break;
            }
        foreach (var g in World.Objects)
            if (g.activeSelf && g.GetComponent<Light>() is { enabled: true } light)
            {
                w.WriteStartObject("light");
                Pose(w, g.transform);
                Inspector.Write(w, "color", light.color);
                w.WriteNumber("intensity", light.intensity);
                w.WriteEndObject();
                break;
            }
        foreach (var g in World.Objects)
            if (World.IdOf(g) == inspected) Inspector.WriteObject(w, g);
        w.WriteStartArray("logs");
        foreach (var (level, text) in World.logs)
        {
            w.WriteStartObject();
            w.WriteString("level", level);
            w.WriteString("text", text);
            w.WriteEndObject();
        }
        World.logs.Clear();
        w.WriteEndArray();
        if (errorType is not null)
        {
            w.WriteStartObject("error");
            w.WriteString("type", errorType);
            w.WriteString("message", errorMessage);
            w.WriteEndObject();
        }
        w.WriteEndObject();
    });

    static string Json(Action<Utf8JsonWriter> write)
    {
        using var stream = new MemoryStream();
        using (var w = new Utf8JsonWriter(stream)) write(w);
        return Encoding.UTF8.GetString(stream.GetBuffer(), 0, (int)stream.Length);
    }

    static void Pose(Utf8JsonWriter w, Transform t)
    {
        Numbers(w, "position", t.position.x, t.position.y, t.position.z);
        Numbers(w, "rotation", t.rotation.x, t.rotation.y, t.rotation.z, t.rotation.w);
    }

    // JSON không có NaN/Infinity
    internal static void Numbers(Utf8JsonWriter w, string name, params float[] values)
    {
        w.WriteStartArray(name);
        foreach (var v in values) w.WriteNumberValue(float.IsFinite(v) ? v : 0f);
        w.WriteEndArray();
    }

    static string Str(JsonElement e, string key) => e.TryGetProperty(key, out var v) ? v.GetString() : null;
    static bool Flag(JsonElement e, string key) => e.TryGetProperty(key, out var v) && v.GetBoolean();
    static Vector3 Vec(JsonElement e) => new(e[0].GetSingle(), e[1].GetSingle(), e[2].GetSingle());
    static Color Hex(string s)
    {
        var n = Convert.ToInt32(s.TrimStart('#'), 16);
        return new Color((n >> 16 & 255) / 255f, (n >> 8 & 255) / 255f, (n & 255) / 255f);
    }

    sealed class LoopGuardRewriter : CSharpSyntaxRewriter
    {
        static readonly StatementSyntax Tick =
            SyntaxFactory.ParseStatement("global::UnityEngine.Simulation.LoopGuard.Tick();");
        static BlockSyntax Guard(StatementSyntax body) => SyntaxFactory.Block(Tick, body);

        public override SyntaxNode VisitWhileStatement(WhileStatementSyntax node)
        {
            node = (WhileStatementSyntax)base.VisitWhileStatement(node);
            return node.WithStatement(Guard(node.Statement));
        }
        public override SyntaxNode VisitDoStatement(DoStatementSyntax node)
        {
            node = (DoStatementSyntax)base.VisitDoStatement(node);
            return node.WithStatement(Guard(node.Statement));
        }
        public override SyntaxNode VisitForStatement(ForStatementSyntax node)
        {
            node = (ForStatementSyntax)base.VisitForStatement(node);
            return node.WithStatement(Guard(node.Statement));
        }
        public override SyntaxNode VisitForEachStatement(ForEachStatementSyntax node)
        {
            node = (ForEachStatementSyntax)base.VisitForEachStatement(node);
            return node.WithStatement(Guard(node.Statement));
        }
    }
}
