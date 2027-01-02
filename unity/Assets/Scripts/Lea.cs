using UnityEngine;

// 바닷가 섬 — 갈대섬 풀밭의 양 떼와 보더콜리. 자리는 3d/src/feed.js의 lea()가 512번 칸부터 보내요
public class Lea
{
    const int AT = 512, MAX = 200; class One { public Vector3 at; public float yaw, walk, low, peck, hop; public bool seen; }
    readonly One[] E = new One[MAX]; readonly One D = new(); static readonly Vector4 Dusk = new(.50f, .46f, .54f, 0), Cream = new(1f, .88f, .68f, 0);
    static Quaternion R(float x, float y = 0, float z = 0) => Quaternion.Euler(x, y, z); static Matrix4x4 T(float x, float y, float z, float rx = 0, float ry = 0, float rz = 0) => Matrix4x4.TRS(new Vector3(x, y, z), R(rx, ry, rz), Vector3.one);
    public Lea() { for (int k = 0; k < MAX; k++) E[k] = new One(); }
    static void Follow(One o, Vector3 to, float yaw, float dt, float turn) { if (!o.seen || (to - o.at).sqrMagnitude > 4) { o.at = to; o.yaw = yaw; o.seen = true; } o.at = Vector3.Lerp(o.at, to, 1 - Mathf.Exp(-dt * 12)); o.yaw = Mathf.LerpAngle(o.yaw, yaw, 1 - Mathf.Exp(-dt * turn)); }

