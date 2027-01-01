using UnityEngine;

// 수업 30 — 글자로 적은 지도를 읽어서 섬을 만들어요
public class IslandMap : MonoBehaviour
{
    public Material paint;             // 수업 30에서 만든 재질 Paint를 여기에 끌어다 놓아요
    public GameObject treePrefab;      // 수업 32에서 만든 나무를 여기에 끌어다 놓아요

    // ~ 바다, s 모래, g 풀, t 나무
    string[] map =
    {
        "~~~~~~~~~~",
        "~~ssssss~~",
        "~ssggggss~",
        "~sgtggtgs~",
        "~sggggggs~",
        "~sgtggggs~",
        "~sggggtgs~",
        "~ssgtggss~",
        "~~ssssss~~",
        "~~~~~~~~~~",
    };

    void Start()
    {
        for (int j = 0; j < map.Length; j++)
        {
            for (int i = 0; i < map[j].Length; i++)
            {
                char c = map[j][i];
                if (c == '~') continue;                       // 바다는 비워 둬요

                Color color = c == 's' ? new Color(.93f, .84f, .62f) : new Color(.48f, .72f, .36f);
                MakeTile(i, j, color);

                if (c == 't' && treePrefab != null)
                {
                    Instantiate(treePrefab, new Vector3(i, 0, -j), Quaternion.identity, transform);
                }
            }
        }
        MakeSea();
    }

    void MakeTile(int i, int j, Color color)
    {
        GameObject tile = GameObject.CreatePrimitive(PrimitiveType.Cube);
        tile.name = "Tile " + i + "," + j;
        tile.transform.parent = transform;
        tile.transform.position = new Vector3(i, -.25f, -j);  // 윗면이 높이 0에 오도록 반 내려요
        tile.transform.localScale = new Vector3(1, .5f, 1);
        Paint(tile, color);
    }

    void MakeSea()
    {
        GameObject sea = GameObject.CreatePrimitive(PrimitiveType.Cube);    // 아주 넓고 얇은 상자
        sea.name = "Sea";
        sea.transform.parent = transform;
        sea.transform.position = new Vector3(4.5f, -.35f, -4.5f);
        sea.transform.localScale = new Vector3(400, .1f, 400);
        Paint(sea, new Color(.2f, .55f, .75f));
    }

    void Paint(GameObject thing, Color color)
    {
        Renderer r = thing.GetComponent<Renderer>();
        if (paint != null) r.material = paint;                // 재질을 정해 줘야 웹에서도 색이 나와요
        r.material.color = color;
    }
}
