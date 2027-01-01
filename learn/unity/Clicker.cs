using UnityEngine;
using UnityEngine.InputSystem;

// 수업 33 — 마우스로 누른 나무를 찾아요. Main Camera에 붙여요
public class Clicker : MonoBehaviour
{
    void Update()
    {
        if (Mouse.current == null || !Mouse.current.leftButton.wasPressedThisFrame) return;

        Vector2 mouse = Mouse.current.position.ReadValue();
        Ray ray = GetComponent<Camera>().ScreenPointToRay(mouse);   // 카메라에서 누른 곳으로 쏘는 보이지 않는 광선

        if (Physics.Raycast(ray, out RaycastHit hit))
        {
            ChopTree tree = hit.collider.GetComponentInParent<ChopTree>();
            if (tree != null) tree.Toggle();
        }
    }
}
