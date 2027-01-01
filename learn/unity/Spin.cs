using UnityEngine;

// 수업 28 — 첫 스크립트: 붙은 물건을 빙글빙글 돌려요
public class Spin : MonoBehaviour
{
    public float speed = 90f;          // 1초에 몇 도 도나. public이라 인스펙터에서 바꿀 수 있어요

    void Start()
    {
        Debug.Log("안녕, 바닷가 섬!");
    }

    void Update()
    {
        transform.Rotate(0, speed * Time.deltaTime, 0);
    }
}
