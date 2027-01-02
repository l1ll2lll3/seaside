using UnityEngine;
using UnityEngine.Rendering.Universal;

// 바닷가 섬 — 해와 달, 하늘빛, 불빛. 규칙의 시각(F[6])을 따라 움직여요
public class Sky
{
    readonly Light sun; readonly Camera cam; readonly Texture2D noise; readonly Vector4[] pos = new Vector4[16], col = new Vector4[16]; float shake; float clock;
    struct Tone { public float h; public Vector3 sun, top, low; } static Tone K(float h, string s, float a, string t, float b, string l, float c) { Vector3 V(string q, float k) { var e = Kit.Hex(q).linear; return new Vector3(e.r, e.g, e.b) * k; } return new Tone { h = h, sun = V(s, a), top = V(t, b), low = V(l, c) }; }
    static readonly Tone[] Day = { K(0, "7f9cff", .34f, "4a62b4", .52f, "343c70", .55f), K(4.8f, "7f9cff", .34f, "4a62b4", .52f, "343c70", .55f), K(5.9f, "ff9f7a", .25f, "8f86c0", .60f, "6a5670", .6f), K(6.8f, "ffb27a", 1.25f, "b9b4dc", .62f, "8d6f6e", .6f), K(8.6f, "ffeed2", 1.45f, "bcd6f2", .66f, "8f8f78", .55f), K(12.5f, "fff6e6", 1.5f, "c2def8", .70f, "93987c", .58f), K(16.2f, "ffe8c0", 1.46f, "bcd2ec", .66f, "94846c", .56f), K(18.2f, "ff9d55", 1.45f, "b39bc4", .60f, "8c5f5e", .58f), K(19.3f, "ff7a5c", .45f, "7a72b4", .56f, "554672", .58f), K(20.4f, "7f9cff", .16f, "4f62b0", .52f, "383c70", .55f), K(21.5f, "7f9cff", .34f, "4a62b4", .52f, "343c70", .55f), K(24, "7f9cff", .34f, "4a62b4", .52f, "343c70", .55f) };
    public Sky(Light s, Camera c) { sun = s; cam = c; noise = Noise(); Shader.SetGlobalTexture("_Noise", noise); }
    public void Drop() => Object.Destroy(noise);
    static Texture2D Noise()       // 이어 붙는 구름무늬 한 장. 물결, 구름 그림자, 풀밭의 얼룩에 함께 써요
    {
        const int S = 256; var R = new System.Random(3); var sum = new float[S * S]; float amp = 1, tot = 0; for (int f = 8; f <= 64; f *= 2) { var g = new float[f * f]; for (int k = 0; k < g.Length; k++) g[k] = (float)R.NextDouble(); for (int y = 0; y < S; y++) for (int x = 0; x < S; x++) { float u = x / (float)S * f, v = y / (float)S * f; int a = (int)u, b = (int)v; u -= a; v -= b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); float q = Mathf.Lerp(Mathf.Lerp(g[b * f + a], g[b * f + (a + 1) % f], u), Mathf.Lerp(g[(b + 1) % f * f + a], g[(b + 1) % f * f + (a + 1) % f], u), v); sum[y * S + x] += q * amp; } tot += amp; amp *= .5f; }
        var c = new Color32[S * S]; for (int k = 0; k < c.Length; k++) { byte q = (byte)(Mathf.Clamp01((sum[k] / tot - .5f) * 1.5f + .5f) * 255); c[k] = new Color32(q, q, q, 255); } var t = new Texture2D(S, S, TextureFormat.RGBA32, true, true) { wrapMode = TextureWrapMode.Repeat, filterMode = FilterMode.Trilinear }; t.SetPixels32(c); t.Apply(true, true); return t;
    }
    public Vector3 Eye { get; private set; } public float Reach { get; private set; }
    public void Draw(float dt, World w, Room room = null)
    {
        var F = Link.F; float h = F[6], dark = F[7], snow = F[8]; int k = 0; while (k < Day.Length - 2 && h > Day[k + 1].h) k++; var a = Day[k]; var b = Day[k + 1]; float u = Mathf.Clamp01((h - a.h) / (b.h - a.h)); Vector3 s = Vector3.Lerp(a.sun, b.sun, u), top = Vector3.Lerp(a.top, b.top, u), low = Vector3.Lerp(a.low, b.low, u); top = Vector3.Lerp(top, Vector3.Scale(top, new Vector3(.95f, 1.02f, 1.1f)) * 1.05f, snow); s *= 1 - .26f * snow; low = Vector3.Lerp(low, top * .8f, snow * .6f);
        float gray = F[Link.REST + 10]; if (gray > 0) { float m = (top.x + top.y + top.z) / 3; s = Vector3.Lerp(s, Vector3.one * ((s.x + s.y + s.z) / 3 * .20f), gray); top = Vector3.Lerp(top, new Vector3(.86f, .97f, 1.1f) * (m * .80f), gray); low = Vector3.Lerp(low, top * .62f, gray * .7f); }        // 비구름이 끼면 그림자가 옅어지고 하늘이 잿빛이 돼요
        bool moon = h < 5.6f || h > 20f; float d = Mathf.Clamp01((h - 5.6f) / 14.4f); sun.transform.rotation = moon ? Quaternion.Euler(52, 62, 0) : Quaternion.Euler(Mathf.Lerp(15, 56, Mathf.Sin(d * Mathf.PI)), Mathf.Lerp(-62, 58, d) + 18, 0);
        clock += dt * (F[13] > 0 ? 1 : .35f); Shader.SetGlobalVector("_Now", new Vector4(clock, dark, F[11], .34f * (1 - dark) * (1 - gray))); Shader.SetGlobalVector("_Year", new Vector4(snow, F[9], F[27], F[10] == 1 ? 1 : 0)); Shader.SetGlobalVector("_SunCol", s); Shader.SetGlobalVector("_AmbTop", top); Shader.SetGlobalVector("_AmbLow", low);
        if (room != null) { sun.transform.rotation = Quaternion.Euler(60, 20, 0); float day = F[39], lamp = F[32]; Shader.SetGlobalVector("_Year", Vector4.zero); Shader.SetGlobalVector("_Now", new Vector4(clock, 0, 2, 0)); Shader.SetGlobalVector("_SunCol", day > .5f ? new Vector3(.85f, .8f, .7f) : new Vector3(.10f, .10f, .15f) + new Vector3(.26f, .17f, .10f) * lamp); Shader.SetGlobalVector("_AmbTop", day > .5f ? new Vector3(.52f, .52f, .52f) : new Vector3(.085f, .10f, .22f) + new Vector3(.17f, .10f, .0f) * lamp); Shader.SetGlobalVector("_AmbLow", day > .5f ? new Vector3(.36f, .32f, .28f) : new Vector3(.06f, .06f, .12f) + new Vector3(.13f, .07f, .0f) * lamp); }
        // 카메라: 3d/src/view3d.js와 같은 셈이에요. 그래야 누른 자리와 이름표가 딱 맞아요
        float dist = Mathf.Max(5, F[3]), p = F[4]; var f = Quaternion.Euler(p, -45, 0); Eye = new Vector3(F[1], 0, -F[2]); cam.transform.SetPositionAndRotation(Eye - f * Vector3.forward * dist, f); cam.fieldOfView = F[5]; cam.nearClipPlane = dist * .25f; cam.farClipPlane = dist * 3 + 40; Reach = Mathf.Max(8, dist * Mathf.Tan(F[5] * .5f * Mathf.Deg2Rad) * Mathf.Max(1, cam.aspect) * 1.25f + 4 + dist * .22f);
        float pour = room != null ? 0 : F[Link.REST + 9]; Shader.SetGlobalVector("_Wet", new Vector4(pour, 1 - dark * .8f, 0, 0));
        if (pour > .03f) { float z = cam.nearClipPlane * 1.3f, hi = 2 * z * Mathf.Tan(F[5] * .5f * Mathf.Deg2Rad); Models.Get("mark").Draw(Matrix4x4.TRS(cam.transform.position + f * Vector3.forward * z, f * Quaternion.Euler(-90, 0, 0), new Vector3(hi * cam.aspect * 1.02f, 1, hi * 1.02f)), new Vector4(4, cam.aspect, pour, 1), new Vector4(.86f, .94f, 1, 1)); }
        if (UniversalRenderPipeline.asset is { } urp) urp.shadowDistance = dist * 1.42f + 6;
        cam.backgroundColor = room != null ? new Color(.011f, .007f, .014f) : new Color(.03f, .235f, .43f);
        int n = 0; var lampList = room != null ? room.lamps : w.lamps; lampList.Sort((x, y) => (x.at - Eye).sqrMagnitude.CompareTo((y.at - Eye).sqrMagnitude)); foreach (var l in lampList) { if (n == 16) break; pos[n] = new Vector4(l.at.x, l.at.y, l.at.z, l.r); col[n++] = l.col; } while (n < 16) { pos[n] = Vector4.zero; col[n++] = Vector4.zero; } Shader.SetGlobalVectorArray("_LampPos", pos); Shader.SetGlobalVectorArray("_LampCol", col); Shader.SetGlobalVectorArray("_Feet", w.F.feet);
    }
}
