using System;
using System.Collections.Concurrent;
using System.Globalization;
using System.Runtime.InteropServices;
using UnityEngine;

// 바닷가 섬 — 규칙(new/src/sim.js)과 잇는 줄. 웹에서는 같은 페이지의 자바스크립트를 바로 부르고,
// 편집기에서는 node로 같은 규칙을 돌려서 플레이 단추만 눌러도 마을이 저절로 살아 움직여요
public static class Link
{
    public const int LEN = 1360, REST = 1340; public static readonly float[] F = new float[LEN];
#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] static extern void SeasideTick(float[] f, int n, float ms);
    [DllImport("__Internal")] static extern string SeasideTake();
    [DllImport("__Internal")] static extern void SeasideReady();
    public static void Open() => SeasideReady();
    public static string Tick(float ms) { SeasideTick(F, LEN, ms); return SeasideTake(); }
    public static void Close() { }
#else
    static System.Diagnostics.Process node; static readonly ConcurrentQueue<string> got = new(); static bool asked; public static Vector4 cam = new(30, 30, 34, 38); public static bool free;
    public static void Open()
    {
        Close(); string root = System.IO.Path.GetFullPath(Application.dataPath + "/../tools/editor_feed.cjs"), exe = "node"; foreach (var p in new[] { "/opt/homebrew/bin/node", "/usr/local/bin/node" }) if (System.IO.File.Exists(p)) { exe = p; break; }
        string save = PlayerPrefs.GetString("seaside.editor.save", ""); node = new System.Diagnostics.Process { StartInfo = new(exe, $"\"{root}\" \"{save}\"") { RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false, CreateNoWindow = true, StandardOutputEncoding = System.Text.Encoding.UTF8 } };
        node.OutputDataReceived += (_, e) => { if (e.Data != null) got.Enqueue(e.Data); }; node.ErrorDataReceived += (_, e) => { if (!string.IsNullOrEmpty(e.Data)) Debug.LogWarning("규칙: " + e.Data); }; node.Start(); node.BeginOutputReadLine(); node.BeginErrorReadLine(); asked = false; while (got.TryDequeue(out string _)) { }
    }
    static float owed; static readonly System.Text.StringBuilder B = new();
    public static string Tick(float ms)
    {
        if (node == null || node.HasExited) return ""; owed += ms; B.Clear(); while (got.TryDequeue(out var s)) { if (s.StartsWith("F|")) { var a = s.Split('|')[1].Split(','); for (int k = 0; k < a.Length && k < LEN; k++) F[k] = float.Parse(a[k], CultureInfo.InvariantCulture); asked = false; } else if (s.Length > 0) B.Append(s).Append('\n'); }
        if (!asked) { node.StandardInput.WriteLine(owed.ToString(CultureInfo.InvariantCulture)); node.StandardInput.Flush(); owed = 0; asked = true; }
        Look(); return B.ToString();
    }
    static Vector3 was;
    static void Look() { float w = Input.mouseScrollDelta.y; if (w != 0) cam.z = Mathf.Clamp(cam.z * Mathf.Exp(-w * .06f), 9, 90); if (Input.GetMouseButtonDown(0)) was = Input.mousePosition; if (Input.GetMouseButton(0)) { var d = (Input.mousePosition - was) * cam.z * .0009f; was = Input.mousePosition; if (d.sqrMagnitude > 0) free = true; cam.x += (-d.x + d.y * 1.6f) * .707f; cam.y += (d.x + d.y * 1.6f) * .707f; } if (!free && F[0] > 0) { cam.x = F[1]; cam.y = F[2]; } F[1] = cam.x; F[2] = cam.y; F[3] = cam.z; F[4] = Mathf.Lerp(29, 47, Mathf.InverseLerp(12, 80, cam.z)); F[5] = 26; }
    public static void Close() { try { if (node != null && !node.HasExited) node.Kill(); } catch (Exception) { } node = null; }
#endif
}