    // 양 한 마리. wool 0~.9, low는 엎드린 정도, step은 걸음
    public static void Ewe(Matrix4x4 root, float wool, int tone, float nod, float step, float low, float side = 0)
    {
        var coat = tone == 2 ? Dusk : tone == 1 ? Cream : Model.White; bool bare = wool < .35f; if (bare) Models.Get("ewebody").Draw(root, Model.Whole, coat); else { float f = .84f + wool * .30f; Models.Get("ewewool").Draw(root * Matrix4x4.TRS(new Vector3(0, .43f, -.02f), Quaternion.identity, new Vector3(f, f, .9f + wool * .18f)), Model.Whole, coat); }
        var head = root * Matrix4x4.TRS(new Vector3(0, .51f - low * .04f, .31f), R(nod, side), Vector3.one); Models.Get("ewehead").Draw(head); if (!bare) Models.Get("ewetuft").Draw(head, Model.Whole, coat);
        for (int e = 0; e < 4; e++) Models.Get("eweleg").Draw(root * Matrix4x4.TRS(new Vector3(e % 2 == 0 ? -.10f : .10f, .30f, e < 2 ? .17f : -.18f), R(step != 0 ? Mathf.Sin(step + (e == 0 || e == 3 ? 0 : Mathf.PI)) * 26 : (e < 2 ? -84 : 84) * low), new Vector3(1, 1 - .45f * low, 1)));
    }
    // 보더콜리. st: 1 엎드려 지켜보기, 2 자기, 3 달리기, 4 걷기, 5 앉기, 6 꼬리 흔들기
    public static void Dog(Matrix4x4 root, int st, float now, float walk)
    {
        bool run = st == 3, go = run || st == 4, lie = st is 1 or 2, sit = st >= 5; float bend = run ? Mathf.Sin(walk) * 9 : 0, wag = st == 6 ? Mathf.Sin(now * 17) * 42 : Mathf.Sin(now * 2.2f) * 12; var body = root * (sit ? T(0, .20f, -.02f, -42) : lie ? T(0, .09f, 0) : T(0, .235f, 0, bend)); Models.Get("dogbody").Draw(body);
        Models.Get("doghead").Draw(root * (sit ? T(0, .40f, .13f, st == 6 ? -14 : Mathf.Sin(now * .7f) * 5, Mathf.Sin(now * .5f) * 26, st == 6 ? Mathf.Sin(now * 3) * 9 : 0) : lie ? st == 2 ? T(0, .075f, .25f, 6, 14, 8) : T(0, .165f, .24f, 4, Mathf.Sin(now * .45f) * 16) : T(0, run ? .285f : .335f, .25f, run ? 4 : 0, run ? 0 : Mathf.Sin(now * .9f) * 12)));
        for (int k = 0; k < 4; k++) { bool front = k < 2; float x = k % 2 == 0 ? -.055f : .055f; if (sit) Models.Get("dogleg").Draw(root * (front ? T(x, .19f, .12f) : T(x * 1.7f, .035f, -.05f, -88))); else if (lie) Models.Get("dogleg").Draw(root * (front ? T(x, .045f, .14f, -86) : T(x * 1.5f, .04f, -.10f, -80))); else { float sw = run ? Mathf.Sin(walk + (front ? 0 : 2.4f) + k % 2 * .5f) * 56 : go ? Mathf.Sin(walk + (k == 0 || k == 3 ? 0 : Mathf.PI)) * 30 : 0; Models.Get("dogleg").Draw(body * T(x, -.045f, front ? .13f : -.17f, sw - bend)); } }
        var tail = root * (sit ? T(0, .06f, -.14f, 20, wag) : lie ? T(0, .07f, -.24f, -4, wag * .4f) : T(0, .25f, -.25f, run ? -2 : -20, wag * .5f)); for (int k = 0; k < 4; k++) { Models.Get(k == 3 ? "dogtail1" : "dogtail0").Draw(tail); tail *= T(0, 0, -.06f, run ? 2 : 9, wag * .25f); }
    }
    public void Draw(float dt, Land land, Fx X, Vector3 eye, float reach)
    {
        var F = Link.F; float now = Time.time, live = F[13] > 0 ? Mathf.Min(2, F[13]) : 0; int n = (int)F[AT + 8];
        for (int k = 0; k < MAX; k++)
        {
            var o = E[k]; int q = AT + 12 + k * 4, code = k < n ? (int)(F[q + 3] + .5f) : 0, m = code % 10; if (m == 0) { o.seen = false; continue; } var to = land.Spot(F[q], F[q + 1]); Follow(o, to, F[q + 2], dt, 7); var d = o.at - eye; if (d.x * d.x + d.z * d.z > reach * reach) continue;
            bool go = m is 2 or 4 or 5, big = code / 100 % 10 > 0; if (go) o.walk += dt * live * (m == 5 ? 17 : 9.5f); float ease = 1 - Mathf.Exp(-dt * 5); o.low = Mathf.Lerp(o.low, m == 3 ? 1 : 0, ease); o.peck = Mathf.Lerp(o.peck, m == 1 ? 58 + Mathf.Sin(now * 3.6f + k * 1.7f) * 14 : m == 3 ? Mathf.Sin(now * 1.8f + k) * 4 : Mathf.Sin(now * .8f + k) * 6, ease);
            float s = big ? 1.02f : .62f, up = m == 4 ? Mathf.Abs(Mathf.Sin(now * 6.5f + k)) * .22f : go ? Mathf.Abs(Mathf.Sin(o.walk)) * (m == 5 ? .05f : .015f) : 0; Ewe(Matrix4x4.TRS(o.at + Vector3.up * (up - o.low * .24f * s), R(m == 5 ? Mathf.Sin(o.walk) * 5 : 0, o.yaw), Vector3.one * s), code / 1000 / 10f, code / 10 % 10, o.peck, go ? o.walk + .001f : 0, o.low, m is 3 or 6 ? Mathf.Sin(now * .5f + k * 2) * 24 : 0);
        }
        for (int k = 0; k < 4; k++) { int q = AT + 812 + k * 4; if (F[q] < .5f) continue; float side = k % 2 == 0 ? 1 : -1; var p = land.Spot(F[q + 1], F[q + 2]) + new Vector3(.3f * side, 0, .3f * side); Ewe(Matrix4x4.TRS(p, R(0, 45 + 90 * side), Vector3.one), F[q + 3] >= 4 ? .2f : .9f, k % 3, Mathf.Sin(now * 3 + k) * 10, 0, 0); if (Random.value < dt * 3 * live) X.Poof(p + Vector3.up * .4f, 1, .2f); }
        if (F[AT] < .5f) { D.seen = false; return; }
        int st = (int)F[AT + 4]; Follow(D, land.Spot(F[AT + 1], F[AT + 2]), F[AT + 3], dt, 10); if (st is 3 or 4) D.walk += dt * live * (st == 3 ? 19 : 12); float hop = st == 3 ? Mathf.Max(0, Mathf.Sin(D.walk)) * .07f : 0; Dog(Matrix4x4.TRS(D.at + Vector3.up * hop, R(0, D.yaw), Vector3.one * 1.3f), st, now, D.walk); if (st == 3 && Random.value < dt * 7 * live) X.Dust(D.at, false);
    }
}
