using System.Collections.Generic;
using UnityEngine;

// 바닷가 섬 — 모형을 빚는 도구. 상자, 기둥, 원뿔, 덩어리를 쌓아 한 덩이 메시로 만들어요. 색은 꼭짓점에 바로 칠해요
public enum Skin { Plain, Leaf, Needle, Window, Cloth, Flame, Body, Ground, Grass, Lantern }      // Lit.shader와 같은 차례

public class Kit
{
    readonly List<Vector3> v = new(), n = new(); readonly List<Color> c = new(); readonly List<Vector2> uv = new(); readonly List<int> t = new();
    public Matrix4x4 at = Matrix4x4.identity; public Skin skin = Skin.Plain; public float sway = 0, vary = .05f; System.Random R;
    public System.Func<Vector3, float> swayBy;             // 높이에 따라 흔들림을 다르게
    public Kit(int seed = 1) { R = new System.Random(seed); }
    public float Rnd(float a = 0, float b = 1) => a + (b - a) * (float)R.NextDouble();
    public static Color Hex(string s) { ColorUtility.TryParseHtmlString("#" + s, out var q); return q; }
    public static Quaternion Rot(float x, float y = 0, float z = 0) => Quaternion.Euler(x, y, z);
    public Kit Put(Vector3 p, Quaternion? r = null, float s = 1) { at = Matrix4x4.TRS(p, r ?? Quaternion.identity, Vector3.one * s); return this; }
    public Kit Put(float x, float y, float z, float ry = 0, float s = 1) => Put(new Vector3(x, y, z), Rot(0, ry), s);
    public Kit As(Skin k, float sw = 0) { skin = k; sway = sw; swayBy = null; return this; }

    int Dot(Vector3 p, Vector3 nn, Color q) { v.Add(p); n.Add(nn); c.Add(q); uv.Add(new Vector2((int)skin, swayBy != null ? swayBy(p) : sway)); return v.Count - 1; }
    Color Shade(Color q) { float k = 1 + Rnd(-vary, vary); return new Color(q.r * k, q.g * k, q.b * k, q.a).linear; }
    // 세모 하나. from(안쪽 점)에서 바깥을 보게 스스로 뒤집어요
    public void Tri(Vector3 a, Vector3 b, Vector3 d, Color q, Vector3? from = null) { a = at.MultiplyPoint3x4(a); b = at.MultiplyPoint3x4(b); d = at.MultiplyPoint3x4(d); Face(a, b, d, Shade(q), from); }
    void Face(Vector3 a, Vector3 b, Vector3 d, Color q, Vector3? from) { var m = Vector3.Cross(b - a, d - a); float big = m.magnitude; if (!(big > 1e-9f)) return; m /= big;      /* Normalize()는 아주 작은 면의 방향을 0으로 만들어서 하얀 섬광이 생겼어요 */ if (from is Vector3 f && Vector3.Dot(m, (a + b + d) / 3 - at.MultiplyPoint3x4(f)) < 0) { (b, d) = (d, b); m = -m; } int k = Dot(a, m, q); Dot(b, m, q); Dot(d, m, q); t.Add(k); t.Add(k + 1); t.Add(k + 2); }
    public void Quad(Vector3 a, Vector3 b, Vector3 d, Vector3 e, Color q, Vector3? from = null) { a = at.MultiplyPoint3x4(a); b = at.MultiplyPoint3x4(b); d = at.MultiplyPoint3x4(d); e = at.MultiplyPoint3x4(e); var s = Shade(q); Face(a, b, d, s, from); Face(a, d, e, s, from); }

