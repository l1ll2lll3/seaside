using UnityEngine;

// 바닷가 섬 — 고양이와 쥐. 자리는 3d/src/feed.js가 480번 칸부터 보내요. 오두막 안에서도 같은 고양이를 그려요
public class Pets
{
    Vector3 at; float yaw, walk, lie; bool seen; readonly Vector3[] was = new Vector3[4];
    static Matrix4x4 T(float x, float y, float z, float rx = 0, float ry = 0, float rz = 0) => Matrix4x4.TRS(new Vector3(x, y, z), Quaternion.Euler(rx, ry, rz), Vector3.one);
    public void Draw(float dt, Land land)
    {
        var F = Link.F; float now = Time.time; bool room = Room.On; if (F[480] < .5f) seen = false; else
        {
            int st = (int)F[483]; var to = room ? new Vector3(F[481], .04f, -F[482]) : land.Spot(F[481], F[482]); if (!seen || (to - at).sqrMagnitude > 9) { at = to; yaw = F[484]; seen = true; } at = Vector3.Lerp(at, to, 1 - Mathf.Exp(-dt * 14)); yaw = Mathf.LerpAngle(yaw, F[484], 1 - Mathf.Exp(-dt * 8)); bool go = st == 1, nap = st == 2; if (go) walk += dt * (F[485] > 0 ? 20 : 12); lie = Mathf.MoveTowards(lie, nap ? 1 : 0, dt * 2);
            float hop = st == 4 ? Mathf.Abs(Mathf.Sin(now * 5)) * .16f : go ? Mathf.Abs(Mathf.Sin(walk)) * .015f : 0; var root = Matrix4x4.TRS(at + Vector3.up * hop, Quaternion.Euler(0, yaw, 0), Vector3.one * 1.25f);
            if (lie > .5f) { float br = 1 + Mathf.Sin(now * 1.8f) * .025f; Models.Get("catcurl").Draw(root * Matrix4x4.Scale(new Vector3(1, br, 1))); Models.Get("cathead").Draw(root * T(.10f, .075f, .13f, 14, 75, 12)); Rats(dt, land, room); return; }
            bool sit = !go && st != 4; var body = root * (sit ? T(0, .17f, -.03f, -48) : T(0, .19f, 0, st == 4 ? 12 : 0)); Models.Get("catbody").Draw(body); float look = sit ? Mathf.Sin(now * .6f) * 22 : 0, wash = st == 3 ? 28 + Mathf.Sin(now * 7) * 10 : 0;
            Models.Get("cathead").Draw(root * (sit ? T(0, .355f, .10f, wash, look) : T(0, .27f, .20f, st == 4 ? 14 : 0))); for (int k = 0; k < 4; k++) { bool front = k < 2; float x = k % 2 == 0 ? -.05f : .05f, sw = go ? Mathf.Sin(walk + (k == 0 || k == 3 ? 0 : Mathf.PI)) * 32 : 0; if (sit) { if (front) Models.Get("catleg").Draw(root * (st == 3 && k == 1 ? T(x, .24f, .12f, -95) : T(x, .17f, .10f))); else Models.Get("catleg").Draw(root * T(x * 1.7f, .035f, -.08f, -88)); } else Models.Get("catleg").Draw(root * T(x, .165f, front ? .13f : -.12f, sw)); }
            var tail = root * (sit ? T(0, .05f, -.13f, 75, 40) : T(0, .22f, -.17f, -25)); for (int k = 0; k < 5; k++) { Models.Get("cattail").Draw(tail); tail *= T(0, 0, -.065f, sit ? 2 : -14, sit ? 26 : Mathf.Sin(now * 3 - k * .7f) * 14); }
        }
        Rats(dt, land, room);
    }
    void Rats(float dt, Land land, bool room)
    {
        if (room) return; for (int n = 0; n < 4; n++) { int q = 490 + n * 5; var F = Link.F; if (F[q] < .5f) { was[n] = Vector3.zero; continue; } var p = land.Spot(F[q + 1], F[q + 2]); was[n] = was[n] == Vector3.zero ? p : Vector3.Lerp(was[n], p, 1 - Mathf.Exp(-dt * 16)); float j = F[q + 4] > 0 ? Mathf.Abs(Mathf.Sin(Time.time * 22 + n)) * .015f : 0; Models.Get("rat").Draw(Matrix4x4.TRS(was[n] + Vector3.up * j, Quaternion.Euler(F[q + 4] > 0 ? 0 : -12, F[q + 3], 0), Vector3.one * 1.15f)); }
    }
}
