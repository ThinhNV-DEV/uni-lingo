using System.Collections;
using System.Collections.Generic;

namespace UnityEngine
{
    public enum Space { World, Self }

    public sealed class Transform : Component, IEnumerable
    {
        internal Transform above;
        internal readonly List<Transform> children = new List<Transform>();

        public Vector3 localPosition { get; set; }
        public Quaternion localRotation { get; set; } = Quaternion.identity;
        public Vector3 localScale { get; set; } = Vector3.one;

        public Vector3 position
        {
            get => above is null ? localPosition : above.TransformPoint(localPosition);
            set => localPosition = above is null ? value : above.InverseTransformPoint(value);
        }
        public Quaternion rotation
        {
            get => above is null ? localRotation : above.rotation * localRotation;
            set => localRotation = above is null ? value : Quaternion.Inverse(above.rotation) * value;
        }
        /// <summary>Gần đúng khi cha vừa xoay vừa bị kéo méo, giống Unity.</summary>
        public Vector3 lossyScale => above is null ? localScale : Vector3.Scale(above.lossyScale, localScale);
        public Vector3 eulerAngles { get => rotation.eulerAngles; set => rotation = Quaternion.Euler(value); }
        public Vector3 localEulerAngles { get => localRotation.eulerAngles; set => localRotation = Quaternion.Euler(value); }
        public Vector3 forward { get => rotation * Vector3.forward; set => rotation = Quaternion.LookRotation(value); }
        public Vector3 right => rotation * Vector3.right;
        public Vector3 up => rotation * Vector3.up;

        public Transform parent { get => above; set => SetParent(value); }
        public Transform root => above is null ? this : above.root;
        public int childCount => children.Count;
        public Transform GetChild(int index) => children[index];
        public IEnumerator GetEnumerator() => children.ToArray().GetEnumerator();
        public bool IsChildOf(Transform other)
        {
            for (var t = this; t is not null; t = t.above) if (ReferenceEquals(t, other)) return true;
            return false;
        }
        public void SetParent(Transform parent) => SetParent(parent, true);
        public void SetParent(Transform parent, bool worldPositionStays)
        {
            if (!parent) parent = null;
            // Làm con của chính con cháu mình thì Unity cũng bỏ qua
            if (parent is not null && parent.IsChildOf(this)) return;
            var (p, r, s) = (position, rotation, lossyScale);
            above?.children.Remove(this);
            above = parent;
            above?.children.Add(this);
            if (!worldPositionStays) return;
            position = p;
            rotation = r;
            var outer = above is null ? Vector3.one : above.lossyScale;
            localScale = new Vector3(Divide(s.x, outer.x), Divide(s.y, outer.y), Divide(s.z, outer.z));
        }
        public void DetachChildren() { foreach (var child in children.ToArray()) child.SetParent(null); }
        public Transform Find(string path)
        {
            var slash = path.IndexOf('/');
            var name = slash < 0 ? path : path.Substring(0, slash);
            var child = children.Find(c => c.name == name);
            return child is null || slash < 0 ? child : child.Find(path.Substring(slash + 1));
        }

        public Vector3 TransformPoint(Vector3 p)
        {
            p = localPosition + localRotation * Vector3.Scale(localScale, p);
            return above is null ? p : above.TransformPoint(p);
        }
        public Vector3 InverseTransformPoint(Vector3 p)
        {
            if (above is not null) p = above.InverseTransformPoint(p);
            p = Quaternion.Inverse(localRotation) * (p - localPosition);
            return new Vector3(Divide(p.x, localScale.x), Divide(p.y, localScale.y), Divide(p.z, localScale.z));
        }
        public Vector3 TransformDirection(Vector3 d) => rotation * d;
        public Vector3 InverseTransformDirection(Vector3 d) => Quaternion.Inverse(rotation) * d;
        static float Divide(float a, float b) => b == 0f ? 0f : a / b;

        public void Translate(Vector3 delta, Space relativeTo = Space.Self) =>
            position += relativeTo == Space.Self ? rotation * delta : delta;
        public void Translate(float x, float y, float z, Space relativeTo = Space.Self) =>
            Translate(new Vector3(x, y, z), relativeTo);
        public void Rotate(Vector3 euler, Space relativeTo = Space.Self) => Turn(Quaternion.Euler(euler), relativeTo);
        public void Rotate(float x, float y, float z, Space relativeTo = Space.Self) =>
            Rotate(new Vector3(x, y, z), relativeTo);
        public void Rotate(Vector3 axis, float angle, Space relativeTo = Space.Self) =>
            Turn(Quaternion.AngleAxis(angle, axis), relativeTo);
        void Turn(Quaternion q, Space relativeTo)
        {
            if (relativeTo == Space.Self) localRotation *= q; else rotation = q * rotation;
        }
        public void RotateAround(Vector3 point, Vector3 axis, float angle)
        {
            var q = Quaternion.AngleAxis(angle, axis);
            position = point + q * (position - point);
            rotation = q * rotation;
        }
        public void LookAt(Transform target) => LookAt(target.position);
        public void LookAt(Vector3 point) => LookAt(point, Vector3.up);
        public void LookAt(Vector3 point, Vector3 up) => rotation = Quaternion.LookRotation(point - position, up);
    }
}
