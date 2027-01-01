using System.Collections.Generic;
using UnityEngine;

// 바닷가 섬 — 사람. 머리, 몸통, 팔다리를 따로 움직여 걷고, 베고, 캐고, 낚고, 먹고, 자요. 자세는 늘 부드럽게 이어져요
public class Folk
{
    enum St { Idle, Walk, Chop, Mine, Pick, Fish, Build, Till, Give, Cook, Eat, Sleep, Aboard, Find, Sit, Toast, Talk, Dine, Prep, Angle }
    public struct Pose { public float lean, roll, y, headX, headY, lx, lz, rx, rz, ll, lr, wrist, lie; }
    public class Body { public int id, look; public Vector3 pos, last; public float yaw, phase, still, cheer, seen; public bool fresh = true; internal Pose p; public int st; }
    public readonly Dictionary<int, Body> all = new(); readonly World W; readonly Fx X; public readonly List<Vector3> spots = new(); public readonly Vector4[] feet = new Vector4[8]; public bool cooking; public Vector3 cookAt;
    public Folk(World w, Fx x) { W = w; X = x; }
    static Quaternion R(float x, float y = 0, float z = 0) => Quaternion.Euler(x, y, z);
    static Matrix4x4 T(float x, float y, float z, Quaternion q) => Matrix4x4.TRS(new Vector3(x, y, z), q, Vector3.one);
    static float Ease(float t) => t * t * (3 - 2 * t);
    static float Swing(float q) => q < .14f ? 1 : q < .68f ? 1 - Ease((q - .14f) / .54f) : Mathf.Pow((q - .68f) / .32f, 2.4f);      // 내려친 채 잠깐, 천천히 들고, 빠르게 내려쳐요

