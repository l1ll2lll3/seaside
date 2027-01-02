using System.Collections.Generic;
using System.Globalization;
using UnityEngine;

// 바닷가 섬 — 규칙이 보낸 물건을 받아 그려요. 글줄의 뜻은 3d/src/feed.js에 있어요
public class Thing
{
    public int id, i, j, w, hp, mark, a, b, c; public string kind; public bool done, paid; public float born, shake, fade = 1, rnd, up = 0; public Vector3 at, walk, top; public float yaw = 135, step; public bool walked; public List<Beast> herd; public float turn, full, top2; public int[] kin = System.Array.Empty<int>();
    public float Mid => (w - 1) / 2f;
}
public class Beast { public float u, v, tu, tv, wait, yaw, peck, walk, rise; public bool eat, food, rest, top, inn; }
// 배 한 척: 자리와 방향, 지나온 물살. open은 돛을 편 정도예요
public class Ship { public Thing t; public Matrix4x4 m = Matrix4x4.identity; public Vector3 at; public float yaw, to, open, tilt; public bool wasSail, seen; public int q; public readonly List<Vector3> trail = new(); public readonly Vector4[] trailOut = new Vector4[14]; }
public class World
{
    public readonly Dictionary<int, Thing> all = new(); readonly Dictionary<int, Thing> cell = new(); readonly List<Thing> trees = new(); readonly List<(Model m, Vector3 at, Quaternion rot, float s, Vector4 p, float t, bool fall)> dying = new(); public Land land; public Fx X; public Folk F; public readonly Dictionary<int, Ship> ships = new(); string ghost; Vector3 ghostAt; bool ghostOk; int ghostWay; List<Vector2Int> ghostCells = new(); public readonly List<(Vector3 at, float r, Vector3 col)> lamps = new();
    static readonly Dictionary<string, float> Tall = new() { ["hut"] = 3f, ["forge"] = 3f, ["oven"] = 2.2f, ["brewery"] = 2.9f, ["dairy"] = 2.9f, ["loom"] = 2.9f, ["ranch"] = 1.6f, ["fold"] = 1.7f, ["well"] = 1.8f, ["store"] = 2.3f, ["mill"] = 5.4f, ["coop"] = 1.6f, ["pen"] = 1.6f, ["fire"] = .5f, ["lamp"] = 1.7f, ["dock"] = .5f, ["net"] = .8f, ["raft"] = 2.6f, ["boat"] = .8f, ["yacht"] = 3.7f, ["snowman"] = 1.4f, ["bridge"] = .6f, ["bed"] = .5f, ["fence"] = .7f, ["field"] = .2f };
    static readonly Vector4 Raw = new(1.25f, 1.45f, 1.75f, 0); static readonly Vector4 Chop = new(1, .55f, .12f, .9f), Mine = new(.42f, .72f, 1, .9f), Pick = new(1, .32f, .42f, .9f), Stuck = new(1, .15f, .12f, .95f), Site = new(1, .82f, .3f, .85f);
    static Quaternion R(float x, float y = 0, float z = 0) => Quaternion.Euler(x, y, z); static Matrix4x4 M(Vector3 p, Quaternion q, float s = 1) => Matrix4x4.TRS(p, q, Vector3.one * s);
    static float Back(float t) { t = Mathf.Clamp01(t) - 1; return 1 + 2.7f * t * t * t + 1.7f * t * t; }
    public Thing At(int i, int j) => cell.TryGetValue(i * 100 + j, out var t) ? t : null;
    public Vector3? Hearth() { foreach (var t in all.Values) if (t.kind == "fire" && t.done) return t.at; return null; }
    public void Ring(Vector3 p) => Models.Get("mark").Draw(Matrix4x4.TRS(p + Vector3.up * .06f, R(0), Vector3.one * (1.05f + Mathf.Sin(Time.time * 5) * .05f)), new Vector4(1, 1, 0, 1), new Vector4(1, 1, 1, .95f));
    public bool SomeTree(Vector3 eye, float reach, out Vector3 at, out int tone) { at = default; tone = 0; for (int k = 0; k < 5 && trees.Count > 0; k++) { var t = trees[Random.Range(0, trees.Count)]; if (t.kind != "tree" || (t.at - eye).sqrMagnitude > reach * reach) continue; at = t.at; tone = t.id % 3; return true; } return false; }
    static int Int(string s) => int.Parse(s, CultureInfo.InvariantCulture); static float Num(string s) => float.Parse(s, CultureInfo.InvariantCulture);

    public void Read(string line)
    {
        var a = line.Split('|'); switch (a[0])
        {
            case "O": Put(a); break; case "X": Drop(Int(a[1]), a[2] == "1"); break; case "E": Event(a); break;
            case "G": ghost = a.Length > 5 && a[1] != "" ? a[1] : null; if (ghost != null) { ghostOk = a[4] == "1"; ghostWay = Int(a[6]); ghostAt = new Vector3(Int(a[2]), 0, -Int(a[3])); ghostCells.Clear(); if (a[5] != "") foreach (var q in a[5].Split(';')) { var e = q.Split(','); ghostCells.Add(new(Int(e[0]), Int(e[1]))); } } break;
        }
    }
    void Put(string[] a)
    {
        int id = Int(a[1]); bool isNew = !all.TryGetValue(id, out var t); if (isNew) { t = new Thing { id = id, kind = a[2], born = Time.time, rnd = (id * 37 % 97) / 97f }; all[id] = t; } else { Cells(t, false); t.kind = a[2]; }
        t.i = Mathf.RoundToInt(Num(a[3])); t.j = Mathf.RoundToInt(Num(a[4])); t.w = Int(a[5]); int f = Int(a[6]); t.done = (f & 1) > 0; t.paid = (f & 2) > 0; t.hp = Int(a[7]); t.mark = Int(a[8]); t.a = Int(a[9]); t.b = Int(a[10]); t.c = Int(a[11]); if (a.Length > 12 && a[12] != "") t.kin = System.Array.ConvertAll(a[12].Split(','), Int); t.at = land.Spot(t.i + t.Mid, t.j + t.Mid); if (t.w > 1 || Tall.ContainsKey(t.kind)) t.at.y = Mathf.Max(t.at.y, -.02f); Cells(t, true); if (isNew && t.kind is "tree") trees.Add(t);
    }
    public static bool Sails(Thing t) => t.kind is "raft" or "boat" or "yacht";
    public Ship ShipAt(int n) { int id = (int)Link.F[440 + Mathf.Clamp(n, 0, 2) * 12]; return ships.TryGetValue(id, out var s) ? s : null; }
    void Cells(Thing t, bool on)
    {
        if (Sails(t) || t.kind is "goat" or "fowl" or "nest" or "lily") return; int n = t.kind == "bridge" ? t.b : t.w; for (int a = 0; a < n; a++) for (int b = 0; b < (t.kind == "bridge" ? 1 : t.w); b++) { int i = t.i + (t.kind == "bridge" ? t.a == 0 ? a : 0 : a), j = t.j + (t.kind == "bridge" ? t.a == 1 ? a : 0 : b); if (on) cell[i * 100 + j] = t; else if (At(i, j) == t) cell.Remove(i * 100 + j); }
        if (t.kind is "tree" or "pine" or "bigpine" or "bush" or "reed" or "lamp" or "fence" or "pebble" or "lost1" or "lost2" or "lost3" or "stump") return; if (t.kind is "rock" or "copper" or "rubble") { land.Take(t.i, t.j, 1, on, true); return; } if (t.kind is not ("bridge" or "dock" or "net")) land.Take(t.i, t.j, t.w, on);
    }
    void Drop(int id, bool fall)
    {
        if (!all.TryGetValue(id, out var t)) return; all.Remove(id); ships.Remove(id); Cells(t, false); trees.Remove(t); var q = Pose(t); if (t.kind is "tree" or "pine" or "bigpine" or "reed" || t.kind is "rock" or "copper" or "pebble" or "bush" or "rubble" or "stump") dying.Add((Models.Get(Name(t)), t.at, R(0, t.rnd * 360), q, new Vector4(t.rnd, t.id % 3, 1000, 1), 0, fall)); else X.Poof(t.at, 5 * t.w, t.w * .5f);
        if (fall) { X.Leaves(t.at + Vector3.up * 1.6f, 14, .5f, Link.F[9] > .3f); }
    }
    static float Pose(Thing t) => t.kind is "tree" or "pine" or "bigpine" ? .88f + t.rnd * .26f : t.kind is "rock" or "copper" ? .92f + t.rnd * .2f : 1;
    static string Name(Thing t) => t.kind switch { "tree" => "tree" + (t.id * 7 + t.i * 3 + t.j) % 3, "pine" => "pine" + t.id % 3, "bigpine" => "bigpine" + t.id % 2, "rock" => "rock" + t.id % 3, "copper" => "copper" + t.id % 2, "pebble" => "pebble" + t.id % 3, "rubble" => "rubble" + t.id % 2, "reed" => "reed" + t.id % 3, "bush" => "bush" + t.id % 2, _ => t.kind };

