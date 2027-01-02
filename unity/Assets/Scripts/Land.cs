using System.Collections.Generic;
using UnityEngine;

// 바닷가 섬 — 땅과 바다. 규칙의 칸(100×100)을 읽어 부드러운 해안, 개울, 풀밭을 빚어요. 규칙의 칸 (i, j)는 유니티의 (i, 0, −j)예요
public class Land
{
    public const int N = 100, Q = 4, S = N * Q + 1;          // 한 칸을 넷으로 나눠요
    public const float SEA = -.17f;
    readonly char[] map, zone; readonly float[] height = new float[S * S], dist = new float[S * S];
    readonly List<Object> made = new(); public readonly List<Mesh> ground = new(), grass = new(); public Mesh sea; public Texture2D shore, worn; readonly byte[] W = new byte[N * N * 2]; readonly float[] foot = new float[N * N]; readonly byte[] taken = new byte[N * N]; float next;
    public readonly List<Vector2Int> flowers = new(), sands = new();

    public Land(string m, string z) { map = m.ToCharArray(); zone = z.ToCharArray(); Shape(); Ground(); Grass(); Sea(); worn = new Texture2D(N, N, TextureFormat.RG16, false, true) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear }; made.Add(worn); Upload(); Shader.SetGlobalTexture("_Worn", worn); Shader.SetGlobalTexture("_Shore", shore); }
    public void Drop() { foreach (var o in made) Object.Destroy(o); }
    int At(int i, int j) => i < 0 || j < 0 || i >= N || j >= N ? 0 : map[i * N + j] - '0';
    int Zone(int i, int j) => i < 0 || j < 0 || i >= N || j >= N ? 0 : zone[i * N + j] - '0';
    static bool Wet(int g) => g == 0 || g == 6;
    static float Noise(float x, float y, float s) => Mathf.PerlinNoise(x + s * 17.3f + 100, y + s * 9.7f + 100);
    float Mix(float fi, float fj, System.Func<int, int, float> g) { int i = Mathf.FloorToInt(fi), j = Mathf.FloorToInt(fj); float a = fi - i, b = fj - j; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; }

    void Shape()
    {
        var wet = new bool[S * S]; for (int x = 0; x < S; x++) for (int y = 0; y < S; y++) { float fi = x / (float)Q - .5f, fj = y / (float)Q - .5f; float e = (Noise(fi * .7f, fj * .7f, 1) - .5f) * .42f; wet[x * S + y] = Mix(fi, fj, (i, j) => Wet(At(i, j)) ? 0 : 1) + e < .5f; }
        void Run(bool want, float sign) { var E = new float[S * S]; for (int k = 0; k < E.Length; k++) E[k] = wet[k] == want ? 1e6f : 0; const float d1 = 1f / Q, d2 = 1.414f / Q;
            for (int x = 1; x < S; x++) for (int y = 1; y < S - 1; y++) { int k = x * S + y; E[k] = Mathf.Min(E[k], Mathf.Min(Mathf.Min(E[k - 1] + d1, E[k - S] + d1), Mathf.Min(E[k - S - 1] + d2, E[k - S + 1] + d2))); }
            for (int x = S - 2; x >= 0; x--) for (int y = S - 2; y > 0; y--) { int k = x * S + y; E[k] = Mathf.Min(E[k], Mathf.Min(Mathf.Min(E[k + 1] + d1, E[k + S] + d1), Mathf.Min(E[k + S + 1] + d2, E[k + S - 1] + d2))); }
            for (int k = 0; k < E.Length; k++) if (wet[k] == want) dist[k] = E[k] * sign; }
        Run(true, 1); Run(false, -1);
        for (int x = 0; x < S; x++) for (int y = 0; y < S; y++) { int k = x * S + y; float d = dist[k], fi = x / (float)Q - .5f, fj = y / (float)Q - .5f; float h; if (d < 0) { h = Mathf.Lerp(-.24f, 0, Mathf.SmoothStep(0, 1, -d / 1.15f)); h += (Noise(fi * .35f, fj * .35f, 4) - .5f) * .10f * Mathf.Clamp01((-d - 1.2f) / 2); } else h = -.24f - Mathf.Min(1.9f, d * .55f); height[k] = h; }
        var c = new Color32[N * Q * N * Q]; int T = N * Q; for (int x = 0; x < T; x++) for (int y = 0; y < T; y++) { float d = Mathf.Clamp01(Mathf.Max(0, dist[x * S + y]) / 8); float fi = (x + .5f) / Q - .5f, fj = (y + .5f) / Q - .5f; c[y * T + x] = new Color(d, Mathf.SmoothStep(0, 1, Mix(fi, fj, (i, j) => At(i, j) == 6 ? 1 : At(i, j) == 0 ? 0 : Near(i, j) ? 1 : 0)), 0, 1); }
        shore = new Texture2D(T, T, TextureFormat.RGBA32, false, true) { wrapMode = TextureWrapMode.Clamp }; shore.SetPixels32(c); shore.Apply(false, true); made.Add(shore);
        for (int i = 0; i < N; i++) for (int j = 0; j < N; j++) { if (At(i, j) == 2) flowers.Add(new(i, j)); if (At(i, j) == 3) sands.Add(new(i, j)); }
    }
    public float H(float i, float j) { float x = Mathf.Clamp((i + .5f) * Q, 0, S - 1.01f), y = Mathf.Clamp((j + .5f) * Q, 0, S - 1.01f); int a = (int)x, b = (int)y; float u = x - a, v = y - b; return Mathf.Lerp(Mathf.Lerp(height[a * S + b], height[(a + 1) * S + b], u), Mathf.Lerp(height[a * S + b + 1], height[(a + 1) * S + b + 1], u), v); }
    public Vector3 Spot(float i, float j) => new(i, H(i, j), -j);
    public bool Green(int i, int j) => At(i, j) is 1 or 2;
    public bool Dry(float i, float j) => !Wet(At(Mathf.RoundToInt(i), Mathf.RoundToInt(j)));

    static readonly Color SandHi = Kit.Hex("fae6b4"), SandLo = Kit.Hex("ecd193"), SandWet = Kit.Hex("c9a468"), Bed = Kit.Hex("b9b07a"), Bank = Kit.Hex("7d5a38"), G0 = Kit.Hex("86bb5e"), G1 = Kit.Hex("6ba552"), F0 = Kit.Hex("629a55"), F1 = Kit.Hex("4a8049"), H0 = Kit.Hex("a9ba70"), H1 = Kit.Hex("8ea661");
    Color Turf(float fi, float fj) { float n = Noise(fi * .13f, fj * .13f, 7) * .6f + Noise(fi * .5f, fj * .5f, 8) * .4f; float f = Mathf.SmoothStep(0, 1, Mix(fi, fj, (i, j) => Zone(i, j) == 1 ? 1 : 0)), h = Mathf.SmoothStep(0, 1, Mix(fi, fj, (i, j) => Zone(i, j) == 2 ? 1 : 0)); var a = Color.Lerp(Color.Lerp(G0, F0, f), H0, h); var b = Color.Lerp(Color.Lerp(G1, F1, f), H1, h); return Color.Lerp(b, a, Mathf.Clamp01(n * 1.6f - .3f)); }
    Color Paint(int x, int y)
    {
        float fi = x / (float)Q - .5f, fj = y / (float)Q - .5f, d = dist[x * S + y]; float turf = Mix(fi, fj, (i, j) => At(i, j) is 0 or 3 ? 0 : 1) + (Noise(fi * .9f, fj * .9f, 3) - .5f) * .5f, brook = Mix(fi, fj, (i, j) => At(i, j) == 6 ? 1 : 0); float g = Mathf.SmoothStep(0, 1, Mathf.InverseLerp(.42f, .58f, turf)); bool nearBrook = brook > .02f || Near(fi, fj);
        var sand = Color.Lerp(SandLo, SandHi, Noise(fi * .6f, fj * .6f, 5)); sand = Color.Lerp(SandWet, sand, Mathf.SmoothStep(0, 1, Mathf.InverseLerp(-.12f, -1.05f, d))); if (d > 0) sand = Color.Lerp(SandWet, Bed, Mathf.Clamp01(d / 1.5f));
        Color c; if (nearBrook) { float b = Mathf.InverseLerp(-.55f, -.05f, d); c = Color.Lerp(Turf(fi, fj), d > .1f ? Kit.Hex("8a8a72") : Bank, Mathf.SmoothStep(0, 1, b)); g = 1 - b; } else { c = Color.Lerp(sand, Turf(fi, fj), g * Mathf.Clamp01(-d * 3)); g *= Mathf.Clamp01(-d * 3); }
        c = c.linear; c.a = g; return c;
    }
    bool Near(float fi, float fj) { int i = Mathf.RoundToInt(fi), j = Mathf.RoundToInt(fj); for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) if (At(i + a, j + b) == 6) return true; return false; }
    void Ground()
    {
        const int C = 20 * Q; for (int cx = 0; cx < S - 1; cx += C) for (int cy = 0; cy < S - 1; cy += C)
        {
            var id = new Dictionary<int, int>(); var v = new List<Vector3>(); var n = new List<Vector3>(); var c = new List<Color>(); var uv = new List<Vector2>(); var t = new List<int>();
            int P(int x, int y) { int k = x * S + y; if (id.TryGetValue(k, out int q)) return q; q = v.Count; id[k] = q; v.Add(new Vector3(x / (float)Q - .5f, height[k], -(y / (float)Q - .5f))); float hx = height[Mathf.Min(S - 1, x + 1) * S + y] - height[Mathf.Max(0, x - 1) * S + y], hy = height[x * S + Mathf.Min(S - 1, y + 1)] - height[x * S + Mathf.Max(0, y - 1)]; n.Add(new Vector3(-hx * Q / 2f, 1, hy * Q / 2f).normalized); c.Add(Paint(x, y)); uv.Add(new Vector2((int)Skin.Ground, 0)); return q; }
            for (int x = cx; x < Mathf.Min(S - 1, cx + C); x++) for (int y = cy; y < Mathf.Min(S - 1, cy + C); y++) { if (dist[x * S + y] > 3.4f && dist[(x + 1) * S + y + 1] > 3.4f) continue; int a = P(x, y), b = P(x + 1, y), d = P(x + 1, y + 1), e = P(x, y + 1); t.Add(a); t.Add(b); t.Add(d); t.Add(a); t.Add(d); t.Add(e); }
            if (t.Count == 0) continue; var m = new Mesh { name = "땅" }; m.SetVertices(v); m.SetNormals(n); m.SetColors(c); m.SetUVs(0, uv); m.SetTriangles(t, 0); m.RecalculateBounds(); m.UploadMeshData(true); ground.Add(m); made.Add(m);
        }
    }
    // 풀잎과 들꽃. 밭이나 집이 생기면 셰이더가 눕히고, 사람이 지나가면 휘어요
    void Grass()
    {
        const int C = 25; var R = new System.Random(5); float r(float a, float b) => a + (b - a) * (float)R.NextDouble(); Color[] petal = { Kit.Hex("ffffff"), Kit.Hex("ffd34f"), Kit.Hex("f58aa0"), Kit.Hex("b7a5f5") };
        for (int cx = 0; cx < N; cx += C) for (int cy = 0; cy < N; cy += C)
        {
            var v = new List<Vector3>(); var n = new List<Vector3>(); var c = new List<Color>(); var uv = new List<Vector2>(); var root = new List<Vector2>(); var t = new List<int>();
            void Leaf(Vector3 a, Vector3 b, Vector3 d, Color lo, Color hi, Vector2 at, float sw) { int k = v.Count; v.Add(a); v.Add(b); v.Add(d); for (int e = 0; e < 3; e++) { n.Add(Vector3.up); root.Add(at); } c.Add(lo); c.Add(lo); c.Add(hi); uv.Add(new((int)Skin.Grass, 0)); uv.Add(new((int)Skin.Grass, 0)); uv.Add(new((int)Skin.Grass, sw)); t.Add(k); t.Add(k + 1); t.Add(k + 2); }
            for (int i = cx; i < cx + C; i++) for (int j = cy; j < cy + C; j++)
            {
                int g = At(i, j); if (g is 0 or 3 or 6) continue; int tufts = Zone(i, j) == 3 ? 9 : 7; for (int k = 0; k < tufts; k++)
                {
                    float x = i + r(-.5f, .5f), y = j + r(-.5f, .5f); if (dist[Mathf.Clamp(Mathf.RoundToInt((x + .5f) * Q), 0, S - 1) * S + Mathf.Clamp(Mathf.RoundToInt((y + .5f) * Q), 0, S - 1)] > -.55f) continue; float h0 = H(x, y); var at = new Vector2(x, -y); var lo = (Turf(x, y) * .92f).linear; var hi = (Turf(x, y) * 1.22f + new Color(.03f, .04f, 0)).linear;
                    for (int e = 0; e < 3; e++) { float a = r(0, 6.28f), w = .028f, h = r(.13f, .27f), l = r(.03f, .11f); var o = new Vector3(x + r(-.06f, .06f), h0 - .01f, -y + r(-.06f, .06f)); var s = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a)); Leaf(o - s * w, o + s * w, o + new Vector3(-s.z * l, h, s.x * l), lo, hi, at, h * .32f); }
                }
                if (g == 2) for (int k = 0; k < 3; k++)
                {
                    float x = i + r(-.4f, .4f), y = j + r(-.4f, .4f), h = r(.17f, .30f), h0 = H(x, y); var at = new Vector2(x, -y); var o = new Vector3(x, h0, -y); var top = o + Vector3.up * h; var p = petal[(int)(Noise(i * .3f, j * .3f, 11) * 7.9f + r(0, .9f)) % 4].linear; var st = Kit.Hex("5f9c44").linear; Leaf(o - Vector3.right * .012f, o + Vector3.right * .012f, top, st, st, at, h * .3f);
                    for (int e = 0; e < 5; e++) { float a = e * 1.2566f, b = a + .9f; int q = v.Count; Leaf(top, top + new Vector3(Mathf.Cos(a) * .075f, .02f, Mathf.Sin(a) * .075f), top + new Vector3(Mathf.Cos(b) * .075f, .02f, Mathf.Sin(b) * .075f), p, p, at, h * .3f); uv[q] = uv[q + 1] = uv[q + 2]; }
                }
            }
            if (t.Count == 0) continue; var m = new Mesh { name = "풀", indexFormat = UnityEngine.Rendering.IndexFormat.UInt32 }; m.SetVertices(v); m.SetNormals(n); m.SetColors(c); m.SetUVs(0, uv); m.SetUVs(1, root); m.SetTriangles(t, 0); m.RecalculateBounds(); m.UploadMeshData(true); grass.Add(m); made.Add(m);
        }
    }
    void Sea()
    {
        const int A = -70, B = 170; const float st = 1.6f; int n = (int)((B - A) / st) + 1; var v = new Vector3[n * n]; var t = new List<int>(); for (int x = 0; x < n; x++) for (int y = 0; y < n; y++) { v[x * n + y] = new Vector3(A + x * st, SEA, -(A + y * st)); if (x < n - 1 && y < n - 1) { int k = x * n + y; t.Add(k); t.Add(k + n); t.Add(k + n + 1); t.Add(k); t.Add(k + n + 1); t.Add(k + 1); } }
        sea = new Mesh { name = "바다" }; if (v.Length > 65000) sea.indexFormat = UnityEngine.Rendering.IndexFormat.UInt32; sea.vertices = v; sea.SetTriangles(t, 0); sea.bounds = new Bounds(new Vector3(50, 0, -50), new Vector3(260, 4, 260)); made.Add(sea);
    }

    // ---------- 닳은 길: 사람이 자주 다니는 칸은 풀이 눕고 흙길이 돼요. 안 다니면 천천히 돌아와요 ----------
    public void Take(int i, int j, int w, bool on, bool soft = false) { for (int a = 0; a < w; a++) for (int b = 0; b < w; b++) { int x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < N && y < N) taken[y * N + x] = (byte)(on ? soft ? 120 : 255 : 0); } }
    public void Step(float i, float j, float dt) { int x = Mathf.RoundToInt(i), y = Mathf.RoundToInt(j); if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return; foot[y * N + x] = Mathf.Min(1, foot[y * N + x] + dt * .16f); }
    public void Tick(float dt) { if ((next -= dt) > 0) return; next = .4f; for (int k = 0; k < foot.Length; k++) if (foot[k] > 0) foot[k] = Mathf.Max(0, foot[k] - .4f * .0022f); Upload(); }
    void Upload() { for (int k = 0; k < N * N; k++) { W[k * 2] = taken[k]; W[k * 2 + 1] = (byte)(foot[k] * 255); } worn.SetPixelData(W, 0); worn.Apply(false); }
}
