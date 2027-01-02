// 바닷가 섬 — 땅 위의 표시: 맡긴 일, 지을 자리, 고른 사람의 고리
Shader "Seaside/Mark"
{
    SubShader
    {
        Tags { "RenderPipeline" = "UniversalPipeline" "Queue" = "Transparent-50" }
        Pass
        {
            Tags { "LightMode" = "UniversalForward" }
            Blend SrcAlpha OneMinusSrcAlpha ZWrite Off Cull Off Offset -2, -2
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #include "Seaside.hlsl"
            UNITY_INSTANCING_BUFFER_START(Props)
                UNITY_DEFINE_INSTANCED_PROP(float4, _P)
                UNITY_DEFINE_INSTANCED_PROP(float4, _Tint)
            UNITY_INSTANCING_BUFFER_END(Props)
            struct A { float3 pos : POSITION; float2 uv : TEXCOORD0; UNITY_VERTEX_INPUT_INSTANCE_ID };
            struct V { float4 pos : SV_POSITION; float2 uv : TEXCOORD0; UNITY_VERTEX_INPUT_INSTANCE_ID };
            V vert(A v) { V o; UNITY_SETUP_INSTANCE_ID(v); UNITY_TRANSFER_INSTANCE_ID(v, o); o.pos = TransformObjectToHClip(v.pos); o.uv = v.uv * 2 - 1; return o; }
            half4 frag(V i) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(i); float4 P = UNITY_ACCESS_INSTANCED_PROP(Props, _P), T = UNITY_ACCESS_INSTANCED_PROP(Props, _Tint); float a;
                if (P.x > 2.5) { float r = length(float2(i.uv.x, i.uv.y)), u = (r - .78) / .17; a = smoothstep(0, .12, u) * (1 - smoothstep(.88, 1, u)) * smoothstep(.06, .55, i.uv.y); float3 c = saturate(abs(frac((1 - u) * .78 + float3(0, .667, .333)) * 6 - 3) - 1); return half4(lerp(float3(1, 1, 1), c, .72), a * T.a); }        // 무지개
                if (P.x > .5) { float r = length(i.uv); a = smoothstep(.70, .76, r) * (1 - smoothstep(.90, .96, r)); if (P.x > 1.5) a = (1 - smoothstep(.2, 1, r)); }        // 고리, 또는 부드러운 그림자
                else { float half_ = P.y * .5 - .05, rad = .14; float2 q = abs(i.uv) * P.y * .5 - (half_ - rad); float sd = length(max(q, 0)) + min(max(q.x, q.y), 0) - rad; a = (1 - smoothstep(-.012, .012, sd)) * lerp(P.z, 1, smoothstep(-.085, -.055, sd)); }
                return half4(T.rgb, a * T.a);
            }
            ENDHLSL
        }
    }
}