    void Event(string[] a)
    {
        string type = a[1], what = a[2]; int id = Int(a[3]); var p = land.Spot(Num(a[4]), Num(a[5])); all.TryGetValue(id, out var t); string kind = a.Length > 7 ? a[7] : "";
        switch (type)
        {
            case "hit":
                if (what is "forge" or "smelt") { var an = (t?.at ?? p) + (what == "forge" ? new Vector3(.34f, .6f, -.34f) : new Vector3(-.3f, .5f, 0)); if (what == "forge") { X.Spark(an, 9); if (t != null) t.turn = .25f; } else X.Spark(an, 4); break; } if (t != null && what != "collect" && what != "fish") t.shake = .22f; if (what == "chop") { X.Chips(p + Vector3.up * .5f, 6, 0); if (kind != "reed") X.Leaves(p + Vector3.up * 1.7f, 2, .5f, Link.F[9] > .3f); } else if (what == "mine") X.Chips(p + Vector3.up * .4f, 6, 1); else if (what == "build") { if (kind == "field") X.Chips(p, 4, 2); else if (kind == "snowman") X.Chips(p + Vector3.up * .4f, 5, 1); else { float r = t != null ? t.w * .55f : .5f; var q = p + new Vector3(Random.Range(-r, r), Random.Range(.2f, .9f), Random.Range(-r, r)); X.Chips(q, 3, 0); X.Dust(q, false); } } else if (what is "pick" or "reap") X.Leaves(p + Vector3.up * .4f, 3, .3f, false); break;
            case "built": if (kind == "field") X.Poof(p, 2, .3f); else { float w = t?.w ?? 1; X.Poof(p, (int)(14 * w), w * .6f); X.Stars(p + Vector3.up * (Tall.TryGetValue(kind, out var h) ? h * .6f : 1), w > 1 ? 40 : 16); if (t != null) { t.up = .5f; t.born = Time.time - 1; } F.Cheer(p, w > 1 ? 2.4f : 1.2f); } break;
            case "bunk": X.Stars(p + Vector3.up * 1.6f, 34); F.Cheer(p, 2); break; case "forged": X.Stars(p + Vector3.up * 1.2f, 34); F.Cheer(p, 2); break; case "bite": X.Splash(new Vector3(p.x + (id % 2 == 0 ? -1.1f : 1.1f), Land.SEA, p.z + (id % 2 == 0 ? 1.1f : -1.1f)), 12); break; case "netset": case "netup": X.Splash(new Vector3(p.x, Land.SEA, p.z), 18); if (type == "netup") F.Cheer(p, 1.6f); break; case "hatch": case "brood": case "milked": case "brushed": case "kid": case "shorn": X.Stars(p + Vector3.up * .7f, 14); break; case "lug": X.Chips(p + Vector3.up * .3f, 5, a[2] == "stone" ? 1 : 0); break; case "cooked": X.Steam(p + Vector3.up * .8f, 6); break; case "role": X.Stars(p + Vector3.up * 3.5f, 22); break; case "razed": X.Poof(p, 26, 1); X.Chips(p + Vector3.up * .6f, 18, 0); break;
            case "dealt": p.y = Land.SEA; X.Stars(p + Vector3.up, 26); F.Cheer(p); break; case "landed": p.y = Land.SEA; X.Stars(p + Vector3.up, what == "home" ? 40 : 18); F.Cheer(p, 2.2f); X.Splash(p, 14); break; case "feast": p.y = Land.SEA; X.Stars(p + Vector3.up * 1.6f, 34); break; case "refit": X.Poof(new Vector3(p.x, Land.SEA + .2f, p.z), 12, .9f); break;
            case "joined": X.Stars(p + Vector3.up * .9f, 34); F.Cheer(p, 2.6f); break; case "goal": F.Cheer(null, 1.3f); break; case "gain": if (t != null) t.up = .22f; break; case "stoke": X.Chips(p + Vector3.up * .3f, 5, 0); break; case "fed": X.Leaves(p, 4, .4f, false); break;
            case "placed": X.Poof(p, 4, .4f); break; case "sip": { var w = t != null && t.kin.Length > 0 ? R(0, t.kin[0]) * Vector3.forward * .6f : Vector3.zero; X.Splash(p + w + Vector3.up * .05f, 4); break; } case "haylaid": X.Chips(p + Vector3.up * .5f, 8, 0); break; case "chicks": case "fowlfree": X.Stars(p + Vector3.up * .8f, 30); break; case "foundegg": case "basket": X.Stars(p + Vector3.up * .7f, 14); break; case "melt": X.Splash(p + Vector3.up * .4f, 16); break; case "cast": X.Splash(new Vector3(p.x, Land.SEA, p.z), 12); break;
        }
    }

    public void Draw(float dt, Vector3 eye, float reach)
    {
        lamps.Clear(); pets.Clear(); foreach (var t in all.Values) if (t.kind is "goat" or "fowl" && t.walked) pets.Add(t.walk); foreach (var q in F.spots) pets.Add(q); var G = Link.F; float now = Time.time, dark = G[7], snow = G[8], pulse = .75f + Mathf.Sin(now * 4) * .2f, live = G[13] > 0 ? Mathf.Min(2, G[13]) : 0;
        foreach (var t in all.Values)
        {
            t.shake = Mathf.Max(0, t.shake - dt); t.up = Mathf.Max(0, t.up - dt); if (Sails(t)) { Sail(t, dt); continue; } var d = t.at - eye; if (d.x * d.x + d.z * d.z > reach * reach) { if (t.kind == "fire" && t.done) Lamp(t.at, 6, 1, dark); continue; }
            if (t.mark > 0 && t.kind != "field" || t.mark == 1 || t.mark == 3 || t.mark == 4) { var c = t.mark switch { 1 => Chop, 2 => Mine, 3 => Pick, _ => Stuck }; c.w *= pulse; Tile(t.at, 1, c, .32f); }
            Thing1(t, dt, now, dark, snow, live, pulse);
        }
        for (int k = dying.Count - 1; k >= 0; k--) { var q = dying[k]; q.t += dt; dying[k] = q; if (q.fall) { float u = Mathf.Clamp01(q.t / .62f); var r = Quaternion.AngleAxis(u * u * 88, new Vector3(.5f, 0, .85f)) * q.rot; float gone = Mathf.Clamp01((q.t - .75f) / .35f); if (u >= 1 && q.t - dt < .62f) { var tip = q.at + Quaternion.AngleAxis(88, new Vector3(.5f, 0, .85f)) * Vector3.up * 1.3f; X.Poof(tip, 9, .6f); X.Leaves(tip, 12, .5f, G[9] > .3f); } var p = q.p; p.w = 1 - gone; q.m.Draw(Matrix4x4.TRS(q.at, r, Vector3.one * q.s), p); if (gone >= 1) dying.RemoveAt(k); } else { float u = q.t / .2f; if (u >= 1) { dying.RemoveAt(k); continue; } q.m.Draw(Matrix4x4.TRS(q.at, q.rot, Vector3.one * q.s * (1 - u))); } }
        if (ghost != null) Ghost(now);
    }
    void Tile(Vector3 p, float w, Vector4 c, float fill) => Models.Get("mark").Draw(Matrix4x4.TRS(new Vector3(p.x, Mathf.Max(p.y, -.12f) + .05f, p.z), Quaternion.identity, new Vector3(w, 1, w)), new Vector4(0, w, fill, 1), c);
    void Lamp(Vector3 p, float r, float k, float dark) { float f = 1 + Mathf.Sin(Time.time * 9 + p.x) * .05f + Mathf.Sin(Time.time * 23 + p.z) * .03f; lamps.Add((p + Vector3.up * .7f, r, new Vector3(1.8f, .52f, .18f) * (k * f * (.12f + dark * 1.05f)))); }

