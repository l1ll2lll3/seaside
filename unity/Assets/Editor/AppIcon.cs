using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEngine;

// 바닷가 섬 — 휴대폰 홈 화면에 놓일 앱 그림. 섬의 모형으로 작은 섬을 차려 찍고, 3d/icon/에 써요
static class AppIcon
{
    const int Z = 1024; static Vector3 V(float x, float y, float z) => new(x, y, z);
    static Mesh Isle()                          // 물거품, 모래, 풀을 납작하게 쌓은 작은 섬
    {
        var q = new Kit(5) { vary = .03f }; void Disc(float y, float r, float h, string top, string side, float wob) { const int S = 26; var c = V(0, y + h, 0); Vector3 P(int k, float e, float up) { float g = (k % S) * Mathf.PI * 2 / S, w = 1 + wob * (Mathf.Sin(g * 3 + 1) * .6f + Mathf.Sin(g * 5 + 2) * .4f); return V(Mathf.Cos(g) * (r * w + e), up, Mathf.Sin(g) * (r * w + e)); } for (int k = 0; k < S; k++) { q.Tri(c, P(k, 0, y + h), P(k + 1, 0, y + h), Kit.Hex(top), c + Vector3.down * 5); q.Quad(P(k, 0, y + h), P(k + 1, 0, y + h), P(k + 1, h * .9f, y), P(k, h * .9f, y), Kit.Hex(side), c + Vector3.down * 3); } }
        Disc(-.30f, 3.62f, .01f, "3fa9c0", "3fa9c0", .05f); Disc(-.27f, 3.10f, .02f, "eefaf6", "eefaf6", .06f); Disc(-.24f, 2.74f, .24f, "e6cf96", "cfae72", .05f); Disc(0, 2.14f, .12f, "86c850", "6aa83f", .06f); return q.Done("작은 섬");
    }
    [MenuItem("바닷가 섬/4 앱 그림 굽기")]
    public static void Bake()
    {
        Models.Reset(); Icons.Light(); var mat = new Material(AssetDatabase.LoadAssetAtPath<Shader>("Assets/Shaders/Lit.shader")); const int LAYER = 31; var made = new List<GameObject>(); var lamp = Object.FindAnyObjectByType<Light>(); var was = lamp ? lamp.transform.rotation : default; if (lamp) lamp.transform.rotation = Quaternion.Euler(48, -100, 0);
        void Add(Mesh m, Vector3 p, float ry = 0, float s = 1, float seed = .5f) { var g = new GameObject(m.name) { layer = LAYER }; g.transform.SetPositionAndRotation(p, Quaternion.Euler(0, ry, 0)); g.transform.localScale = Vector3.one * s; g.AddComponent<MeshFilter>().sharedMesh = m; var r = g.AddComponent<MeshRenderer>(); r.sharedMaterial = mat; var b = new MaterialPropertyBlock(); b.SetVector("_P", new Vector4(seed, 0, 1000, 1)); b.SetVector("_Tint", new Vector4(1, 1, 1, 0)); r.SetPropertyBlock(b); made.Add(g); }
        void Put(string n, float x, float y, float z, float ry = 0, float s = 1) => Add(Models.Get(n).mesh, V(x, y, z), ry, s);
        Add(Isle(), Vector3.zero); Put("hut", -.1f, .12f, .1f, 0, 1.22f); Put("pine", -1.85f, .12f, -.55f, 30, 1.1f); Put("tree", .95f, .12f, 1.75f, 50, 1.05f); Put("bush", 1.5f, .12f, -.35f, 20, 1.1f); Put("pebble0", -.75f, .02f, -2.2f);
        var rot = Quaternion.Euler(32, -45, 0); var cam = new GameObject("찍는 카메라").AddComponent<Camera>(); cam.orthographic = true; cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = Color.clear; cam.cullingMask = 1 << LAYER; cam.nearClipPlane = .1f; cam.farClipPlane = 60; cam.allowHDR = false; cam.aspect = 1; cam.orthographicSize = 3.95f; cam.transform.SetPositionAndRotation(V(0, .9f, 0) - rot * Vector3.forward * 20, rot);
        var rt = new RenderTexture(Z, Z, 24, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB) { antiAliasing = 8 }; cam.targetTexture = rt; cam.Render(); RenderTexture.active = rt; var t = new Texture2D(Z, Z, TextureFormat.RGBA32, false); t.ReadPixels(new Rect(0, 0, Z, Z), 0, 0); RenderTexture.active = null; cam.targetTexture = null;
        var a = t.GetPixels(); Color hi = Kit.Hex("3fb0d6"), lo = Kit.Hex("1f7fa8"); for (int y = 0; y < Z; y++) for (int x = 0; x < Z; x++) { var c = a[y * Z + x]; var sea = Color.Lerp(lo, hi, y / (float)Z); a[y * Z + x] = new Color(c.r + sea.r * (1 - c.a), c.g + sea.g * (1 - c.a), c.b + sea.b * (1 - c.a), 1); }
        Directory.CreateDirectory("../3d/icon"); foreach (int n in new[] { 512, 192, 180 }) File.WriteAllBytes($"../3d/icon/{n}.png", Shrink(a, n));
        foreach (var g in made) Object.DestroyImmediate(g); Object.DestroyImmediate(cam.gameObject); Object.DestroyImmediate(rt); Object.DestroyImmediate(t); Object.DestroyImmediate(mat); if (lamp) lamp.transform.rotation = was; Models.Reset(); Debug.Log("[바닷가 섬] 앱 그림을 구웠어요");
    }
    static byte[] Shrink(Color[] a, int n)      // 덮이는 점들을 고루 섞어 줄여요
    {
        var o = new Texture2D(n, n, TextureFormat.RGB24, false); float k = Z / (float)n; for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) { Color c = default; float w = 0; for (int v = (int)(y * k); v < Mathf.Min(Z, Mathf.CeilToInt((y + 1) * k)); v++) for (int u = (int)(x * k); u < Mathf.Min(Z, Mathf.CeilToInt((x + 1) * k)); u++) { c += a[v * Z + u]; w++; } o.SetPixel(x, y, c / w); } var b = o.EncodeToPNG(); Object.DestroyImmediate(o); return b;
    }
}