    public void Draw(float dt, Land land)
    {
        var F = Link.F; int n = Mathf.Min(20, (int)F[23]); float now = Time.time, rate = F[13]; spots.Clear(); cooking = false; for (int k = 0; k < 8; k++) feet[k] = Vector4.zero; int row = 0;
        for (int k = 0; k < n; k++)
        {
            int q = 40 + k * 20, id = (int)F[q]; if (!all.TryGetValue(id, out var b)) all[id] = b = new Body { id = id, look = (int)F[q + 1] + 1, yaw = 135 }; b.seen = now; if (F[q + 4] < .5f) { b.fresh = true; continue; }
            float i = F[q + 2], j = F[q + 3]; var st = (St)(int)F[q + 5]; float ph = F[q + 6]; var to = new Vector3(F[q + 7], 0, -F[q + 8]); bool has = F[q + 7] >= 0; int carry = (int)F[q + 9]; var at = new Vector3(i, 0, -j); float mood = F[q + 11];
            if (st == St.Aboard) { Aboard(b, k, (int)F[q + 14], dt, ref row); continue; }
            if (has) { var d = to - at; d.y = 0; at += st == St.Fish ? d * .75f : d.magnitude > 1.2f ? Vector3.zero : d * .16f; }
            bool room = Room.On; float hgt = room ? F[q + 18] : land.H(at.x, -at.z); var on = room ? null : W.At(Mathf.RoundToInt(at.x), Mathf.RoundToInt(-at.z)); if (on != null && on.done) hgt = on.kind switch { "bridge" => .08f, "dock" => .06f, "yard" => .07f, _ => hgt }; at.y = hgt;
            if (b.fresh || (at - b.pos).sqrMagnitude > 4) { b.pos = at; b.last = at; b.fresh = false; } b.pos = Vector3.Lerp(b.pos, at, 1 - Mathf.Exp(-dt * (st == St.Walk ? 40 : 9))); var move = b.pos - b.last; move.y = 0; float went = move.magnitude; b.last = b.pos;
            float face = b.yaw; if (st == St.Walk && went > .0008f) face = Mathf.Atan2(move.x, move.z) * Mathf.Rad2Deg; else if (has) { var d = to - b.pos; if (d.x * d.x + d.z * d.z > .01f) face = Mathf.Atan2(d.x, d.z) * Mathf.Rad2Deg; } else if (st != St.Walk && b.st != (int)st) face = Mathf.Atan2(F[q + 15], -F[q + 16]) * Mathf.Rad2Deg; if (!room && F[q + 17] > .5f && st != St.Walk) { var h = W.Hearth(); if (h is Vector3 f) face = Mathf.Atan2(f.x - b.pos.x, f.z - b.pos.z) * Mathf.Rad2Deg; }
            if (!room && st == St.Sleep && W.Hearth() is Vector3 hh && (hh - b.pos).sqrMagnitude < 12) face = Mathf.Atan2(hh.x - b.pos.x, hh.z - b.pos.z) * Mathf.Rad2Deg + 90; b.yaw = Mathf.LerpAngle(b.yaw, face, 1 - Mathf.Exp(-dt * 11)); if (b.st != (int)st) { b.st = (int)st; b.still = 0; } b.still += dt; if (st == St.Walk) { b.phase += went * 5.6f; if (!room) land.Step(i, j, dt * rate); if (!room && Random.value < dt * 2.2f * rate) X.Dust(b.pos, F[8] > .4f); } b.cheer = Mathf.Max(0, b.cheer - dt);

            var P = new Pose(); float s = Mathf.Sin(b.phase), quick = 14; string tool = null; float seed = id * 1.7f;
            switch (st)
            {
                case St.Walk: P.ll = s * 38; P.lr = -s * 38; P.lx = -s * 34; P.rx = s * 34; P.lz = P.rz = 8; P.y = Mathf.Abs(Mathf.Cos(b.phase)) * .035f; P.lean = mood > 0 ? 12 : 5; P.headX = mood > 0 ? 14 : 0; P.roll = s * 3; quick = 30; break;
                case St.Chop: { float w = Swing(ph); P.lx = P.rx = Mathf.Lerp(-172, -62, w); P.lz = P.rz = -14; P.lean = Mathf.Lerp(-9, 24, w); P.wrist = Mathf.Lerp(-35, 66, w); P.ll = -14; P.lr = 14; P.y = -.02f * w; tool = "axe"; quick = 60; break; }
                case St.Mine: { float w = Swing(ph); P.lx = P.rx = Mathf.Lerp(-178, -48, w); P.lz = P.rz = -14; P.lean = Mathf.Lerp(-10, 34, w); P.wrist = Mathf.Lerp(-30, 72, w); P.ll = -16; P.lr = 16; P.y = -.03f * w; tool = "pick"; quick = 60; break; }
                case St.Till: { float w = Swing(ph); P.lx = P.rx = Mathf.Lerp(-138, -46, w); P.lz = P.rz = -12; P.lean = Mathf.Lerp(0, 36, w); P.wrist = Mathf.Lerp(-10, 62, w); P.ll = -14; P.lr = 14; tool = "hoe"; quick = 60; break; }
                case St.Build: { float w = Swing(ph); P.rx = Mathf.Lerp(-150, -72, w); P.wrist = Mathf.Lerp(-40, 40, w); P.lx = -62; P.lz = -10; P.lean = Mathf.Lerp(2, 14, w); P.headX = 6; tool = "hammer"; quick = 60; break; }
                case St.Pick: case St.Find: { float w = .5f + .5f * Mathf.Sin(ph * Mathf.PI * 2); P.lean = 34; P.lx = Mathf.Lerp(-52, -92, w); P.rx = Mathf.Lerp(-92, -52, w); P.lz = P.rz = -6; P.headX = -8; P.y = -.05f; P.ll = -10; P.lr = 10; quick = 24; if (F[q + 14] < -1.5f) { tool = "homi"; P.wrist = -20 + w * 30; } break; }
                case St.Fish: { bool pull = (int)F[q + 12] % 6 == 5; float w = pull ? Ease(Mathf.Clamp01(ph * 1.4f)) : 0; P.rx = P.lx = Mathf.Lerp(-58, -104, w); P.lz = P.rz = -16; P.wrist = Mathf.Lerp(-6, -22, w); P.lean = Mathf.Lerp(4, -14, w); P.headX = 6; P.y = Mathf.Sin(now * 1.6f + seed) * .006f; tool = "rod"; break; }
                case St.Angle: { bool pull = (int)F[q + 12] == 5; float w = pull ? Ease(Mathf.Clamp01(ph * 1.4f)) : 0; P.y = -.2f; P.ll = P.lr = -72; P.rx = P.lx = Mathf.Lerp(-52, -98, w); P.lz = P.rz = -14; P.wrist = Mathf.Lerp(-4, -24, w); P.lean = Mathf.Lerp(-4 + Mathf.Sin(now * .9f + seed) * 2, -16, w); P.headX = Mathf.Sin(now * .5f + seed) * 6 + 4; P.headY = Mathf.Sin(now * .33f + seed * 2) * 16; tool = "rod"; break; }        // 모래밭에 앉아 쉬어요
                case St.Give: P.lx = P.rx = -68; P.lz = P.rz = -8; P.lean = 26 * Mathf.Sin(Mathf.Clamp01(ph) * Mathf.PI); break;
                case St.Cook: P.rx = -58 + Mathf.Sin(now * 5 + seed) * 16; P.lx = -30; P.rz = -10 + Mathf.Cos(now * 5 + seed) * 12; P.lean = 16; P.headX = 10; cooking = true; cookAt = to; break;
                case St.Eat: { P.y = -.2f; P.ll = P.lr = -84; P.lx = -58; P.lz = -14; float w = Mathf.Max(0, Mathf.Sin(now * 2.6f + seed)); P.rx = Mathf.Lerp(-48, -128, w); P.rz = Mathf.Lerp(-10, -26, w); P.headX = Mathf.Lerp(8, -2, w); P.headY = Mathf.Sin(now * .5f + seed * 3) * 26; P.lean = -3; tool = "bowl"; break; }
                case St.Sit: case St.Talk: case St.Dine: case St.Toast: {
                    P.y = -.2f; P.ll = P.lr = -82; P.lx = P.rx = -40; P.lz = P.rz = -6; float s2 = Mathf.Sin(now * 1.3f + seed); P.headY = Mathf.Sin(now * .45f + seed * 3) * 24; P.lean = 2 + s2 * 1.5f;
                    if (st == St.Dine) { float w = Mathf.Max(0, Mathf.Sin(now * 2.4f + seed)); P.rx = Mathf.Lerp(-52, -126, w); P.rz = Mathf.Lerp(-6, -24, w); P.headX = Mathf.Lerp(12, -2, w); P.headY *= .5f; }
                    else if (st == St.Toast) { P.rx = -128 - ph * 26; P.rz = -4; P.headX = -10; P.headY *= .3f; P.lean = 9 * ph; }
                    else if (st == St.Talk) { if (F[q + 12] > .5f) { P.rx = -70 + Mathf.Sin(now * 4.2f) * 28; P.lx = -62 + Mathf.Sin(now * 3.3f + 1) * 22; P.lz = P.rz = 12; P.headX = Mathf.Sin(now * 5) * 4; P.headY *= .6f; P.lean = 5; } else { float w = Mathf.Max(0, Mathf.Sin(now * .8f + seed * 2) - .6f) * 2.5f; P.rx = Mathf.Lerp(-40, -128, w); P.headX = Mathf.Lerp(Mathf.Sin(now * 2.1f + seed) * 5, -8, w); } } break; }
                case St.Prep: { float w = Mathf.Sin(now * 6 + seed); P.rx = -58 + w * 12; P.lx = -58 - w * 12; P.lz = P.rz = -12; P.lean = 12; P.headX = 14; break; }
                case St.Sleep: P.lie = -90; P.y = room ? .12f : .10f; P.lx = P.rx = 4; P.lz = P.rz = 10; P.headY = 20; quick = 5; break;
                default: { float br = Mathf.Sin(now * 1.9f + seed); P.lean = br * 1.2f; P.lx = 3 + br * 2; P.rx = 3 - br * 2; P.lz = P.rz = 7; P.headY = Mathf.Sin(now * .42f + seed * 5) * 30; P.headX = Mathf.Sin(now * .31f + seed) * 7; float turn = Mathf.Repeat(now * .11f + seed * .37f, 1); if (b.still > 2 && turn < .12f && carry == 0) { P.lx = P.rx = -166; P.lz = P.rz = 14; P.lean = -9; P.headX = -14; } else if (mood > 0) { P.lean = 13; P.headX = 16; } break; }
            }
            if (b.cheer > 0 && st is St.Idle or St.Walk && b.cheer > 0) { float w = Mathf.Abs(Mathf.Sin(b.cheer * 8.5f)); P.lx = P.rx = -158 - w * 16; P.lz = P.rz = 16; P.y += w * .17f; P.lean = -4; P.headX = -12; quick = 26; }
            bool hold = carry > 0 && (st is St.Walk or St.Idle or St.Give or St.Cook || st == St.Eat) && b.cheer <= 0; if (hold) { P.lx = P.rx = -64; P.lz = P.rz = -7; P.lean -= 5; tool = null; }
            b.p = Blend(b.p, P, 1 - Mathf.Exp(-dt * quick)); var tint = mood > 1.5f ? new Vector4(.78f, .9f, 1.12f, 0) : mood > .5f ? new Vector4(.93f, .88f, 1.05f, 0) : Model.White; if (b.fresh) continue;
            var hand = Paint(b.look, b.pos, b.yaw, b.p, tint, out var chest); if (st == St.Sleep) Models.Get((room && F[q + 10] > .5f ? "knitted" : "blanket") + b.look).Draw(Matrix4x4.TRS(b.pos + Vector3.up * .05f, R(0, b.yaw + 180), Vector3.one));
            if (!room && F[q + 19] > .5f && st != St.Sleep) Models.Get("scarf" + b.look).Draw(chest * T(0, .335f, 0, R(0)));
            if (room) { int held = (int)F[q + 19]; if (held == 2 || held == 5) { var mm = held == 5 ? chest * T(0, .1f, .3f, R(0)) : hand * T(0, .02f, .06f, R(90 - b.p.wrist)); var up = mm.GetPosition(); mm = Matrix4x4.TRS(up + Vector3.down * .05f, R(0, b.yaw), Vector3.one); Models.Get("mug").Draw(mm); Models.Get("drink").Draw(mm * T(0, .135f, 0, R(0)), Model.Whole, Room.Drink[Mathf.Clamp((int)F[38], 0, 5)]); if ((int)F[38] == 3) Models.Get("foam").Draw(mm * T(0, .14f, 0, R(0))); } else if (held > 0) { var c0 = (chest * T(0, .08f, .32f, R(0))).GetPosition(); Models.Get("plate").Draw(Matrix4x4.TRS(c0, R(0), Vector3.one)); if (held == 4) Models.Get("food6").Draw(Matrix4x4.TRS(c0 + Vector3.up * .03f, R(0), Vector3.one)); if (held == 3) { foreach (var e in new[] { "crisp", "white", "yolk" }) Models.Get(e).Draw(Matrix4x4.TRS(c0 + Vector3.up * (e == "yolk" ? .045f : e == "white" ? .035f : .03f), R(0), new Vector3(.6f, 1, .6f))); } } if (st == St.Cook) tool = null; }
            if (tool != null) { if (tool == "bowl") Models.Get("bowl").Draw(chest * T(-.05f, .1f, .27f, R(0))); else Models.Get(tool).Draw(hand); }
            if (hold) { string m = carry < 10 ? "hold" + carry : carry < 20 ? "holdx" + (carry - 10) : "holdy" + (carry - 20); Models.Get(m).Draw(chest * T(0, .10f, .30f, R(0)) * Matrix4x4.Scale(Vector3.one * Mathf.Lerp(.85f, 1.15f, F[q + 10] / 20f))); }
            if (st is St.Fish or St.Angle) { var tip = hand.MultiplyPoint3x4(new Vector3(0, 0, .95f)); var fw = R(0, b.yaw) * Vector3.forward; bool pull = (int)F[q + 12] % 6 == 5; var bob = b.pos + fw * 1.75f; bob.y = Land.SEA + Mathf.Sin(now * 2.2f + seed) * .02f + (pull ? Mathf.Sin(ph * 14) * .03f : 0); if (pull && ph > .55f) bob = Vector3.Lerp(bob, tip - Vector3.up * .35f, Ease((ph - .55f) / .45f)); var dir = bob - tip; Models.Get("line").Draw(Matrix4x4.TRS(tip, Quaternion.LookRotation(dir), new Vector3(1, 1, dir.magnitude))); if (pull && ph > .55f) Models.Get("fish").Draw(Matrix4x4.TRS(bob - Vector3.up * .12f, R(-80 + Mathf.Sin(now * 22) * 20, b.yaw), Vector3.one)); else Models.Get("bobber").Draw(Matrix4x4.TRS(bob, R(0), Vector3.one)); if (pull && ph < .55f && Random.value < dt * 14) X.Splash(new Vector3(bob.x, Land.SEA, bob.z), 2); }
            spots.Add(b.pos); if (row < 8) feet[row++] = new Vector4(b.pos.x, b.pos.z, 1, 0); if (id == (int)F[24]) W.Ring(b.pos);
        }
        List<int> gone = null; foreach (var b in all.Values) if (now - b.seen > 2) (gone ??= new()).Add(b.id); if (gone != null) foreach (int id in gone) all.Remove(id);
    }
    static Pose Blend(Pose a, Pose b, float k) { float L(float x, float y) => x + (y - x) * k; return new Pose { lean = L(a.lean, b.lean), roll = L(a.roll, b.roll), y = L(a.y, b.y), headX = L(a.headX, b.headX), headY = L(a.headY, b.headY), lx = L(a.lx, b.lx), lz = L(a.lz, b.lz), rx = L(a.rx, b.rx), rz = L(a.rz, b.rz), ll = L(a.ll, b.ll), lr = L(a.lr, b.lr), wrist = L(a.wrist, b.wrist), lie = L(a.lie, b.lie) }; }
    // 뼈대대로 그려요. 돌려주는 것은 오른손의 자리
    static Matrix4x4 Paint(int look, Vector3 pos, float yaw, Pose p, Vector4 tint, out Matrix4x4 chest) => Paint(look, Matrix4x4.TRS(pos + Vector3.up * p.y, R(p.lie, yaw), Vector3.one * 1.1f), p, tint, out chest);
    static Matrix4x4 Paint(int look, Matrix4x4 root, Pose p, Vector4 tint, out Matrix4x4 chest)
    {
        chest = root * T(0, .29f, 0, R(p.lean, 0, p.roll)); Models.Get("torso" + look).Draw(chest, Model.Whole, tint); Models.Get("head" + look).Draw(chest * T(0, .345f, 0, R(p.headX, p.headY)), Model.Whole, tint);
        Models.Get("arm" + look).Draw(chest * T(-.175f, .31f, 0, R(p.lx, 0, -p.lz)), Model.Whole, tint); var arm = chest * T(.175f, .31f, 0, R(p.rx, 0, p.rz)); Models.Get("arm" + look).Draw(arm, Model.Whole, tint);
        Models.Get("leg" + look).Draw(root * T(-.078f, .29f, 0, R(p.ll)), Model.Whole, tint); Models.Get("leg" + look).Draw(root * T(.078f, .29f, 0, R(p.lr)), Model.Whole, tint); return arm * T(0, -.25f, .02f, R(p.wrist));
    }
    // 배마다 앉는 자리와 바라보는 쪽(w)
    static readonly Vector4[] OnRaft = { new(.12f, .12f, -.46f, 90), new(.12f, .12f, .52f, 40), new(-.42f, .12f, -.2f, 90), new(-.45f, .12f, .38f, 40), new(.55f, .12f, .05f, 90), new(-.62f, .12f, .1f, 40) };
    static readonly Vector4[] OnBoat = { new(.34f, .15f, 0, -90), new(-.30f, .15f, 0, -90), new(-.82f, .20f, 0, 90), new(.84f, .22f, .02f, -90), new(.02f, .12f, .06f, 20), new(-.56f, .12f, -.05f, 60) };
    static readonly Vector4[] OnYacht = { new(-1.28f, .34f, 0, 90), new(-.86f, .32f, .30f, 165), new(-.80f, .32f, -.30f, 15), new(-.22f, .32f, .34f, 195), new(-.16f, .32f, -.36f, -10), new(1.25f, .34f, 0, 90) };
    void Aboard(Body b, int k, int slot, float dt, ref int row)
    {
        b.fresh = true; var F = Link.F; int Q = 40 + k * 20; var ship = W.ShipAt((int)F[Q + 18]); if (ship == null || ship.q < 0) return; int q = ship.q; string kind = ship.t.kind; bool yacht = kind == "yacht", sail = F[q + 5] > .5f, fast = F[q + 6] > .5f, rows = sail && !yacht && slot < 2, feast = F[q + 7] > 2.5f && F[q + 7] < 3.5f; float now = Time.time, t = now * (fast ? 3.4f : 2.1f), seed = b.id * 1.7f, T = F[q + 10];
        var A = yacht ? OnYacht : kind == "boat" ? OnBoat : OnRaft; var s4 = A[Mathf.Clamp(slot, 0, 5)]; var s = new Vector3(s4.x, s4.y, s4.z); bool fishing = F[Q + 17] > .5f && (!yacht || slot is 1 or 2 or 4); float yaw = fishing ? (s.z > .01f || s.z == 0 && slot % 2 == 1 ? 10 : 170) : rows ? -90 : s4.w, turn4 = F[Q + 6], bite = fishing && turn4 > .78f && (int)F[Q + 12] == slot ? (turn4 - .78f) / .22f : 0; var P = new Pose(); float sip = 0;
        if (fishing) { P.y = -.2f; P.ll = P.lr = -76; P.lx = P.rx = Mathf.Lerp(-54, -104, bite); P.lz = P.rz = -14; P.wrist = Mathf.Lerp(-4, -24, bite); P.lean = Mathf.Lerp(0, -14, bite); P.headY = Mathf.Sin(now * .5f + b.id) * 14; }
        else if (rows) { float w = Mathf.Sin(t + slot * .2f); P.y = -.17f; P.ll = P.lr = -80; P.lean = w * 17; P.lx = P.rx = -72 + w * 24; P.lz = P.rz = -8; P.wrist = 30; }
        else if (feast) { P.y = -.2f; P.ll = P.lr = -82; P.lx = -46; P.lz = -8; P.headY = Mathf.Sin(now * .45f + seed * 3) * 24; bool toast = T > 1.2f && T < 4.4f; float w = Mathf.Max(0, Mathf.Sin(now * .9f + seed * 2) - .35f) * 1.5f; sip = w; if (toast) { P.rx = -150 + Mathf.Sin(now * 5 + seed) * 6; P.headX = -12; P.lean = 7; } else { P.rx = Mathf.Lerp(-44, -126, w); P.headX = Mathf.Lerp(Mathf.Sin(now * 2.1f + seed) * 5, -8, w); P.lean = 2 + Mathf.Sin(now * 1.3f + seed) * 2; } P.rz = -5; }
        else if (yacht && slot == 0) { P.y = -.2f; P.ll = P.lr = -80; P.rx = -60 + Mathf.Sin(now * .8f) * 8; P.rz = 24; P.lx = -24; P.headY = Mathf.Sin(now * .4f) * 20; P.lean = 3; }        // 키를 잡아요
        else { P.y = -.2f; P.ll = P.lr = -84; P.lx = P.rx = -18; P.headY = Mathf.Sin(now * .6f + b.id) * 34; P.lean = 5; if (yacht && sail && Mathf.Repeat(now * .09f + seed * .37f, 1) < .12f) { P.rx = -160; P.rz = 18 + Mathf.Sin(now * 9) * 22; P.headX = -8; } }
        b.p = Blend(b.p, P, 1 - Mathf.Exp(-dt * 12)); var root = ship.m * Matrix4x4.TRS(s + Vector3.up * b.p.y, R(0, yaw), Vector3.one * 1.1f); var hand = Paint(b.look, root, b.p, Model.White, out _); b.pos = b.last = root.GetPosition();
        if (feast) { var at = (hand * T0(0, .02f, .06f)).GetPosition() + Vector3.down * .05f; var mm = Matrix4x4.TRS(at, R(sip * -30, ship.yaw + yaw), Vector3.one); int dr = Mathf.Clamp((int)F[q + 11] / 10, 0, 5); Models.Get("mug").Draw(mm); Models.Get("drink").Draw(mm * T0(0, .135f, 0), Model.Whole, Room.Drink[dr]); if (dr == 3) Models.Get("foam").Draw(mm * T0(0, .14f, 0)); }
        if (fishing) { Models.Get("rod").Draw(hand); var tip = hand.MultiplyPoint3x4(new Vector3(0, 0, .95f)); var to = root.rotation * Vector3.forward * 1.9f; var bob = new Vector3(b.pos.x + to.x, Land.SEA + .02f + Mathf.Sin(now * 2.2f + b.id) * .02f, b.pos.z + to.z); if (bite > 0) bob = Vector3.Lerp(bob, tip - Vector3.up * .45f, Ease(bite)); var dir = bob - tip; Models.Get("line").Draw(Matrix4x4.TRS(tip, Quaternion.LookRotation(dir), new Vector3(1, 1, dir.magnitude))); if (bite > 0) Models.Get("fish").Draw(Matrix4x4.TRS(bob - Vector3.up * .2f, R(-80 + Mathf.Sin(now * 22) * 20, root.rotation.eulerAngles.y), Vector3.one * 1.7f)); else Models.Get("bobber").Draw(Matrix4x4.TRS(bob, R(0), Vector3.one)); }
        if (rows) foreach (float side in kind == "boat" ? new[] { -1f, 1f } : new[] { slot == 0 ? -1f : 1f }) { bool bo = kind == "boat"; float w = Mathf.Sin(t), d = Mathf.Cos(t), x = bo ? s.x - .22f : -.12f; Models.Get("oar").Draw(ship.m * Matrix4x4.TRS(new Vector3(x + w * .14f, bo ? .46f : .5f, side * (bo ? .44f : .55f)), Quaternion.LookRotation(new Vector3(-w * .45f, -.42f - d * .2f, side)), Vector3.one * 1.25f)); if (d > .9f && Random.value < dt * (bo ? 10 : 20)) X.Splash(ship.m.MultiplyPoint3x4(new Vector3(x - .08f, -.25f, side * 1.35f)), 2); }
    }
    static Matrix4x4 T0(float x, float y, float z) => Matrix4x4.Translate(new Vector3(x, y, z));
    // 멀리서 손을 흔드는 사람, 장터의 장수
    public void Wave(int look, Vector3 pos, float yaw, bool calm, float seed) { float t = Time.time * 5.5f + seed; var P = calm ? new Pose { lx = -20, rx = -26 + Mathf.Sin(t * .3f) * 12, lz = 12, rz = 12, headY = Mathf.Sin(t * .12f) * 26, lean = 3 } : new Pose { rx = -160, rz = 18 + Mathf.Sin(t) * 24, lx = 8, lz = 12, y = Mathf.Abs(Mathf.Sin(t * .5f)) * .05f, headX = -8, roll = Mathf.Sin(t) * 3 }; Paint(look, pos, yaw, P, Model.White, out _); }
    public void Cheer(Vector3? near, float sec = 1.6f) { foreach (var b in all.Values) if (near is not Vector3 v || (b.pos - v).sqrMagnitude < 40) b.cheer = sec; }
}
