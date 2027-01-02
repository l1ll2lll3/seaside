using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

// 바닷가 섬 — 메뉴에서 장면을 차리고, 웹 판을 만들어요
static class Setup
{
    const string SCENE = "Assets/Scenes/Island.unity";
    [MenuItem("바닷가 섬/1 장면 차리기")]
    public static void Scene()
    {
        Directory.CreateDirectory("Assets/Settings"); Directory.CreateDirectory("Assets/Scenes"); PlayerSettings.colorSpace = ColorSpace.Linear; PlayerSettings.companyName = "seaside"; PlayerSettings.productName = "바닷가 섬"; PlayerSettings.SplashScreen.show = false; PlayerSettings.runInBackground = false;
        var data = AssetDatabase.LoadAssetAtPath<UniversalRendererData>("Assets/Settings/Renderer.asset"); if (!data) { data = ScriptableObject.CreateInstance<UniversalRendererData>(); AssetDatabase.CreateAsset(data, "Assets/Settings/Renderer.asset"); ResourceReloader.TryReloadAllNullIn(data, UniversalRenderPipelineAsset.packagePath); if (!data.postProcessData) data.postProcessData = AssetDatabase.LoadAssetAtPath<PostProcessData>("Packages/com.unity.render-pipelines.universal/Runtime/Data/PostProcessData.asset"); }
        data.renderingMode = RenderingMode.Forward; EditorUtility.SetDirty(data);
        var urp = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>("Assets/Settings/URP.asset"); if (!urp) { urp = UniversalRenderPipelineAsset.Create(data); AssetDatabase.CreateAsset(urp, "Assets/Settings/URP.asset"); }
        var o = new SerializedObject(urp); void Set(string k, object v) { var p = o.FindProperty(k); if (p == null) { Debug.LogWarning("없는 설정 " + k); return; } if (v is int i) p.intValue = i; else if (v is float f) p.floatValue = f; else if (v is bool b) p.boolValue = b; }
        Set("m_MainLightShadowmapResolution", 2048); Set("m_ShadowDistance", 60f); Set("m_ShadowCascadeCount", 1); Set("m_SoftShadowsSupported", true); Set("m_SoftShadowQuality", 2); Set("m_ShadowDepthBias", .6f); Set("m_ShadowNormalBias", .4f); Set("m_MSAA", 4); Set("m_SupportsHDR", true); Set("m_AdditionalLightsRenderingMode", 0); Set("m_RequireDepthTexture", false); Set("m_RequireOpaqueTexture", false); Set("m_UseSRPBatcher", true); o.ApplyModifiedPropertiesWithoutUndo();
        GraphicsSettings.defaultRenderPipeline = urp; int was = QualitySettings.GetQualityLevel(); for (int k = 0; k < QualitySettings.names.Length; k++) { QualitySettings.SetQualityLevel(k, false); QualitySettings.renderPipeline = urp; QualitySettings.vSyncCount = 1; } QualitySettings.SetQualityLevel(was, false);
        var profile = AssetDatabase.LoadAssetAtPath<VolumeProfile>("Assets/Settings/Look.asset"); if (!profile) { profile = ScriptableObject.CreateInstance<VolumeProfile>(); AssetDatabase.CreateAsset(profile, "Assets/Settings/Look.asset"); }
        T Add<T>() where T : VolumeComponent { if (!profile.TryGet<T>(out var c)) { c = profile.Add<T>(true); c.name = typeof(T).Name; AssetDatabase.AddObjectToAsset(c, profile); } return c; }
        var bloom = Add<Bloom>(); bloom.threshold.Override(1.05f); bloom.intensity.Override(.55f); bloom.scatter.Override(.62f); bloom.maxIterations.Override(5); bloom.clamp.Override(5); var tone = Add<Tonemapping>(); tone.mode.Override(TonemappingMode.Neutral); var look = Add<ColorAdjustments>(); look.postExposure.Override(.12f); look.contrast.Override(9); look.saturation.Override(6); var vig = Add<Vignette>(); vig.intensity.Override(.2f); vig.smoothness.Override(.6f); vig.color.Override(new Color(.04f, .06f, .14f)); EditorUtility.SetDirty(profile);
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single); RenderSettings.ambientMode = AmbientMode.Flat; RenderSettings.ambientLight = Color.black; RenderSettings.skybox = null; RenderSettings.fog = false;
        var c = new GameObject("카메라") { tag = "MainCamera" }.AddComponent<Camera>(); c.clearFlags = CameraClearFlags.SolidColor; c.backgroundColor = new Color(.03f, .235f, .43f); c.fieldOfView = 26; c.allowHDR = true; c.transform.SetPositionAndRotation(new Vector3(48, 21, -48), Quaternion.Euler(38, -45, 0)); var cd = c.GetUniversalAdditionalCameraData(); cd.renderPostProcessing = true; cd.antialiasing = AntialiasingMode.None;
        var l = new GameObject("해와 달").AddComponent<Light>(); l.type = LightType.Directional; l.intensity = 1; l.shadows = LightShadows.Soft; l.shadowStrength = 1; l.transform.rotation = Quaternion.Euler(50, 20, 0);
        var v = new GameObject("색감").AddComponent<Volume>(); v.isGlobal = true; v.sharedProfile = profile; var g = new GameObject("섬").AddComponent<Island>(); g.cam = c; g.sun = l; Shader S(string n) => AssetDatabase.LoadAssetAtPath<Shader>($"Assets/Shaders/{n}.shader"); Material Mat(string n) { var m = AssetDatabase.LoadAssetAtPath<Material>($"Assets/Settings/{n}.mat"); if (!m) { m = new Material(S(n)); AssetDatabase.CreateAsset(m, $"Assets/Settings/{n}.mat"); } m.enableInstancing = n != "Sea"; EditorUtility.SetDirty(m); return m; } g.lit = Mat("Lit"); g.mark = Mat("Mark"); g.sea = Mat("Sea"); g.puff = S("Puff");
        EditorSceneManager.SaveScene(scene, SCENE); EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(SCENE, true) }; AssetDatabase.SaveAssets(); Debug.Log("[바닷가 섬] 장면을 차렸어요");
    }
    static bool Web(out string why)
    {
        PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Gzip; PlayerSettings.WebGL.decompressionFallback = true; PlayerSettings.WebGL.nameFilesAsHashes = false; PlayerSettings.WebGL.dataCaching = true; PlayerSettings.WebGL.exceptionSupport = WebGLExceptionSupport.None; PlayerSettings.WebGL.template = "APPLICATION:Minimal"; PlayerSettings.WebGL.initialMemorySize = 64; PlayerSettings.WebGL.powerPreference = WebGLPowerPreference.HighPerformance;
        PlayerSettings.SetManagedStrippingLevel(NamedBuildTarget.WebGL, ManagedStrippingLevel.High); PlayerSettings.SetIl2CppCodeGeneration(NamedBuildTarget.WebGL, Il2CppCodeGeneration.OptimizeSize); PlayerSettings.stripEngineCode = true; PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.WebGL, false); PlayerSettings.SetGraphicsAPIs(BuildTarget.WebGL, new[] { GraphicsDeviceType.OpenGLES3 });
        var r = BuildPipeline.BuildPlayer(new BuildPlayerOptions { scenes = new[] { SCENE }, locationPathName = "Builds/web", target = BuildTarget.WebGL, options = BuildOptions.None }); why = $"{r.summary.result} {r.summary.totalSize / 1048576f:0.0}MB {r.summary.totalTime.TotalSeconds:0}초 오류 {r.summary.totalErrors}"; return r.summary.result == UnityEditor.Build.Reporting.BuildResult.Succeeded;
    }
    // 만든 것을 3d/build/로 옮기고, 이름이 적힌 build.js를 써요. 이름이 내용에 따라 바뀌어서 새로 올리면 바로 새 판이 열려요
    [MenuItem("바닷가 섬/2 웹 판 만들기")]
    public static void Build()
    {
        if (!Web(out var why)) { Debug.LogError("[바닷가 섬] 웹 판 실패: " + why); return; } string to = "../3d/build"; if (Directory.Exists(to)) Directory.Delete(to, true); Directory.CreateDirectory(to); string loader = "", data = "", frame = "", code = ""; foreach (var f in Directory.GetFiles("Builds/web/Build")) { var n = Path.GetFileName(f); if (n.EndsWith(".DS_Store")) continue; using (var md = System.Security.Cryptography.MD5.Create()) n = System.BitConverter.ToString(md.ComputeHash(File.ReadAllBytes(f))).Replace("-", "").Substring(0, 10).ToLower() + n.Substring(n.IndexOf('.')); File.Copy(f, to + "/" + n, true); if (n.EndsWith(".loader.js")) loader = n; else if (n.Contains(".data")) data = n; else if (n.Contains(".framework")) frame = n; else if (n.Contains(".wasm")) code = n; }
        File.WriteAllText(to + "/build.js", $"// 유니티의 「바닷가 섬 → 2 웹 판 만들기」가 쓴 파일이에요\nwindow.UNITY = {{ loader: 'build/{loader}', dataUrl: 'build/{data}', frameworkUrl: 'build/{frame}', codeUrl: 'build/{code}' }};\n"); Debug.Log("[바닷가 섬] 웹 판을 만들었어요: " + why);
    }
}
