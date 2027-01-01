using UnityEngine;
using UnityEngine.InputSystem;

// 수업 31 — 섬을 비스듬히 내려다보는 카메라. WASD로 움직이고, 바퀴로 키워요
public class IslandCamera : MonoBehaviour
{
    public Vector3 look = new Vector3(4.5f, 0, -4.5f);   // 바라보는 곳
    public float distance = 14f;                          // 얼마나 떨어져서 보나
    public float pitch = 40f;                             // 고개를 숙인 각도
    public float speed = 8f;

    void LateUpdate()
    {
        Quaternion turn = Quaternion.Euler(0, -45, 0);    // 섬이 마름모로 보이게 45도 돌려요
        Vector3 move = Vector3.zero;

        Keyboard keys = Keyboard.current;
        if (keys != null)
        {
            if (keys.wKey.isPressed) move.z += 1;
            if (keys.sKey.isPressed) move.z -= 1;
            if (keys.dKey.isPressed) move.x += 1;
            if (keys.aKey.isPressed) move.x -= 1;
        }
        look += turn * move * speed * Time.deltaTime;

        if (Mouse.current != null)
        {
            float wheel = Mouse.current.scroll.ReadValue().y;
            if (wheel > 0) distance *= .9f;
            if (wheel < 0) distance *= 1.1f;
            distance = Mathf.Clamp(distance, 5, 30);
        }

        transform.rotation = Quaternion.Euler(pitch, -45, 0);
        transform.position = look - transform.forward * distance;
    }
}
