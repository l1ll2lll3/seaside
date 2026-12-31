using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

// 바닷가 섬 — 같은 모형은 한 번에 묶어 그려요(인스턴싱). 섬에 밭이 삼백 칸이어도 가벼워요
public class Model
{
    const int PACK = 250; class Pack { public Matrix4x4[] m = new Matrix4x4[PACK]; public Vector4[] p = new Vector4[PACK], c = new Vector4[PACK]; public MaterialPropertyBlock b = new(); }
    static readonly List<Model> all = new(); static readonly int P = Shader.PropertyToID("_P"), T = Shader.PropertyToID("_Tint"); public static Material Lit, Mark; public static int drawn;
    public readonly Mesh mesh; readonly bool shadow, mark; readonly List<Pack> packs = new(); int n;
    public Model(Mesh mesh, bool shadow = true, bool mark = false) { this.mesh = mesh; this.shadow = shadow; this.mark = mark; all.Add(this); }
    public static readonly Vector4 Whole = new(0, 0, 1000, 1), White = new(1, 1, 1, 0);
    public void Draw(Matrix4x4 m) => Draw(m, Whole, White);
    public void Draw(Matrix4x4 m, Vector4 p) => Draw(m, p, White);
    public void Draw(Matrix4x4 m, Vector4 p, Vector4 tint) { int a = n / PACK, k = n % PACK; if (a == packs.Count) packs.Add(new Pack()); var q = packs[a]; q.m[k] = m; q.p[k] = p; q.c[k] = tint; n++; }
    public static void Flush()
    {
        drawn = 0; var box = new Bounds(new Vector3(50, 0, -50), Vector3.one * 500);
        foreach (var o in all)
        {
            for (int a = 0; a * PACK < o.n; a++) { var q = o.packs[a]; q.b.SetVectorArray(P, q.p); q.b.SetVectorArray(T, q.c); var rp = new RenderParams(o.mark ? Mark : Lit) { matProps = q.b, worldBounds = box, receiveShadows = true, shadowCastingMode = o.shadow ? ShadowCastingMode.On : ShadowCastingMode.Off }; Graphics.RenderMeshInstanced(rp, o.mesh, 0, q.m, Mathf.Min(PACK, o.n - a * PACK)); drawn++; }
            o.n = 0;
        }
    }
    public static void Clear() { all.Clear(); }
}