    public Kit Box(float x, float y, float z, float w, float h, float d, Color q, float top = 1, float topZ = -1) => Box(new Vector3(x, y, z), new Vector3(w, h, d), q, Quaternion.identity, top, topZ);
    // 상자. top은 윗면이 아랫면의 몇 배인지
    public Kit Box(Vector3 p, Vector3 s, Color q, Quaternion r, float top = 1, float topZ = -1)
    {
        if (topZ < 0) topZ = top; var P = new Vector3[8]; for (int k = 0; k < 8; k++) { float y = (k & 2) > 0 ? .5f : -.5f, f = y > 0 ? top : 1, g = y > 0 ? topZ : 1; P[k] = p + r * new Vector3(((k & 1) > 0 ? .5f : -.5f) * s.x * f, y * s.y, ((k & 4) > 0 ? .5f : -.5f) * s.z * g); }
        void F(int a, int b, int d, int e) => Quad(P[a], P[b], P[d], P[e], q, p); F(0, 1, 3, 2); F(4, 5, 7, 6); F(0, 1, 5, 4); F(2, 3, 7, 6); F(0, 2, 6, 4); F(1, 3, 7, 5); return this;
    }
    // 두 점을 잇는 기둥
    public Kit Rod(Vector3 a, Vector3 b, float r0, float r1, Color q, int seg = 6, Color? cap = null, bool smooth = false)
    {
        var up = (b - a).normalized; var x = Vector3.Cross(up, Mathf.Abs(up.y) > .9f ? Vector3.right : Vector3.up).normalized; var z = Vector3.Cross(up, x); var mid = (a + b) / 2; Vector3 W(int k, float r) { float g = k * Mathf.PI * 2 / seg; return (x * Mathf.Cos(g) + z * Mathf.Sin(g)) * r; }
        for (int k = 0; k < seg; k++) { if (r1 > .001f) Quad(a + W(k, r0), a + W(k + 1, r0), b + W(k + 1, r1), b + W(k, r1), q, mid); else Tri(a + W(k, r0), a + W(k + 1, r0), b, q, mid); if (r1 > .001f) Tri(b, b + W(k, r1), b + W(k + 1, r1), cap ?? q, mid); if (r0 > .001f) Tri(a, a + W(k, r0), a + W(k + 1, r0), cap ?? q, mid); }
        return this;
    }
    public Kit Rod(float x0, float y0, float z0, float x1, float y1, float z1, float r, Color q, int seg = 6, Color? cap = null) => Rod(new Vector3(x0, y0, z0), new Vector3(x1, y1, z1), r, r, q, seg, cap);
    // 덩어리: 스무 면(또는 여든 면) 공을 조금 울퉁불퉁하게. 위아래 색이 달라요
    public Kit Blob(Vector3 p, Vector3 r, Color hi, Color lo, int detail = 1, float rough = .08f, float flatten = -9)
    {
        float g = (1 + Mathf.Sqrt(5)) / 2; var P = new List<Vector3> { new(-1, g, 0), new(1, g, 0), new(-1, -g, 0), new(1, -g, 0), new(0, -1, g), new(0, 1, g), new(0, -1, -g), new(0, 1, -g), new(g, 0, -1), new(g, 0, 1), new(-g, 0, -1), new(-g, 0, 1) }; for (int k = 0; k < 12; k++) P[k] = P[k].normalized;
        var F = new List<int> { 0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1 };
        for (int d = 0; d < detail; d++) { var M = new Dictionary<long, int>(); int Mid(int a, int b) { long key = (long)Mathf.Min(a, b) << 32 | (uint)Mathf.Max(a, b); if (!M.TryGetValue(key, out int m)) { m = P.Count; P.Add(((P[a] + P[b]) / 2).normalized); M[key] = m; } return m; } var G = new List<int>(); for (int k = 0; k < F.Count; k += 3) { int a = F[k], b = F[k + 1], e = F[k + 2], x = Mid(a, b), y = Mid(b, e), z = Mid(e, a); G.AddRange(new[] { a, x, z, b, y, x, e, z, y, x, y, z }); } F = G; }
        for (int k = 0; k < P.Count; k++) { var q = P[k] * (1 + Rnd(-rough, rough)); q = Vector3.Scale(q, r); if (q.y < flatten) q.y = flatten; P[k] = q + p; }
        for (int k = 0; k < F.Count; k += 3) { var m = (P[F[k]] + P[F[k + 1]] + P[F[k + 2]]) / 3; Tri(P[F[k]], P[F[k + 1]], P[F[k + 2]], Color.Lerp(lo, hi, Mathf.Clamp01(((m.y - p.y) / r.y + .75f) / 1.5f)), p); } return this;
    }
    public Kit Ball(float x, float y, float z, float r, Color q, int detail = 1) => Blob(new Vector3(x, y, z), Vector3.one * r, q, q, detail, 0);
    // 치마처럼 퍼진 원뿔 한 겹: 전나무 가지
    public Kit Skirt(float y, float r, float h, int seg, Color hi, Color lo, float jag = .14f, float r1 = 0)
    {
        var o = new Vector3(0, y + h * .4f, 0); float off = Rnd(0, 6); Vector3 W(int k) { k %= seg * 2; float g = k * Mathf.PI / seg + off, q = r * (k % 2 == 0 ? 1 : 1 - jag); return new Vector3(Mathf.Cos(g) * q, y - (k % 2 == 0 ? .07f * r : 0), Mathf.Sin(g) * q); }
        for (int k = 0; k < seg * 2; k++) { var top = new Vector3(0, y + h, 0); Vector3 a = W(k), b = W(k + 1), m = Vector3.Lerp(a, top, .45f), l = Vector3.Lerp(b, top, .45f); Quad(a, b, l, m, Color.Lerp(lo, hi, .35f), o); Tri(m, l, top, hi, o); Tri(a, b, new Vector3(0, y + h * .25f, 0), lo * .8f, top * 2); } return this;
    }
    // 맞배지붕: 길이는 x, 앞뒤로 처져요
    public Kit Roof(float y, float len, float half, float h, float thick, Color q, Color edge, int rows = 5, float wob = .02f)
    {
        foreach (float s in new[] { -1f, 1f }) for (int k = 0; k < rows; k++)
        {
            float a = k / (float)rows, b = (k + 1) / (float)rows; int cols = Mathf.Max(3, Mathf.RoundToInt(len / .3f)); for (int m = 0; m < cols; m++) { float x0 = -len / 2 + len * m / cols, x1 = x0 + len / cols, lift = thick + Rnd(0, wob); Vector3 T(float x, float u, float up) => new(x, y + h * (1 - u) + up, s * half * u);
                var from = new Vector3((x0 + x1) / 2, y - 1, 0); float dr = Rnd(0, .05f); Quad(T(x0, a, lift * .55f), T(x1, a, lift * .55f), T(x1, b + dr, lift), T(x0, b + dr, lift), q, from); Quad(T(x0, b + dr, lift), T(x1, b + dr, lift), T(x1, b + dr, lift - thick * .8f), T(x0, b + dr, lift - thick * .8f), edge, new Vector3((x0 + x1) / 2, y, 0)); }
        }
        foreach (float s in new[] { -1f, 1f }) foreach (float e in new[] { -1f, 1f }) Quad(new Vector3(e * len / 2, y + h + thick * .5f, 0), new Vector3(e * len / 2, y + thick, s * half), new Vector3(e * len / 2, y - thick * .4f, s * half), new Vector3(e * len / 2, y + h - thick, 0), edge, Vector3.zero);
        Box(0, y + h + thick * .6f, 0, len, thick * 1.1f, thick * 1.6f, edge); return this;
    }
    // 박공 벽: 바닥에서 처마까지, 그 위 세모까지
    public Kit Gable(float w, float d, float h, float peak, Color a, Color b, int planks = 7)
    {
        Box(0, h / 2, 0, w, h, d, a); foreach (float s in new[] { -1f, 1f }) { Tri(new Vector3(s * w / 2, h, -d / 2), new Vector3(s * w / 2, h, d / 2), new Vector3(s * w / 2, h + peak, 0), a, Vector3.zero); for (int k = 0; k <= planks; k++) { float z = -d / 2 + d * k / planks, top = h + peak * (1 - Mathf.Abs(z) / (d / 2)); Box(s * w / 2, top / 2, z, .035f, top, .03f, b); } } foreach (float s in new[] { -1f, 1f }) for (int k = 0; k <= planks; k++) Box(-w / 2 + w * k / planks, h / 2, s * d / 2, .03f, h, .035f, b); return this;
    }
    public Mesh Done(string name)
    {
        var m = new Mesh { name = name }; if (v.Count > 65000) m.indexFormat = UnityEngine.Rendering.IndexFormat.UInt32; m.SetVertices(v); m.SetNormals(n); m.SetColors(c); m.SetUVs(0, uv); m.SetTriangles(t, 0); m.RecalculateBounds(); m.UploadMeshData(true); return m;
    }
}
