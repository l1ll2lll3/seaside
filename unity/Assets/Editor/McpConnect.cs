using UnityEditor;
using MCPForUnity.Editor.Services;

// 이 프로젝트를 열면 켜져 있는 MCP 서버에 붙어요. 컴퓨터 전체 설정은 건드리지 않아요
[InitializeOnLoad]
static class McpConnect
{
    static double next; static int tries; static bool busy;
    static McpConnect()
    {
        if (UnityEngine.Application.isBatchMode) return;
        next = EditorApplication.timeSinceStartup + 3; EditorApplication.update += Tick;
    }
    static void Tick()
    {
        if (busy || EditorApplication.timeSinceStartup < next || EditorApplication.isCompiling || EditorApplication.isUpdating) return;
        if (MCPServiceLocator.Bridge.IsRunning || tries >= 5) { EditorApplication.update -= Tick; return; }
        Go();
    }
    [MenuItem("바닷가 섬/MCP 연결")]
    static async void Go()
    {
        busy = true; tries++;
        bool ok = await MCPServiceLocator.Bridge.StartAsync();
        UnityEngine.Debug.Log("[바닷가 섬] MCP 연결 " + (ok ? "됨" : "안 됨"));
        busy = false; next = EditorApplication.timeSinceStartup + 5;
    }
}
