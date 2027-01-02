using UnityEngine;

// 바닷가 섬 — 여기서 시작해요. 장면마다 규칙을 한 번 부르고(Link), 받은 대로 그려요
public class Island : MonoBehaviour
{
    public Camera cam; public Light sun; public Material lit, mark, sea; public Shader puff;      // 재질을 파일로 두어야 묶어 그리는 셰이더가 웹 판에 들어가요
    Material litM, seaM; Land land; World world; Folk folk; Fx fx; Sky sky; Room room; readonly Pets pets = new(); readonly Lea lea = new(); string mapWas; Matrix4x4[] one = { Matrix4x4.identity }; MaterialPropertyBlock block;

    void Start()
    {
        Application.targetFrameRate = -1; Application.runInBackground = Application.isEditor; Models.Reset(); Model.Lit = litM = lit; Model.Mark = mark; seaM = sea; sky = new Sky(sun, cam);
        block = new MaterialPropertyBlock(); block.SetVectorArray("_P", new[] { Model.Whole }); block.SetVectorArray("_Tint", new[] { Model.White }); Link.Open();
    }
    void OnDestroy() { Link.Close(); land?.Drop(); fx?.Drop(); sky?.Drop(); Models.Reset(); }
    void Read(string all)
    {
        int a = 0; while (a < all.Length)
        {
            int b = all.IndexOf('\n', a); if (b < 0) b = all.Length; var s = all.Substring(a, b - a); a = b + 1; if (s.Length == 0) continue;
            if (s[0] == 'M') { var q = s.Split('|'); if (land == null || q[2] != mapWas) { land?.Drop(); fx?.Drop(); land = new Land(q[2], q[3]); fx = new Fx(transform, land, puff); mapWas = q[2]; } world = new World { land = land, X = fx }; world.F = folk = new Folk(world, fx); room = new Room(fx); }
            else if (s[0] == 'C') { if (world != null) foreach (var t in world.all.Values) land.Take(t.i, t.j, t.w, false); } else if (s[0] == 'H') room?.Read(s); else if (s[0] == 'I') room?.ins.Read(s); else world?.Read(s);
        }
    }
    void Update()
    {
        Read(Link.Tick(Time.unscaledDeltaTime * 1000)); if (world == null || Link.F[0] < .5f) return; float dt = Mathf.Min(.1f, Time.deltaTime);
        if (Room.On) { folk.Draw(dt, land); pets.Draw(dt, land); room.Draw(dt); sky.Draw(dt, world, room); Model.Flush(); return; }        // 오두막 안을 볼 때는 섬을 그리지 않아요
        folk.Draw(dt, land); pets.Draw(dt, land); lea.Draw(dt, land, fx, sky.Eye, sky.Reach); world.Draw(dt, sky.Eye, sky.Reach); fx.Life(dt, sky.Eye, sky.Reach, folk.spots, world); land.Tick(dt * Mathf.Max(0, Link.F[13])); sky.Draw(dt, world);
        var rp = new RenderParams(litM) { matProps = block, receiveShadows = true, shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off }; foreach (var m in land.ground) { rp.worldBounds = m.bounds; Graphics.RenderMeshInstanced(rp, m, 0, one); } foreach (var m in land.grass) { rp.worldBounds = m.bounds; Graphics.RenderMeshInstanced(rp, m, 0, one); }
        Graphics.RenderMesh(new RenderParams(seaM) { worldBounds = land.sea.bounds, receiveShadows = true }, land.sea, 0, Matrix4x4.identity); Model.Flush();
    }
}
