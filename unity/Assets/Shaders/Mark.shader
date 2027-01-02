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
                if (P.x > 3.5)        // 화면 앞을 지나는 빗줄기 세 겹. y 화면의 가로세로, z 세기
                {
                    float2 s = float2((i.uv.x * .5 + .5) * P.y, i.uv.y * .5 + .5); float t = _Now.x, sum = 0;
                    for (int k = 0; k < 3; k++)
                    {
                        float cols = k == 0 ? 24 : k == 1 ? 44 : 78, rows = k == 0 ? 1.7 : k == 1 ? 2.6 : 4.2, x = (s.x + s.y * (.13 + .55 * P.w)) * cols, c = floor(x); float r1 = frac(sin(c * 12.9898 + k * 7.7) * 43758.5453); float y = s.y * rows + t * (k == 0 ? 3.9 : k == 1 ? 4.6 : 5.6) * (.85 + r1 * .3) * (P.z < .3 ? .5 : P.z < .6 ? .8 : 1) + r1 * 17, row = fmod(floor(y), 251.); float r2 = frac(sin(c * 78.233 + row * 37.719 + k * 3.1) * 23421.631), len = (.22 + r2 * .22) * lerp(.32, 1, saturate(P.z * 1.25 - .05)), fy = frac(y);
                        float w = (k == 0 ? .042 : k == 1 ? .055 : .075), line_ = smoothstep(w, w * .35, abs(frac(x) - .5 - (r1 - .5) * .7)), tail = smoothstep(0, .02, fy) * (1 - smoothstep(len * .25, len, fy)); sum = max(sum, line_ * tail * step(lerp(.72, .36, P.z), r2) * (k == 0 ? .62 * smoothstep(.55, .9, P.z) : k == 1 ? .50 * smoothstep(.22, .62, P.z) : .36 * smoothstep(0, .2, P.z)));
                    }
                    float2 dr = (float2(s.x, s.y) - float2(_Dry.x * P.y, _Dry.y)) * float2(1, 1.25); sum *= lerp(1, smoothstep(_Dry.z * .55, _Dry.z, length(dr)), _Dry.w); return half4(T.rgb, sum);        // 지붕 밑에는 비가 안 들어요
                }
                if (P.x > 2.5) { float r = length(float2(i.uv.x, i.uv.y)), u = (r - .78) / .17; a = smoothstep(0, .12, u) * (1 - smoothstep(.88, 1, u)) * smoothstep(.06, .55, i.uv.y); float3 c = saturate(abs(frac((1 - u) * .78 + float3(0, .667, .333)) * 6 - 3) - 1); return half4(lerp(float3(1, 1, 1), c, .72), a * T.a); }        // 무지개
                if (P.x > .5) { float r = length(i.uv); a = smoothstep(.70, .76, r) * (1 - smoothstep(.90, .96, r)); if (P.x > 1.5) a = (1 - smoothstep(.2, 1, r)); }        // 고리, 또는 부드러운 그림자
                else { float half_ = P.y * .5 - .05, rad = .14; float2 q = abs(i.uv) * P.y * .5 - (half_ - rad); float sd = length(max(q, 0)) + min(max(q.x, q.y), 0) - rad; a = (1 - smoothstep(-.012, .012, sd)) * lerp(P.z, 1, smoothstep(-.085, -.055, sd)); }
                return half4(T.rgb, a * T.a);
            }
            ENDHLSL
        }
    }
}
