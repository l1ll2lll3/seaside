using UnityEngine;

// 수업 34 — 마을 사람. 정해 둔 나무 가운데 가장 가까운 것을 찾아가서 베어요
public class Villager : MonoBehaviour
{
    enum State { Idle, Walk, Work }

    public float speed = 2.5f;         // 1초에 걷는 칸
    public float beat = .5f;           // 몇 초마다 한 번 찍나

    State state = State.Idle;
    ChopTree target;
    float wait;

    void Update()
    {
        switch (state)
        {
            case State.Idle: LookForWork(); break;
            case State.Walk: WalkToTree(); break;
            case State.Work: Chop(); break;
        }
    }

    void LookForWork()
    {
        target = null;
        float best = 9999;
        foreach (ChopTree tree in ChopTree.all)
        {
            if (!tree.marked) continue;
            float far = Vector3.Distance(transform.position, tree.transform.position);
            if (far < best) { best = far; target = tree; }
        }
        if (target != null) state = State.Walk;
    }

    void WalkToTree()
    {
        if (target == null || !target.marked) { state = State.Idle; return; }      // 그사이 취소됐어요

        Vector3 to = target.transform.position - transform.position;
        to.y = 0;
        if (to.magnitude < .8f) { state = State.Work; wait = beat; return; }

        transform.position += to.normalized * speed * Time.deltaTime;
        transform.rotation = Quaternion.LookRotation(to);
    }

    void Chop()
    {
        if (target == null || !target.marked) { state = State.Idle; return; }

        wait -= Time.deltaTime;
        if (wait > 0) return;
        wait = beat;
        if (target.Hit())
        {
            Town.logs += 2;
            state = State.Idle;
        }
    }
}