    void Thing1(Thing t, float dt, float now, float dark, float snow, float live, float pulse)
    {
        float age = now - t.born, s = Pose(t) * (age < .4f ? .55f + .45f * Back(age / .4f) : 1); var at = t.at; if (t.shake > 0) at.x += Mathf.Sin(t.shake * 75) * .035f * (t.shake / .22f); if (t.up > 0) { float u = t.up / .5f; s *= 1 + Mathf.Sin(u * 12) * .07f * u; }
        bool site = Tall.ContainsKey(t.kind) && !t.done; float tall = Tall.TryGetValue(t.kind, out var q0) ? q0 : 2; var P = new Vector4(t.rnd, t.id % 3, 1000, 1);
        if (site)
        {
            if (t.kind != "field") Tile(at, t.w, new Vector4(Site.x, Site.y, Site.z, Site.w * pulse), .22f); else { Tile(at, 1, new Vector4(.62f, .4f, .22f, .9f), .5f); if (t.hp > 0) Models.Get("soil").Draw(M(at, R(0), .5f + t.hp / 200f)); return; }
            if (!t.paid) P.w = .42f; else { P.z = Mathf.Max(.12f, t.hp / 100f) * tall; if (t.w > 1) Models.Get("scaffold").Draw(Matrix4x4.TRS(at, Quaternion.identity, new Vector3(t.w * 1.02f, Mathf.Min(tall, P.z + .9f), t.w * 1.02f))); }
        }
        else if (t.kind is "tree" or "pine" or "bigpine" or "hut" or "forge" or "brewery" or "dairy" or "loom" or "fold" or "oven" or "store" or "mill" or "stall" or "cave" or "coop" or "pen") { t.fade = Mathf.MoveTowards(t.fade, Hides(t, tall) ? .45f : 1, dt * 3.5f); P.w = t.fade; }
        var m = M(at, Quaternion.identity, s);
        switch (t.kind)
        {
            case "tree": case "pine": case "bigpine": case "rock": case "copper": case "pebble": case "rubble": Models.Get(Name(t)).Draw(M(at, R(0, t.rnd * 360), s), P); break;
            case "reed": { t.turn = Mathf.MoveTowards(t.turn, t.a / 8f, dt * .5f); bool veil = false; foreach (var q in pets) { float dx = q.x - at.x, dz = q.z - at.z, e = (-dx + dz) * .707f; if (e > .1f && e < 1.7f && Mathf.Abs(dx + dz) * .707f < .62f) { veil = true; break; } } t.fade = Mathf.MoveTowards(t.fade, veil ? .42f : 1, dt * 1.6f); P.w = t.fade; P.y = 9; float hi = .78f + t.rnd * .34f; Models.Get(Name(t)).Draw(Matrix4x4.TRS(at, R(0, t.rnd * 360), new Vector3(s, s * hi * (1 - t.turn * .72f), s)), P); break; }
            case "stump": Models.Get("stump").Draw(M(at, R(0, t.rnd * 360), s), P); break;
            case "bush": { var r = M(at, R(0, t.rnd * 360), s); P.y = t.id % 2 * 2; Models.Get(Name(t)).Draw(r, P); if (t.a > 0) Models.Get("berries").Draw(r, P); break; }
            case "hut": Models.Get("hut").Draw(m, P); if (t.done) { if ((dark > .15f || snow > .2f || Link.F[6] < 9) && Random.value < dt * 2.6f * Mathf.Max(.4f, live)) X.Chimney(at + new Vector3(-.45f, 2.75f, .3f), Link.F[11]); if (dark > .3f) lamps.Add((at + new Vector3(.2f, .7f, -1.3f), 2.6f, new Vector3(1.2f, .62f, .24f) * dark * .75f)); } break;
            case "forge": Models.Get("forge").Draw(m, P); if (t.done) { float hot = t.a > 0 && t.b > 0 ? 1 : .25f; t.turn = Mathf.Max(0, t.turn - dt); Models.Get("flame1").Draw(Matrix4x4.TRS(at + new Vector3(-.3f, .3f, .12f), R(0, now * 60), new Vector3(.5f, .35f + .15f * hot + Mathf.Sin(now * 11) * .04f, .5f))); lamps.Add((at + new Vector3(-.2f, .6f, -.5f), 2.2f + hot * 1.6f, new Vector3(1.7f, .55f, .18f) * (hot * (.35f + dark)))); if (t.a > 0 && t.b > 5) Models.Get("hotiron").Draw(M(at + new Vector3(.34f, .58f, -.34f), R(0, 30)), Model.Whole, new Vector4(1, 1, 1, 0) * (.7f + t.turn * 2)); if (hot > .5f && Random.value < dt * 4 * Mathf.Max(.4f, live)) X.Chimney(at + new Vector3(-.3f, 3.2f, .42f), Link.F[11]); } break;
            case "goat": Goat(t, at, s, dt, live, now); break; case "fowl": Fowl(t, at, s, dt, live, now); break;
            case "nest": Models.Get("nest" + Mathf.Clamp(t.a, 0, 4)).Draw(M(at, R(0, t.rnd * 360), s * 1.1f)); break; case "lily": if (snow < .5f) Models.Get("lily" + t.id % 3).Draw(M(new Vector3(at.x, Land.SEA + .045f + Mathf.Sin(now * .9f + t.id) * .008f, at.z), R(0, t.rnd * 360 + Mathf.Sin(now * .2f + t.id) * 8), s)); break;
            case "hay": { t.turn = Mathf.Lerp(t.turn, t.a, .05f); float h = Mathf.Clamp(.22f + t.turn * .09f, .22f, 1.15f); Models.Get("hay").Draw(Matrix4x4.TRS(at, R(0, t.rnd * 360), new Vector3(s * (.75f + h * .3f), s * h, s * (.75f + h * .3f))), P); break; }
            case "loom": Models.Get("loom").Draw(m, P); if (t.done) { if (t.a == 2) t.turn += dt * live * 320; Models.Get("spinwheel").Draw(Matrix4x4.TRS(at + new Vector3(.52f, .52f, -.38f), R(0, 90, 0) * R(0, 0, t.turn), Vector3.one)); int rows = t.a == 3 ? Mathf.CeilToInt(t.b / 100f * 6) : 6; for (int k = 0; k < rows; k++) Models.Get("weave" + k % 2).Draw(m * Matrix4x4.TRS(new Vector3(-.30f, .42f + k * .085f, -.02f), Quaternion.identity, Vector3.one), P); } break;
            case "ranch": Sheep(t, at, P, dt * live, now, dark); break;
            case "fold": Models.Get("fold").Draw(m, P); break; case "well": Models.Get("well").Draw(m, P); break;
            case "dairy": Models.Get("dairy").Draw(m, P); if (t.done) { int w = Mathf.Min(6, t.c / 10 * 2); for (int k = 0; k < Mathf.Max(1, w); k++) Models.Get("wheel").Draw(Matrix4x4.TRS(at + new Vector3(.12f + k % 3 * .24f, .52f + k / 3 * .26f, -.80f), R(0, k * 40), Vector3.one)); if (t.a == 1 || t.a == 2) { lamps.Add((at + new Vector3(-.4f, .7f, -1.1f), 2.2f, new Vector3(1.5f, .8f, .35f) * (.25f + dark))); if (Random.value < dt * 3 * Mathf.Max(.4f, live)) X.Chimney(at + new Vector3(-.45f, 2.75f, .3f), Link.F[11]); } } break;
            case "oven": Models.Get("oven").Draw(m, P); if (t.done) { bool hot = t.a > 0; float u = t.b / 100f; if (hot) { for (int k = 0; k < 3; k++) Models.Get("flame" + k).Draw(Matrix4x4.TRS(at + new Vector3(-.52f + k * .17f, .42f, .34f), R(0, now * 50 + k * 70), new Vector3(.45f, .30f + Mathf.Sin(now * 10 + k) * .05f, .45f))); lamps.Add((at + new Vector3(-.34f, .7f, -.55f), 2.6f, new Vector3(1.8f, .62f, .2f) * (.35f + dark))); if (Random.value < dt * 3 * Mathf.Max(.4f, live)) X.Chimney(at + new Vector3(-.3f, 2.15f, .35f), Link.F[11]); }
                var top = at + new Vector3(.36f, .56f, -.52f); if (t.a == 1) { float w = Mathf.Sin(now * 5.2f) * .5f + .5f; Models.Get("dough").Draw(Matrix4x4.TRS(top, R(0, now * 20), new Vector3(1 + w * .25f, 1.1f - w * .35f, 1 + w * .25f))); } int n = t.a == 2 ? Mathf.CeilToInt(u * 6) : t.a == 3 ? 6 - Mathf.FloorToInt(u * 6) : t.a == 5 ? Mathf.FloorToInt(u * 6) : 0; for (int k = 0; k < n; k++) Models.Get("loaf").Draw(Matrix4x4.TRS(top + new Vector3(-.22f + k % 3 * .22f, 0, -.1f + k / 3 * .2f), R(0, 20 + k * 17), Vector3.one), Model.Whole, t.a == 5 ? Model.White : Raw); int inn = t.a == 3 ? Mathf.FloorToInt(u * 6) : t.a == 4 ? 6 : t.a == 5 ? 6 - Mathf.FloorToInt(u * 6) : 0; for (int k = 0; k < inn; k++) Models.Get("loaf").Draw(Matrix4x4.TRS(at + new Vector3(-.55f + k % 3 * .2f, .44f, -.02f + k / 3 * .2f), R(0, 15 + k * 21), Vector3.one * (t.a == 4 ? .8f + u * .2f : t.a == 5 ? 1 : .8f)), Model.Whole, t.a == 4 ? Vector4.Lerp(Raw, Model.White, u) : t.a == 5 ? Model.White : Raw); if (t.a == 5 && Random.value < dt * 2) X.Steam(top + Vector3.up * .15f, 1); } break;
            case "brewery": Models.Get("brewery").Draw(m, P); if (t.done) { var pot = at + new Vector3(-.30f, .12f, -.34f); int casks = t.c / 10, ripe = t.c % 10; for (int k = 0; k < Mathf.Max(1, casks); k++) { var c = at + new Vector3(.62f, .14f + k / 3 * .42f, .58f - k % 3 * .46f); Models.Get("cask").Draw(Matrix4x4.TRS(c, R(0, 90), Vector3.one)); if (k < casks && k >= ripe && Random.value < dt * .5f) X.Steam(c + Vector3.up * .45f, 1); } if (t.a == 1) Models.Get("paddle").Draw(Matrix4x4.TRS(at + new Vector3(-.30f + Mathf.Sin(now * 2.4f) * .1f, .55f, .44f + Mathf.Cos(now * 2.4f) * .08f), R(Mathf.Sin(now * 2.4f) * 12, 0, Mathf.Cos(now * 2.4f) * 12), Vector3.one)); if (t.a == 2) { for (int k = 0; k < 3; k++) Models.Get("flame" + k).Draw(Matrix4x4.TRS(pot + new Vector3(-.14f + k * .14f, .0f, -.06f), R(0, now * 60 + k * 50), Vector3.one * .28f)); lamps.Add((pot + Vector3.up * .3f, 2.4f, new Vector3(1.7f, .6f, .2f) * (.25f + dark))); if (Random.value < dt * 9) X.Steam(pot + new Vector3(Random.Range(-.15f, .15f), .85f, 0), 1); } } break;
            case "store": Models.Get("store").Draw(m, P); if (t.done) for (int k = 0; k < t.a; k++) { float x = -.55f + k % 4 * .36f; Models.Get(k % 3 == 1 ? "sack" : "crate").Draw(m * Matrix4x4.TRS(new Vector3(x, .12f + (k > 3 ? .3f : 0), -.35f + (k % 2) * .08f), R(0, k * 23 % 40 - 20), Vector3.one)); } break;
            case "mill": { Models.Get("mill").Draw(m, P); if (!t.done) break; t.turn += dt * live * Link.F[11] * 9.5f; Models.Get("sails").Draw(M(at + new Vector3(.82f, 3.62f, -.82f), R(0, -45) * R(0, 0, t.turn)), P); if (t.a == 1) Models.Get("millstone").Draw(M(at + new Vector3(1.15f, 0, .25f), R(0, t.turn * 2))); if (t.a == 2) { float g = dark; lamps.Add((at + new Vector3(.9f, 2.2f, -.9f), 5, new Vector3(1.2f, .9f, .5f) * g)); } break; }
            case "fire": Models.Get("fire").Draw(m, P); if (!t.done) break; { for (int k = 0; k < 3; k++) { float f = 1 + Mathf.Sin(now * (9 + k * 3) + k) * .12f; Models.Get("flame" + k).Draw(Matrix4x4.TRS(at + Vector3.up * (.08f + k * .02f), R(Mathf.Sin(now * 5 + k) * 5, now * (40 + k * 30), Mathf.Cos(now * 4 + k) * 5), new Vector3(1.35f - k * .33f, (1.0f - k * .24f) * f, 1.35f - k * .33f))); } if (F.cooking && (F.cookAt - t.at).sqrMagnitude < 1) Models.Get("spit").Draw(M(at, R(0, 45), 1.1f)); X.Fire(at, dt, Link.F[11]); Lamp(at, 7.5f, 1, dark); Pile(t); } break;
            case "lamp": Models.Get("lamp").Draw(m, P); if (t.done && dark > .1f) lamps.Add((at + Vector3.up * 1.2f, Link.F[14] > 0 ? 6 : 4.2f, new Vector3(1.4f, .74f, .32f) * dark * (Link.F[14] > 0 ? 1.15f : .85f))); break;
            case "yard": Yard(t, m); break;
            case "net": { int k = t.done ? Mathf.Clamp(t.a, 1, 3) : 1; Models.Get("net" + k).Draw(m * Matrix4x4.Translate(new Vector3(0, k > 1 ? Mathf.Sin(now * 1.4f + t.id) * .02f : 0, 0)), P); if (k == 3) for (int f = 0; f < 3; f++) Models.Get("fish").Draw(Matrix4x4.TRS(at + new Vector3(-.18f + f * .2f, Land.SEA + .03f + Mathf.Abs(Mathf.Sin(now * 4 + f * 2)) * .06f, -.16f + f % 2 * .12f), R(Mathf.Sin(now * 7 + f) * 18, f * 110 + now * 20), Vector3.one * .8f)); break; }
            case "dock": Models.Get("dock").Draw(m, P); break;
            case "bridge": for (int k = 0; k < Mathf.Max(1, t.b); k++) Models.Get("plank").Draw(Matrix4x4.TRS(new Vector3(t.i + (t.a == 0 ? k : 0), 0, -(t.j + (t.a == 1 ? k : 0))), R(0, t.a == 1 ? 90 : 0), Vector3.one * (age < .4f ? s : 1)), P); break;
            case "bed": Models.Get("bed" + t.id % 3).Draw(m * Matrix4x4.Scale(new Vector3(1, 1 - .62f * snow, 1)), P); break;
            case "fence": { Models.Get("post").Draw(m, P); (int, int, float)[] L = { (1, 0, 0), (-1, 0, 180), (0, 1, 90), (0, -1, -90) }; foreach (var (a, b, g) in L) if (At(t.i + a, t.j + b) is { kind: "fence" }) Models.Get("rail").Draw(M(at, R(0, g)), P); break; }
            case "snowman": Models.Get("snowman" + (t.done ? 2 : t.hp > 50 ? 1 : 0)).Draw(m, new Vector4(t.rnd, 0, 1000, t.paid || t.done ? 1 : .5f)); break;
            case "field": Field(t, at, now, snow); break;
            case "cave": case "stall": Models.Get(t.kind).Draw(m, P); if (t.kind == "stall") F.Wave(5, at + new Vector3(.1f, .1f, .1f), 180, true, 2); break;
            case "wreck": Models.Get("wreck").Draw(M(at, R(0, -20)), P); F.Wave(t.a + 1, at + new Vector3(-.15f, .12f, -.05f), 135, false, t.id); break;
            case "lost1": case "lost2": case "lost3": F.Wave(t.a + 1, at, 135, false, t.id); break;
            case "coop": case "pen": Herd(t, at, P, dt * live, now, dark); break;
            default: Models.Get(t.kind).Draw(m, P); break;
        }
    }
    // 뒤에 사람이 있으면 비쳐 보여요
    bool Hides(Thing t, float tall) { if (F.spots.Count == 0) return false; float h = t.kind switch { "bigpine" => 4, "mill" => 5, _ => 2.4f }, wide = t.kind switch { "tree" => .75f, "pine" => .55f, "bigpine" => .8f, "mill" => .9f, "coop" or "pen" => .8f, _ => 1.15f }, len = h / Mathf.Tan(Link.F[4] * Mathf.Deg2Rad); foreach (var p in F.spots) { float dx = p.x - t.at.x, dz = p.z - t.at.z, a = (dx + dz) * .707f, b = (-dx + dz) * .707f; if (Mathf.Abs(a) < wide && b > t.w * .3f && b < len) return true; } return false; }

