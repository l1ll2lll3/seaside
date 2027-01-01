using UnityEngine;
using UnityEngine.InputSystem;

// 수업 35 — 마을 살림: 통나무를 세고, 글씨로 보여 주고, B를 누르면 집을 지어요
public class Town : MonoBehaviour
{
    public static int logs = 0;        // static: 마을에 하나뿐이라 어디서든 Town.logs로 불러요
    public Material paint;             // 수업 30의 재질 Paint
    public Font font;                  // 한글이 나오는 글꼴
    public int hutCost = 6;
    int huts = 0;

    void Start()
    {
        logs = 0;
    }

    void Update()
    {
        if (Keyboard.current != null && Keyboard.current.bKey.wasPressedThisFrame && logs >= hutCost)
        {
            logs -= hutCost;
            BuildHut(new Vector3(4 + huts * 2, 0, -4));
            huts++;
        }
    }

    void BuildHut(Vector3 at)
    {
        GameObject hut = new GameObject("Hut");
        hut.transform.position = at;
        Part(hut, PrimitiveType.Cube, new Vector3(0, .4f, 0), new Vector3(1.2f, .8f, 1.2f), Quaternion.identity, new Color(.63f, .42f, .24f));
        Part(hut, PrimitiveType.Cube, new Vector3(0, .85f, 0), new Vector3(1.05f, 1.05f, 1.35f), Quaternion.Euler(0, 0, 45), new Color(.91f, .76f, .36f));
        Part(hut, PrimitiveType.Cube, new Vector3(.25f, .25f, -.61f), new Vector3(.3f, .5f, .05f), Quaternion.identity, new Color(.33f, .2f, .13f));
    }

    void Part(GameObject parent, PrimitiveType shape, Vector3 at, Vector3 size, Quaternion turn, Color color)
    {
        GameObject part = GameObject.CreatePrimitive(shape);
        part.transform.parent = parent.transform;
        part.transform.localPosition = at;
        part.transform.localRotation = turn;
        part.transform.localScale = size;
        Renderer r = part.GetComponent<Renderer>();
        if (paint != null) r.material = paint;
        r.material.color = color;
    }

    void OnGUI()
    {
        GUIStyle style = new GUIStyle(GUI.skin.label);
        style.fontSize = 28;
        if (font != null) style.font = font;
        GUI.Label(new Rect(20, 16, 700, 50), "통나무 " + logs + "개 · B를 누르면 집 짓기 (" + hutCost + "개)", style);
    }
}
