using UnityEngine;

// 수업 36 — 해를 돌려서 낮과 밤을 만들어요. Directional Light에 붙여요
public class DayNight : MonoBehaviour
{
    public float daySeconds = 60f;     // 하루가 몇 초인가
    public float hour = 8f;            // 지금 몇 시인가

    Light sun;

    void Start()
    {
        sun = GetComponent<Light>();
        RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Flat;   // 그늘의 밝기를 한 가지 색으로
    }

    void Update()
    {
        hour += 24f / daySeconds * Time.deltaTime;
        if (hour >= 24f) hour -= 24f;

        float angle = (hour - 6f) * 15f;                       // 6시에 뜨고, 12시에 머리 위, 18시에 져요
        transform.rotation = Quaternion.Euler(angle, -100f, 0);

        float height = Mathf.Sin(angle * Mathf.Deg2Rad);       // 해의 높이: 낮에는 0~1, 밤에는 0보다 작아요
        sun.intensity = Mathf.Clamp01(height * 2f) * 1.2f;
        sun.color = Color.Lerp(new Color(1f, .6f, .35f), Color.white, Mathf.Clamp01(height * 2f));
        RenderSettings.ambientLight = Color.Lerp(new Color(.12f, .15f, .3f), new Color(.6f, .65f, .7f), Mathf.Clamp01(height * 2f + .2f));
    }
}
