// 바닷가 섬 — 연기, 불똥, 눈송이, 나뭇잎 같은 작은 알갱이. 그림 없이 동그랗게 그려요
Shader "Seaside/Puff"
{
    Properties { _Soft ("Soft", Float) = .5 _Glow ("Glow", Float) = 0 _Square ("Square", Float) = 0 }
    SubShader
    {
        Tags { "RenderPipeline" = "UniversalPipeline" "Queue" = "Transparent" }
        Pass
        {
            Tags { "LightMode" = "UniversalForward" }
            Blend SrcAlpha OneMinusSrcAlpha ZWrite Off Cull Off
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Seaside.hlsl"
            float _Soft, _Glow, _Square;
            struct A { float3 pos : POSITION; float4 col : COLOR; float2 uv : TEXCOORD0; };
            struct V { float4 pos : SV_POSITION; float4 col : COLOR; float2 uv : TEXCOORD0; float3 lamp : TEXCOORD1; };
            V vert(A v) { V o; float3 w = TransformObjectToWorld(v.pos); o.pos = TransformWorldToHClip(w); o.col = v.col; o.uv = v.uv * 2 - 1; o.lamp = lampLight(w, float3(0, 1, 0)); return o; }
            half4 frag(V i) : SV_Target
            {
                float r = _Square > .5 ? max(abs(i.uv.x), abs(i.uv.y)) : length(i.uv); float a = i.col.a * (1 - smoothstep(1 - _Soft, 1, r)); clip(a - .004);
                float3 lit = i.col.rgb * (_AmbTop.rgb + _SunCol.rgb * .6 + i.lamp); return half4(calm(lerp(lit, i.col.rgb * (1 + _Glow), saturate(_Glow))), a);
            }
            ENDHLSL
        }
    }
}
