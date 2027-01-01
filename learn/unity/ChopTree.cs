using System.Collections.Generic;
using UnityEngine;

// 수업 33 — 나무 한 그루. 나무 프리팹에 붙여요
public class ChopTree : MonoBehaviour
{
    public static List<ChopTree> all = new List<ChopTree>();   // 섬에 서 있는 모든 나무의 명단

    public int hits = 5;               // 몇 번 찍으면 쓰러지나
    public bool marked = false;        // 베기로 정한 나무인가

    void OnEnable() { all.Add(this); }         // 생기면 명단에 올리고
    void OnDisable() { all.Remove(this); }     // 사라지면 빼요

    public void Toggle()
    {
        marked = !marked;
        transform.localScale = Vector3.one * (marked ? 1.15f : 1f);   // 정한 나무는 조금 커져요
    }

    // 한 번 찍기. 쓰러졌으면 true를 돌려줘요
    public bool Hit()
    {
        hits--;
        transform.Rotate(0, 0, 4);
        if (hits > 0) return false;
        Destroy(gameObject);
        return true;
    }
}
