using System;
using System.Collections;
using System.Collections.Generic;
using System.Reflection;

namespace UnityEngine.Simulation
{
    /// <summary>Instantiate: chép object cùng con cháu, các tham chiếu nội bộ trỏ sang bản mới.</summary>
    static class Cloner
    {
        public static Object Clone(Object original, Transform parent, Vector3? position = null, Quaternion? rotation = null)
        {
            if (!original) throw new ArgumentException("The Object you want to instantiate is null.");
            var source = original as GameObject ?? ((Component)original).gameObject;
            var twins = new Dictionary<Object, Object>();
            var clone = Copy(source, twins);
            clone.name = source.name + "(Clone)";
            foreach (var (old, twin) in twins) if (old is Component c && old is not Transform) CopyFields(c, twin, twins);

            var t = clone.transform;
            t.SetParent(parent ? parent : null, false);
            if (position is { } p) t.position = p;
            if (rotation is { } r) t.rotation = r;
            World.Awaken(clone);
            return twins[original];
        }

        static GameObject Copy(GameObject g, Dictionary<Object, Object> twins)
        {
            var clone = World.Create(g.name, g.shape, g.tag);
            clone.SetActive(g.activeSelf);
            twins[g] = clone;
            twins[g.transform] = clone.transform;
            (clone.transform.localPosition, clone.transform.localRotation, clone.transform.localScale) =
                (g.transform.localPosition, g.transform.localRotation, g.transform.localScale);
            foreach (var c in g.components)
                if (c is not Transform && !c.destroyed) twins[c] = clone.AddComponent((Component)Activator.CreateInstance(c.GetType()));
            foreach (var child in g.transform.children) Copy(child.gameObject, twins).transform.SetParent(clone.transform, false);
            return clone;
        }

        static void CopyFields(Component from, Object to, Dictionary<Object, Object> twins)
        {
            var script = from is MonoBehaviour;
            for (var type = from.GetType(); type != typeof(Component) && type != typeof(MonoBehaviour); type = type.BaseType)
                foreach (var f in type.GetFields(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly))
                {
                    // Unity chỉ chép những biến hiện trong Inspector, biến private bắt đầu lại từ đầu
                    if (script && !f.IsPublic && f.GetCustomAttribute<SerializeField>() is null || script && f.IsInitOnly) continue;
                    var value = f.GetValue(from);
                    if (value is Material m) ((Renderer)to).material.color = m.color;
                    else if (value is PhysicsMaterial pm) f.SetValue(to, pm.Copy());
                    else f.SetValue(to, Twin(value, twins));
                }
            if (script) ((Behaviour)to).enabled = ((Behaviour)from).enabled;
        }

        static object Twin(object value, Dictionary<Object, Object> twins)
        {
            if (value is Object o) return twins.TryGetValue(o, out var twin) ? twin : o;
            if (value is Array { Rank: 1 } a)
            {
                var copy = (Array)a.Clone();
                for (var i = 0; i < copy.Length; i++) copy.SetValue(Twin(a.GetValue(i), twins), i);
                return copy;
            }
            if (value is IList list && value.GetType().IsGenericType && value.GetType().GetGenericTypeDefinition() == typeof(List<>))
            {
                var copy = (IList)Activator.CreateInstance(value.GetType());
                foreach (var item in list) copy.Add(Twin(item, twins));
                return copy;
            }
            return value;
        }
    }
}