    void Field(Thing t, Vector3 at, float now, float snow)
    {
        Models.Get("soil").Draw(M(at, R(0))); if (snow > .6f && t.b < 100) return; t.full = Mathf.MoveTowards(t.full, t.b, Time.deltaTime * 60); float g = t.full / 100; var P = new Vector4(t.rnd, 0, 1000, 1); var r = R(0, t.id % 4 * 90);
        if (t.a == 0) { if (g < .3f) Models.Get("sprout").Draw(Matrix4x4.TRS(at, r, new Vector3(1, .6f + g * 1.6f, 1)), P); else Models.Get("carrottop").Draw(Matrix4x4.TRS(at + Vector3.up * (1 - g) * .02f, r, new Vector3(1, .35f + g * .75f, 1)), P); if (t.b >= 100) Models.Get("carrot").Draw(M(at, r), P); }
        else if (t.a == 2) { if (g < .2f) Models.Get("sprout").Draw(M(at, r), P); else Models.Get(t.b >= 100 ? "vine1" : "vine0").Draw(Matrix4x4.TRS(at, R(0), new Vector3(1, .45f + g * .55f, 1)), P); }
        else if (g < .25f) Models.Get("sprout").Draw(Matrix4x4.TRS(at, r, new Vector3(1, .8f + g * 2, 1)), P); else Models.Get(t.b >= 100 ? "wheat1" : "wheat0").Draw(Matrix4x4.TRS(at, r, new Vector3(1, .3f + g * .75f, 1)), P);
    }
    void Yard(Thing t, Matrix4x4 m)
    {
        Models.Get("yard").Draw(m); int n = Mathf.Min(9, Mathf.CeilToInt(t.a / 4f)); for (int k = 0; k < n; k++) { int row = k < 4 ? 0 : k < 7 ? 1 : 2, c = row == 0 ? k : row == 1 ? k - 4 : k - 7; Models.Get("log").Draw(m * Matrix4x4.TRS(new Vector3(0, .165f + row * .15f, .38f - (c + row * .5f) * .17f), Quaternion.identity, Vector3.one)); }
        for (int k = 0; k < Mathf.Min(5, Mathf.CeilToInt(t.b / 6f)); k++) Models.Get("pebble" + k % 3).Draw(m * Matrix4x4.TRS(new Vector3(.27f - k % 2 * .16f, .08f + k / 2 * .1f, -.32f), R(0, k * 70), Vector3.one * .62f)); if (t.c > 0) Models.Get(t.c > 14 ? "hold4" : "hold5").Draw(m * Matrix4x4.TRS(new Vector3(-.28f, .08f, -.3f), Quaternion.identity, Vector3.one * .95f));
    }
    void Pile(Thing t)
    {
        if (t.a <= 0) return; int n = Mathf.Clamp(Mathf.CeilToInt(t.a / Mathf.Max(1f, t.b) * 15), 1, 15); (int, int)[] side = { (0, -1), (-1, 0), (1, 0), (0, 1) }; Vector3 p = t.at + new Vector3(-.5f, 0, .6f); foreach (var (a, b) in side) if (At(t.i + a, t.j + b) == null && land.Dry(t.i + a, t.j + b)) { p = land.Spot(t.i + a, t.j + b); break; }
        int k = 0; for (int row = 0; row < 5 && k < n; row++) for (int c = 0; c < 5 - row && k < n; c++, k++) Models.Get("log").Draw(Matrix4x4.TRS(p + new Vector3(0, .09f + row * .15f, -.34f + (c + row * .5f) * .17f), Quaternion.identity, Vector3.one * .95f)); }
    // 물살: 지나온 자리를 기억해 두고, 그 선을 따라 그려요. 배가 돌아도 지나간 물살은 제자리에 있어요
    const int TRAIL = 14;
    void Trail(Ship s, bool sail, bool fast, float dt, string name)
    {
        var trail = s.trail; var trailOut = s.trailOut; float gap = fast ? .75f : .42f; var at = new Vector3(s.at.x, s.at.z, 1); for (int k = 0; k < trail.Count; k++) { var q = trail[k]; q.z -= dt * (sail ? fast ? .6f : .38f : .7f); trail[k] = q; } trail.RemoveAll(q => q.z <= 0);
        if (sail && (trail.Count == 0 || new Vector2(trail[0].x - at.x, trail[0].y - at.y).sqrMagnitude > gap * gap)) { if (trail.Count > 0 && new Vector2(trail[0].x - at.x, trail[0].y - at.y).sqrMagnitude > 16) trail.Clear(); trail.Insert(0, at); if (trail.Count > TRAIL - 1) trail.RemoveAt(trail.Count - 1); }
        float head = trail.Count > 0 ? sail ? 1 : trail[0].z : 0; trailOut[0] = new Vector4(at.x, at.y, head, 0); float far = 0; Vector4 was = trailOut[0]; for (int k = 1; k < TRAIL; k++) { var q = k <= trail.Count ? new Vector4(trail[k - 1].x, trail[k - 1].y, trail[k - 1].z, 0) : new Vector4(was.x, was.y, 0, 0); far += new Vector2(q.x - was.x, q.y - was.y).magnitude; q.w = far; trailOut[k] = q; was = q; } Shader.SetGlobalVectorArray(name, trailOut);
    }
    void Sail(Thing t, float dt)
    {
        var G = Link.F; if (!ships.TryGetValue(t.id, out var s)) ships[t.id] = s = new Ship { t = t, yaw = t.kind == "raft" ? 0 : 20, to = t.kind == "raft" ? 0 : 20 }; s.q = -1; for (int n = 0; n < 3; n++) if ((int)G[440 + n * 12] == t.id) s.q = 440 + n * 12; int q = s.q; bool here = q > 0, raft = t.kind == "raft", yacht = t.kind == "yacht", sail = here && G[q + 5] > .5f, fast = here && G[q + 6] > .5f; int phase = here ? (int)G[q + 7] : 0; float now = Time.time + t.id, big = yacht ? .7f : 1;
        s.at = here ? new Vector3(G[q + 1], 0, -G[q + 2]) : new Vector3(t.i, 0, -t.j); var shore = here ? new Vector3(G[q + 8], 0, -G[q + 9]) : Vector3.zero; float up = shore.magnitude; s.at += shore * .62f; s.at.y = Land.SEA + .06f + up * .24f + Mathf.Sin(now * 1.5f) * (sail ? .045f : .025f) * (1 - up) * big; if (sail) { float to = Mathf.Atan2(G[q + 4], G[q + 3]) * Mathf.Rad2Deg; if (!s.wasSail) { s.trail.Clear(); if (!s.seen) s.yaw = to; } s.to = to; } else if (up > .01f) s.to = s.yaw = Mathf.Atan2(G[q + 9], G[q + 8]) * Mathf.Rad2Deg + 180; else if (here && t.done && (phase == 0 || phase == 4) && !raft && (G[q + 10] != 0 || G[q + 11] != 0)) { float side = Mathf.Atan2(G[q + 11], G[q + 10]) * Mathf.Rad2Deg + 90; if (Mathf.Abs(Mathf.DeltaAngle(s.yaw, side)) > 90) side += 180; s.to = side; if (!s.seen) s.yaw = side; } else if (yacht && (phase == 2 || phase == 3)) { s.to = -45; if (!s.seen) s.yaw = -45; } s.wasSail = sail; s.seen = true;
        s.yaw = Mathf.LerpAngle(s.yaw, s.to, 1 - Mathf.Exp(-dt * (fast ? 6f : yacht ? 2f : 3f))); Trail(s, sail, fast, G[13] > 0 ? dt : 0, raft ? "_Trail" : "_Trail2"); s.tilt = Mathf.Lerp(s.tilt, yacht && sail ? 5.5f : 0, 1 - Mathf.Exp(-dt * 1.5f)); float calm = 1 - up;
        s.m = Matrix4x4.TRS(s.at, R(0, s.yaw) * R(Mathf.Sin(now * 1.1f) * (sail ? 3.2f : 1.6f) * calm * big + s.tilt, 0, Mathf.Sin(now * 1.45f + 1) * (sail ? 3.4f : 1.4f) * calm * big - up * 5), Vector3.one); Shader.SetGlobalVector(raft ? "_Raft" : "_Raft2", new Vector4(s.at.x, s.at.z, sail ? 1 : 0, t.done ? 1 : 0));
        var P = new Vector4(0, 0, 1000, t.done || t.paid ? 1 : .45f); float hp = t.hp / 100f; if (!t.done) Tile(new Vector3(t.i, Land.SEA + .1f, -t.j), 1, Site, .22f); var shake = s.m; if (t.shake > 0) shake = Matrix4x4.Translate(new Vector3(Mathf.Sin(t.shake * 75) * .02f, 0, 0)) * s.m;
        if (raft)
        {
            if (!t.done && t.paid) P.z = Mathf.Max(.15f, hp * 2.6f); Models.Get("raft").Draw(shake, P); if (!t.done) return; s.open = Mathf.MoveTowards(s.open, sail ? 1 : 0, dt * 1.5f); if (s.open > .02f) Models.Get("sailup").Draw(s.m * Matrix4x4.TRS(new Vector3(0, 2.2f * (1 - s.open), 0), Quaternion.identity, new Vector3(s.open, s.open, 1))); if (s.open < .5f) Models.Get("saildown").Draw(s.m); Models.Get("flag").Draw(s.m * Matrix4x4.TRS(new Vector3(0, 2.38f, .1f), R(0, sail ? 0 : 200 - s.yaw + Mathf.Sin(now) * 12), Vector3.one));
        }
        else if (!yacht)
        {
            if (!t.done) { if (up > .01f) foreach (float x in new[] { -.6f, .1f, .7f }) Models.Get("log").Draw(s.m * Matrix4x4.TRS(new Vector3(x, -.22f, 0), R(0, 90), Vector3.one * 1.2f)); if (!t.paid) { Models.Get("boat").Draw(s.m, P); return; } Models.Get("boatrib").Draw(shake); if (hp > .3f) { P.z = s.at.y - .25f + (hp - .3f) / .5f * .95f; if (hp > .8f) P.z = 1000; Models.Get("boat").Draw(shake, P); } if (up is > .02f and < .98f && Random.value < dt * 16) X.Splash(s.m.MultiplyPoint3x4(new Vector3(-1.1f, -.1f, Random.Range(-.4f, .4f))), 2); return; }
            Models.Get("boat").Draw(s.m, P); if (!sail && phase != 2) foreach (float z in new[] { -.2f, .2f }) Models.Get("oar").Draw(s.m * Matrix4x4.TRS(new Vector3(-.15f, .36f, z), R(0, 90 + z * 20), Vector3.one * 1.2f));
        }
        else
        {
            if (!t.done) { if (t.paid) P.z = s.at.y + .55f + hp * 3.3f; Models.Get("yacht").Draw(shake, P); return; }
            Models.Get("yacht").Draw(s.m, P); s.open = Mathf.MoveTowards(s.open, sail || phase == 3 ? 1 : 0, dt * .9f); float o = s.open, swing = sail ? 9 + Mathf.Sin(now * .7f) * 3 : Mathf.Sin(now * .5f) * 4; var boom = s.m * Matrix4x4.TRS(new Vector3(.22f, 0, 0), R(0, swing), Vector3.one); Models.Get("boom").Draw(boom); if (o > .02f) { Models.Get("mainsail").Draw(boom * Matrix4x4.TRS(new Vector3(0, 1.38f * (1 - o), 0), Quaternion.identity, new Vector3(1, o, 1))); Models.Get("jib").Draw(s.m * Matrix4x4.TRS(new Vector3(0, .5f * (1 - o), 0), Quaternion.identity, new Vector3(1, o, 1))); } if (o < .5f) Models.Get("furl").Draw(boom);
            Models.Get("flag").Draw(s.m * Matrix4x4.TRS(new Vector3(.22f, 3.55f, 0), R(0, sail ? 0 : 200 - s.yaw + Mathf.Sin(now) * 12), Vector3.one)); if (G[7] > .1f) { var lp = s.m.MultiplyPoint3x4(new Vector3(-1.45f, .95f, 0)); lamps.Add((lp, 3.4f, new Vector3(1.4f, .74f, .32f) * G[7])); }
            if (phase == 3) { float T = G[q + 10]; int dish = (int)G[q + 11] % 10; if (T < 22) { var top = s.m * Matrix4x4.TRS(new Vector3(.72f, .735f, 0), R(0, 0), Vector3.one * 1.25f); foreach (var (x, z, d) in new[] { (-.1f, -.13f, dish), (.1f, .13f, 0) }) { Models.Get("plate").Draw(top * Matrix4x4.Translate(new Vector3(x, 0, z))); Models.Get("food" + d).Draw(top * Matrix4x4.Translate(new Vector3(x, .03f, z))); } if (Random.value < dt * 2) X.Steam(top.GetPosition() + Vector3.up * .2f, 1); } }
        }
        for (int k = 0; k < t.c % 10; k++) { var g = s.m * Matrix4x4.TRS(raft ? new Vector3(-.3f + k * .55f, .12f, .25f - k * .5f) : yacht ? new Vector3(-.35f - k * .5f, .34f, k * .3f - .15f) : new Vector3(.05f - k * .55f, .12f, 0), R(0, 90 + k * 20), Vector3.one * .9f); Models.Get("goat" + k).Draw(g); Models.Get("goathead" + k).Draw(g * Matrix4x4.TRS(new Vector3(0, .54f, .28f), R(Mathf.Sin(now * .9f + k * 2) * 8, Mathf.Sin(now * .5f + k) * 30), Vector3.one)); for (int e = 0; e < 4; e++) Models.Get("goatleg" + k).Draw(g * Matrix4x4.Translate(new Vector3(e % 2 == 0 ? -.09f : .09f, .36f, e < 2 ? .2f : -.2f))); }
        { int hens = t.c / 10 % 10, straw = t.c / 100; for (int k = 0; k < hens + straw; k++) Models.Get(k < hens ? "holdy6" : "holdy5").Draw(s.m * Matrix4x4.TRS(raft ? new Vector3(.1f + k % 2 * .36f, .14f, -.35f + k / 2 * .34f) : yacht ? new Vector3(-.3f - k % 3 * .34f, .36f, k / 3 * .36f - .18f) : new Vector3(.34f - k % 3 * .36f, .14f, k / 3 * .22f - .08f), R(0, k * 50), Vector3.one * 1.25f)); }
        float w0 = yacht ? 1.5f : raft ? .85f : 1.15f; for (int k = 0; k < t.a; k++) Models.Get(k % 3 == 2 ? "sack" : "crate").Draw(s.m * Matrix4x4.TRS(raft ? new Vector3(-.58f + k % 2 * .30f, .11f + k / 4 * .3f, -.42f + k / 2 % 2 * .8f) : yacht ? new Vector3(-.5f + k % 4 * .3f, .32f + k / 4 * .28f, k % 2 * .5f - .25f) : new Vector3(-.62f + k % 4 * .36f, .1f + k / 4 * .26f, k % 2 * .2f - .1f), R(0, k * 31 % 30), Vector3.one * (raft ? .85f : .72f)));
        if (sail && Random.value < dt * (fast ? 26 : yacht ? 16 : 10)) X.Splash(s.m.MultiplyPoint3x4(new Vector3(w0, 0, Random.Range(-.4f, .4f))), 1);
    }
    // 양 목장: 털이 자란 만큼 부풀어요. a는 양마다의 털(다섯씩 묶은 수), b는 마릿수, c는 깎는 중
    void Sheep(Thing t, Vector3 at, Vector4 P, float dt, float now, float dark)
    {
        var near = P; near.w = 1; Models.Get("ranchfloor").Draw(M(at, R(0)), near); Models.Get("yardfence").Draw(M(at, R(0)), near); Models.Get("ranchhouse").Draw(M(at + new Vector3(-.72f, 0, .78f), R(0), 1.05f), P); if (!t.done) return; t.herd ??= new(); while (t.herd.Count < t.b) { int k = t.herd.Count; t.herd.Add(new Beast { u = k * .6f - .6f, v = -.2f - k % 2 * .4f, tu = k * .6f - .6f, tv = -.2f - k % 2 * .4f, wait = k * .8f, yaw = k * 110 }); } int w5 = t.a;
        for (int k = 0; k < t.herd.Count; k++)
        {
            var b = t.herd[k]; int wool = w5 % 5; w5 /= 5; int kid = k < t.kin.Length ? t.kin[k] : 0, hab = kid % 10; var coat = kid / 10 == 2 ? Dusk : kid / 10 == 1 ? Cream : Model.White; bool bed = dark > (hab == 1 ? .22f : .7f); if (bed) { b.tu = -.8f; b.tv = .5f; b.rest = false; } float du = b.tu - b.u, dv = b.tv - b.v, d = Mathf.Sqrt(du * du + dv * dv), st = dt * .42f; bool go = d > .03f; if (bed && !go) continue; if (go) { float q = Mathf.Min(1, st / d); b.u += du * q; b.v += dv * q; b.yaw = Mathf.LerpAngle(b.yaw, Mathf.Atan2(du, dv) * Mathf.Rad2Deg, 1 - Mathf.Exp(-dt * 5)); b.walk += st * 15; } else if (t.c == 0 && (b.wait -= dt) <= 0 && !Habit(b, hab, k, t.herd)) { b.wait = Random.Range(2f, 6f); b.eat = Random.value < .75f; b.tu = Random.Range(-1.1f, 1.15f); b.tv = Random.Range(-1.05f, .2f); }
            b.peck = Mathf.Lerp(b.peck, !go && b.eat ? .8f + .2f * Mathf.Sin(now * 4 + k * 2) : 0, .08f); var root = M(at + new Vector3(b.u, .015f + (go ? Mathf.Abs(Mathf.Sin(b.walk)) * .02f : 0), b.v) + Vector3.down * (b.rest ? .24f : 0), R(0, b.yaw), k > 2 ? .92f : 1.1f); Models.Get("shorn").Draw(root, Model.Whole, coat); if (wool > 1) { float f = .72f + wool * .08f; Models.Get("fleece").Draw(root * Matrix4x4.TRS(new Vector3(0, .42f, -.01f), Quaternion.identity, Vector3.one * f), Model.Whole, coat); } var head = root * Matrix4x4.TRS(new Vector3(0, .50f, .30f), R(b.peck * 62 + Mathf.Sin(now * .7f + k) * 5, Mathf.Sin(now * .4f + k * 2) * 14), Vector3.one); Models.Get("sheephead").Draw(head); if (wool > 1) Models.Get("curl").Draw(head, Model.Whole, coat); for (int e = 0; e < 4; e++) Models.Get("sheepleg").Draw(root * Matrix4x4.TRS(new Vector3(e % 2 == 0 ? -.10f : .10f, .30f, e < 2 ? .17f : -.18f), R(go ? Mathf.Sin(b.walk + (e == 0 || e == 3 ? 0 : Mathf.PI)) * 24 : b.rest ? e < 2 ? -80 : 80 : 0), Vector3.one));
        }
    }
    // 우리: 짐승은 마당을 돌아다니다 먹이를 먹고, 밤에는 집에 들어가요
    // 빛깔(0 하양, 1 갈색, 2 짙은 색)과 버릇(1 겁쟁이 2 품기 3 먹보 4 오르기 5 잠꾸러기 6 졸졸이). 차례는 sim.js의 HABITS와 같아요
    static readonly Vector4 Dusk = new(.50f, .46f, .54f, 0), Cream = new(1f, .88f, .68f, 0);
    // ---------- 갈대섬에 풀어 키우는 짐승. b는 feed.js가 정한 몸짓이에요 ----------
    readonly List<Vector3> pets = new();
    bool Stroll(Thing t, Vector3 at, float speed, float pace, float dt, float live)      // 다음 칸까지 걸어가요. 멈추면 바라보던 쪽으로 돌아서요
    {
        if (!t.walked) { t.walk = at; t.walked = true; t.yaw = t.kin.Length > 0 ? t.kin[0] : 135; } var go = at - t.walk; go.y = 0; float far = go.magnitude; bool mv = far > .03f; if (far > 3.5f) { t.walk = at; mv = false; }
        else if (mv) { t.walk += go * Mathf.Min(1, dt * live * speed * (far > 1.1f ? 1.5f : 1) / far); t.yaw = Mathf.LerpAngle(t.yaw, Mathf.Atan2(go.x, go.z) * Mathf.Rad2Deg, 1 - Mathf.Exp(-dt * 6)); t.step += dt * live * pace; } else if (t.kin.Length > 0) t.yaw = Mathf.LerpAngle(t.yaw, t.kin[0], 1 - Mathf.Exp(-dt * 3.5f));
        t.walk.y = land.Spot(t.walk.x, -t.walk.z).y; return mv;
    }
    Thing Fold() { foreach (var z in all.Values) if (z.kind == "fold" && z.done) return z; return null; }
    void Goat(Thing t, Vector3 at, float s, float dt, float live, float now)
    {
        bool mv = Stroll(t, at, t.a > 0 ? .88f : 1.15f, 11, dt, live); int b = mv ? 0 : t.b, cl = t.c / 2 > 0 ? 1 : 0; var coat = t.c / 2 == 2 ? Dusk : Model.White; float big = (t.a > 0 ? 1.15f : .68f) * s, id = t.id, ease = 1 - Mathf.Exp(-dt * 4.5f);
        float chew = Mathf.Sin(now * 5 + id) * 3, want = b switch { 1 => 62 + Mathf.Sin(now * 3.4f + id) * 16, 3 => chew, 4 => 74, 5 => -8, 6 => -14 + Mathf.Sin(now * 9) * 7, 7 => 58, _ => Mathf.Sin(now * .8f + id) * 6 }; t.turn = Mathf.Lerp(t.turn, want / 100, 1 - Mathf.Exp(-dt * 7)); float side = b is 0 or 2 or 3 ? Mathf.Sin(now * .5f + id * 2) * 18 : 0;
        t.top2 = Mathf.Lerp(t.top2, b is 3 or 4 ? 1 : 0, ease); var roof = b == 2 ? Fold() : null; t.full = Mathf.MoveTowards(t.full, roof != null ? 1 : 0, dt * 1.4f); if (roof != null) t.top = roof.at + Vector3.up * 1.54f; float up = Mathf.SmoothStep(0, 1, t.full);
        float hop = b == 5 ? Mathf.Abs(Mathf.Sin(now * 5.2f + id)) : 0, push = b == 7 ? .16f + Mathf.Max(0, Mathf.Sin(now * 2.9f)) * .12f : b == 6 ? .14f + Mathf.Sin(now * 9) * .015f : 0; var head = R(0, t.yaw); if (b == 5) head *= R(0, Mathf.Sin(now * 1.3f + id) * 60, Mathf.Sin(now * 5.2f + id) * 6);
        var p = Vector3.Lerp(t.walk, t.top, up) + Vector3.up * (Mathf.Sin(up * Mathf.PI) * .6f + (mv ? Mathf.Abs(Mathf.Sin(t.step)) * .02f : 0) + hop * .30f - t.top2 * .27f * big) + head * Vector3.forward * push; var root = M(p, head, big); float breath = 1 + Mathf.Sin(now * 1.5f + id) * .012f;
        Models.Get("goat" + cl).Draw(root * Matrix4x4.Scale(new Vector3(breath, breath, 1)), Model.Whole, coat); Models.Get("goathead" + cl).Draw(root * Matrix4x4.TRS(new Vector3(0, .54f - (b == 4 ? .07f : 0), .28f + (b == 4 ? .03f : 0)), R(t.turn * 100, side), Vector3.one), Model.Whole, coat);
        for (int e = 0; e < 4; e++) Models.Get("goatleg" + cl).Draw(root * Matrix4x4.TRS(new Vector3(e % 2 == 0 ? -.09f : .09f, .36f, e < 2 ? .2f : -.2f), R(mv ? Mathf.Sin(t.step + (e == 0 || e == 3 ? 0 : Mathf.PI)) * 26 : hop > 0 ? (e < 2 ? -30 : 30) * hop : (e < 2 ? -84 : 84) * t.top2), new Vector3(1, 1 - .52f * t.top2, 1)), Model.Whole, coat); if (t.c % 2 > 0) Models.Get("bell").Draw(root * Matrix4x4.Translate(new Vector3(0, .44f, .33f)));
    }
    void Fowl(Thing t, Vector3 at, float s, float dt, float live, float now)
    {
        bool grown = (t.a & 1) > 0, cock = (t.a & 2) > 0, mv = Stroll(t, at, grown ? 1.2f : 1.45f, 26, dt, live); int b = mv ? 0 : t.b, c = t.c % 10, perch = t.c / 10; if (t.b == 5) b = 5; float id = t.id, size = (grown ? cock ? 1.42f : 1.32f : .74f) * s; var fuzz = !grown ? new Vector4(1.05f, .86f, .3f, 0) : c == 2 && !cock ? Dusk : Model.White; string body = cock && grown ? "rooster" : "hen" + (c > 0 && grown ? 1 : 0), face = cock && grown ? "roosterhead" : "henhead" + (c > 0 && grown ? 1 : 0);
        float want = b switch { 1 => Mathf.Max(0, Mathf.Sin(now * 8 + id * 2)) * 105, 3 => 30 + Mathf.Sin(now * 13) * 24, 4 => Mathf.Repeat(now * .5f + id * .1f, 1) < .6f ? -38 : 0, 6 => 48, _ => Mathf.Sin(now * 1.7f + id) * 7 }; t.turn = Mathf.Lerp(t.turn, want / 100, 1 - Mathf.Exp(-dt * 13)); t.top2 = Mathf.Lerp(t.top2, b is 2 or 3 or 5 or 6 ? 1 : 0, 1 - Mathf.Exp(-dt * 6));
        var p = t.walk; float yaw = t.yaw; if (b == 5 && t.kin.Length > 1 && all.TryGetValue(t.kin[1], out var host) && host.walked) { p = host.walk + Vector3.up * (.58f * 1.15f - host.top2 * .30f + Mathf.Abs(Mathf.Sin(host.step)) * .02f) - Quaternion.Euler(0, host.yaw, 0) * Vector3.forward * .05f; yaw = host.yaw + 12; t.walk = new Vector3(host.walk.x, t.walk.y, host.walk.z); }
        var roof = perch > 0 && !mv ? Fold() : null; t.full = Mathf.MoveTowards(t.full, roof != null ? 1 : 0, dt * 1.3f); if (roof != null) t.top = roof.at + new Vector3(((perch - 1) % 6 - 2.5f) * .31f, perch > 6 ? 1.34f : 1.54f, perch > 6 ? -.34f : 0); float up = Mathf.SmoothStep(0, 1, t.full); if (up > 0) { p = Vector3.Lerp(p, t.top, up) + Vector3.up * Mathf.Sin(up * Mathf.PI) * .55f; if (b == 6) yaw = 150 + Mathf.Sin(id * 7) * 30; }
        float flap = b == 4 ? 1 + Mathf.Max(0, Mathf.Sin(now * 14)) * .06f : 1, puff = b == 6 ? 1.1f : 1; var root = M(p + Vector3.up * ((mv ? Mathf.Abs(Mathf.Sin(t.step)) * .02f : 0) - t.top2 * .115f * size), R(b == 4 ? -14 : 0, yaw + (b == 3 ? Mathf.Sin(now * 15) * 9 : 0), b == 3 ? Mathf.Sin(now * 11) * 16 : 0), size);
        Models.Get(body).Draw(root * Matrix4x4.Scale(new Vector3(flap * puff, puff, puff)), Model.Whole, fuzz); Models.Get(face).Draw(root * Matrix4x4.TRS(new Vector3(0, .24f, .11f + (mv ? Mathf.Sin(t.step * 2) * .02f : 0)), R(t.turn * 100, b is 0 or 2 or 5 ? Mathf.Sin(now * .9f + id * 3) * 26 : 0), Vector3.one), Model.Whole, fuzz); if (b == 3 && Random.value < dt * 5 * Mathf.Max(.3f, live)) X.Dust(p + Vector3.up * .05f, Link.F[8] > .5f);
    }
    static bool Habit(Beast b, int h, int k, List<Beast> L)
    {
        b.rest = b.top = false; float r = Random.value; if (h == 6 && L.Count > 1 && r < .85f) { var m = L[(k + 1) % L.Count]; b.tu = Mathf.Clamp(m.u - .45f, -.9f, 1.1f); b.tv = Mathf.Clamp(m.v - .12f, -1, .25f); b.wait = .6f; b.eat = false; return true; }
        if (h is 2 or 5 && r < .62f) { b.rest = true; b.eat = b.food = false; b.wait = Random.Range(7f, 14f); return true; } if (h == 4 && r < .45f) { b.top = true; b.eat = b.food = false; b.wait = Random.Range(7f, 12f); return true; } return false;
    }
    void Herd(Thing t, Vector3 at, Vector4 P, float dt, float now, float dark)
    {
        bool hen = t.kind == "coop"; var near = P; near.w = 1; Models.Get(hen ? "coopfloor" : "penfloor").Draw(M(at, R(0)), near); Models.Get("yardfence").Draw(M(at, R(0)), near); var house = at + new Vector3(-.72f, 0, .78f); Models.Get(hen ? "coophouse" : "penhouse").Draw(M(house, R(0), 1.05f), P); if (!t.done) return;
        var tr = at + new Vector3(.35f, 0, -1.0f); Models.Get("trough").Draw(M(tr, R(0))); if (t.a > 0) Models.Get(t.b >= 100 ? "grain" : "feed").Draw(Matrix4x4.TRS(tr + Vector3.up * (t.a > 9 ? .03f : -.02f), R(0), Vector3.one)); int laid = t.b % 100; if (laid > 0) Models.Get(hen ? "holdx0" : "holdx1").Draw(M(at + new Vector3(.95f, .02f, .95f), R(0), .8f + laid * .04f));
        int chick = hen && t.c >= 20 ? 3 : 0, n = hen ? 3 + t.c % 20 + chick : 2; if (t.herd != null) { while (t.herd.Count > n) t.herd.RemoveAt(t.herd.Count - 1); while (t.herd.Count < n) t.herd.Add(new Beast { u = Random.Range(-.4f, .9f), v = Random.Range(-.6f, .2f), wait = 1 }); } if (t.herd == null) { t.herd = new(); for (int k = 0; k < n; k++) t.herd.Add(new Beast { u = k * .7f - .5f, v = -.1f - k * .2f, tu = k * .7f - .5f, tv = -.1f - k * .2f, wait = k * .8f, yaw = k * 120 }); }
        for (int k = 0; k < n; k++)
        {
            var b = t.herd[k]; int kid = k < (hen ? 3 : 2) && k < t.kin.Length ? t.kin[k] : 0, hab = kid % 10, mom = 0; foreach (int z in t.kin) if (z % 10 == 2) mom = z / 10; int tone = kid > 0 ? kid / 10 : mom; bool bed = dark > (hab == 1 ? .22f : .7f); if (bed) { b.tu = -.8f; b.tv = .42f; b.rest = b.top = false; } float du = b.tu - b.u, dv = b.tv - b.v, d = Mathf.Sqrt(du * du + dv * dv), st = dt * (hen ? .8f : .62f); bool go = d > .03f; if (bed && !go) continue; if (go) { float m = Mathf.Min(1, st / d); b.u += du * m; b.v += dv * m; b.yaw = Mathf.LerpAngle(b.yaw, Mathf.Atan2(du, dv) * Mathf.Rad2Deg, 1 - Mathf.Exp(-dt * 7)); b.walk += st * (hen ? 26 : 13); } else { if (b.eat && b.food) b.yaw = Mathf.LerpAngle(b.yaw, 180, 1 - Mathf.Exp(-dt * 6)); if ((b.wait -= dt) <= 0 && !Habit(b, hab, k, t.herd)) { b.wait = Random.Range(1.2f, 4.5f); b.food = t.a > 0 && Random.value < (hab == 3 ? .95f : .45f); b.eat = b.food || Random.value < .55f; if (b.food) { b.tu = .35f + (k % 3 - 1) * .42f; b.tv = -.62f; } else { b.tu = Random.Range(-.6f, 1.15f); b.tv = Random.Range(-.65f, .25f); } } }
            float peck = !go && b.eat ? Mathf.Max(0, Mathf.Sin(now * (hen ? 9 : 4.5f) + k * 2)) : 0; b.peck = Mathf.Lerp(b.peck, peck, .4f); b.rise = Mathf.MoveTowards(b.rise, b.top ? 1 : 0, dt * 1.6f); float e2 = Mathf.SmoothStep(0, 1, b.rise); var stand = Vector3.Lerp(new Vector3(b.u, .015f + (go ? Mathf.Abs(Mathf.Sin(b.walk)) * .02f : 0) - (b.rest ? hen ? .1f : .26f : 0), b.v), new Vector3(-.72f, 1.50f, .78f), e2) + Vector3.up * Mathf.Sin(e2 * Mathf.PI) * .5f; var root = M(at + stand, R(0, b.yaw), hen ? k >= n - chick ? .72f : 1.35f : 1.12f); int c = tone > 0 && k < n - chick ? 1 : 0; var fuzz = k >= n - chick ? new Vector4(1.05f, .86f, .3f, 0) : tone == 2 ? Dusk : Model.White;
            if (hen) { Models.Get("hen" + c).Draw(root, Model.Whole, fuzz); Models.Get("henhead" + c).Draw(root * Matrix4x4.TRS(new Vector3(0, .24f, .11f + (go ? Mathf.Sin(b.walk * 2) * .02f : 0)), R(b.peck * 105), Vector3.one), Model.Whole, fuzz); }
            else { Models.Get("goat" + c).Draw(root, Model.Whole, fuzz); Models.Get("goathead" + c).Draw(root * Matrix4x4.TRS(new Vector3(0, .54f, .28f), R(b.peck * 78 + Mathf.Sin(now * .8f + k) * 5), Vector3.one), Model.Whole, fuzz); for (int e = 0; e < 4; e++) Models.Get("goatleg" + c).Draw(root * Matrix4x4.TRS(new Vector3(e % 2 == 0 ? -.09f : .09f, .36f, e < 2 ? .2f : -.2f), R(go ? Mathf.Sin(b.walk + (e == 0 || e == 3 ? 0 : Mathf.PI)) * 26 : b.rest ? e < 2 ? -80 : 80 : 0), Vector3.one), Model.Whole, fuzz); }
        }
    }
    void Ghost(float now)
    {
        float w = ghost is "hut" or "forge" or "oven" or "brewery" or "dairy" or "loom" or "store" or "mill" ? 2 : ghost is "coop" or "pen" or "ranch" ? 3 : 1, m = (w - 1) / 2; var p = ghostAt + new Vector3(m, 0, -m); var tint = ghostOk ? new Vector4(1, 1.05f, 1, .06f) : new Vector4(1, .45f, .42f, .04f); var P = new Vector4(0, 0, 1000, .72f + Mathf.Sin(now * 5) * .08f); void D(string k, Vector3 o) => Models.Get(k).Draw(M(p + o, R(0)), P, tint);
        switch (ghost) { case "bridge": if (ghostCells.Count == 0) D("plank", Vector3.zero); foreach (var c in ghostCells) Models.Get("plank").Draw(Matrix4x4.TRS(new Vector3(c.x, 0, -c.y), R(0, ghostWay == 1 ? 90 : 0), Vector3.one), P, tint); break; case "coop": D("yardfence", Vector3.zero); D("coophouse", new Vector3(-.72f, 0, .78f)); break; case "ranch": D("yardfence", Vector3.zero); D("ranchhouse", new Vector3(-.72f, 0, .78f)); break; case "pen": D("yardfence", Vector3.zero); D("penhouse", new Vector3(-.72f, 0, .78f)); break; case "raft": D("raft", Vector3.up * (Land.SEA + .06f)); D("saildown", Vector3.up * (Land.SEA + .06f)); break; case "boat": D("boat", Vector3.up * (Land.SEA + .06f)); break; case "snowman": D("snowman2", Vector3.zero); break; case "bed": D("bed0", Vector3.zero); break; case "fire": D("fire", Vector3.zero); D("flame0", Vector3.up * .08f); break; case "mill": D("mill", Vector3.zero); Models.Get("sails").Draw(M(p + new Vector3(.82f, 3.62f, -.82f), R(0, -45)), P, tint); break; case "fence": D("post", Vector3.zero); break; case "field": case "wheat": case "grape": break; case "net": D("net1", Vector3.zero); break; default: D(ghost, Vector3.zero); break; }
    }
}
