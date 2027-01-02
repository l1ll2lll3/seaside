// 바닷가 섬 — 물 말고 모든 것. 색은 꼭짓점에 칠해져 있고, uv.x가 무엇인지 알려 줘요 (Kit.cs의 Skin과 같은 차례)
Shader "Seaside/Lit"
{
    SubShader
    {
        Tags { "RenderPipeline" = "UniversalPipeline" "RenderType" = "Opaque" "Queue" = "Geometry" }
        HLSLINCLUDE
        #include "Seaside.hlsl"
        #define PLAIN 0
        #define LEAF 1
        #define NEEDLE 2
        #define WINDOW 3
        #define CLOTH 4
        #define FLAME 5
        #define BODY 6
        #define GROUND 7
        #define GRASS 8
        #define LANTERN 9

        UNITY_INSTANCING_BUFFER_START(Props)
            UNITY_DEFINE_INSTANCED_PROP(float4, _P)      // x 저마다의 씨앗, y 나무의 단풍 색, z 다 드러난 높이, w 비침
            UNITY_DEFINE_INSTANCED_PROP(float4, _Tint)
        UNITY_INSTANCING_BUFFER_END(Props)

        struct App { float3 pos : POSITION; float3 nrm : NORMAL; float4 col : COLOR; float2 uv : TEXCOORD0; float2 root : TEXCOORD1; UNITY_VERTEX_INPUT_INSTANCE_ID };

        float3 place(App v, out float code)
        {
            code = floor(v.uv.x + .5); float4 P = UNITY_ACCESS_INSTANCED_PROP(Props, _P); float3 p = v.pos;
            if (code == GRASS)
            {
                float4 worn = wornAt(v.root); float keep = saturate(1 - worn.r * 1.6 - worn.g * 1.4) * (1 - .82 * smoothstep(.15, .7, _Year.x));
                p.xz = lerp(v.root, p.xz, .35 + .65 * keep); p.y = lerp(-.05, p.y, keep);
                float3 w = p; w += windPush(float3(v.root.x, 0, v.root.y), v.uv.y * 1.5, 0);
                for (int k = 0; k < 8; k++) { float2 d = v.root - _Feet[k].xy; float q = saturate(1 - dot(d, d) * 2.6) * _Feet[k].z; w.xz += normalize(d + .001) * q * v.uv.y * 2.2; w.y -= q * v.uv.y * 1.4; }
                return w;
            }
            float3 w = TransformObjectToWorld(p);
            if (v.uv.y > 0) w += windPush(TransformObjectToWorld(float3(0, 0, 0)) + float3(p.x, 0, p.z) * .4, v.uv.y, P.x);
            return w;
        }
        void cutaway(float y, float4 screen, float4 P)
        {
            clip(P.z - y);
            if (P.w < .99) { float2 q = floor(fmod(screen.xy, 4)); float4x4 B = float4x4(1, 9, 3, 11, 13, 5, 15, 7, 4, 12, 2, 10, 16, 8, 14, 6); clip(P.w - B[(int)q.x][(int)q.y] / 17.); }
        }
        ENDHLSL

        Pass
        {
            Name "Forward" Tags { "LightMode" = "UniversalForward" }
            Cull Off
            HLSLPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS
            #pragma multi_compile_fragment _ _SHADOWS_SOFT

            struct V2F { float4 pos : SV_POSITION; float3 w : TEXCOORD0; float3 n : TEXCOORD1; float4 col : TEXCOORD2; float4 k : TEXCOORD3; float3 lamp : TEXCOORD4; UNITY_VERTEX_INPUT_INSTANCE_ID };

            V2F vert(App v)
            {
                V2F o; UNITY_SETUP_INSTANCE_ID(v); UNITY_TRANSFER_INSTANCE_ID(v, o); float code; o.w = place(v, code);
                o.pos = TransformWorldToHClip(o.w); o.n = code == GRASS ? float3(0, 1, 0) : dirOf(TransformObjectToWorldNormal(v.nrm, false)); o.col = v.col; o.k = float4(code, v.uv.y, v.pos.y, v.nrm.y);
                o.lamp = lampLight(o.w, o.n); return o;
            }

            half4 frag(V2F i, bool face : SV_IsFrontFace) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(i); float4 P = UNITY_ACCESS_INSTANCED_PROP(Props, _P), T = UNITY_ACCESS_INSTANCED_PROP(Props, _Tint); int code = (int)floor(i.k.x + .5);
                cutaway(i.k.z, i.pos, P);
                float3 n = dirOf(i.n) * (face || code == GRASS ? 1 : -1), c = i.col.rgb; float glow = 0, snowy = 1, rnd = P.x;
                float lum = dot(c, float3(.35, .5, .15));

                if (code == GROUND)
                {
                    float a = noiseAt(i.w.xz * .09), b = noiseAt(i.w.xz * .41 + .3), g = i.col.a; c *= .84 + .32 * (a * .6 + b * .4);
                    float4 worn = wornAt(i.w.xz); float path = smoothstep(.12, .55, worn.g + (b - .5) * .25) * g; c = lerp(c, float3(.42, .27, .13) * (.85 + b * .4), path * .8);
                    c = lerp(c, c * float3(1.22, .92, .55), _Year.y * g * .75); c = lerp(c, c * float3(.92, 1.12, .8), _Year.z * g * .5); snowy = 1 - path * .7;
                }
                else if (code == GRASS) { c = lerp(c, c * float3(1.5, .95, .45), _Year.y * .75); c = lerp(c, c * float3(.95, 1.12, .75), _Year.z * .6); c *= .9 + 2.2 * i.k.y; snowy = .75; }
                else if (code == LEAF)
                {
                    float turn = smoothstep(rnd * .7, rnd * .7 + .3, _Year.y); float3 dry = P.y < .5 ? float3(.80, .20, .05) : P.y < 1.5 ? float3(.88, .52, .06) : float3(.62, .26, .07); c = lerp(c, dry * (.45 + lum * 2.6), turn);
                    if (P.y > .5 && P.y < 1.5) c = lerp(c, float3(.93, .45, .56) * (.6 + lum * 1.7), smoothstep(rnd * .5, rnd * .5 + .4, _Year.z));
                }
                else if (code == NEEDLE && P.y > 8) { float dry = max(_Year.y, _Year.w) * saturate((c.g - c.r) * 14); c = lerp(c, float3(.66, .47, .20) * (.30 + lum * 2.3), dry); }      // 갈대는 가을부터 마른 금빛
                else if (code == WINDOW) { glow = _Now.y; c = lerp(c, float3(1, .62, .22), _Now.y); snowy = 0; }
                else if (code == LANTERN) { glow = _Now.y * 1.6; c = lerp(c, float3(1, .74, .36), _Now.y); snowy = 0; }
                else if (code == BODY || code == CLOTH) snowy = code == CLOTH ? .3 : 0;
                if (code == FLAME) return half4(c * T.rgb * 2.4, 1);

                // 눈: 위를 보는 쪽부터 덮여요
                float sn = noiseAt(i.w.xz * .23 + rnd) * .55 + noiseAt(i.w.xz * .9) * .2, up = code == GRASS ? .8 : n.y; float cover = smoothstep(.55, .95, _Year.x * 1.25 * snowy * smoothstep(.05, .75, up) + (sn - .35) * .8 * _Year.x);
                if (code == NEEDLE || code == LEAF) cover *= .85; c = lerp(c, float3(.70, .79, .92) * (.80 + sn * .42), cover * step(.001, snowy));

                Light L = GetMainLight(TransformWorldToShadowCoord(i.w)); float nl = dot(n, L.direction), soft = code == LEAF || code == NEEDLE || code == GRASS ? .5 : .28, lit = saturate((nl + soft) / (1 + soft));
                float shade = min(L.shadowAttenuation, 1) * cloudShade(i.w.xz); float3 amb = lerp(_AmbLow.rgb, _AmbTop.rgb, n.y * .5 + .5);
                if (code == LEAF || code == NEEDLE) amb *= .72 + .28 * saturate(i.k.z * .4);
                float3 eye = normalize(_WorldSpaceCameraPos - i.w); float rim = pow(1 - saturate(dot(n, eye)), 3) * .18 * (code == GROUND || code == GRASS ? 0 : 1);
                c *= T.rgb; float3 o = c * (amb + _SunCol.rgb * lit * shade + i.lamp) + rim * (_AmbTop.rgb + _SunCol.rgb * shade * .4) * .6;
                o += c * glow * 1.9 + T.a;
                return half4(calm(o), 1);
            }
            ENDHLSL
        }
        Pass
        {
            Name "Shadow" Tags { "LightMode" = "ShadowCaster" }
            Cull Off ZWrite On ZTest LEqual ColorMask 0
            HLSLPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Shadows.hlsl"
            float3 _LightDirection;
            struct V2F { float4 pos : SV_POSITION; float y : TEXCOORD0; UNITY_VERTEX_INPUT_INSTANCE_ID };
            V2F vert(App v) { V2F o; UNITY_SETUP_INSTANCE_ID(v); UNITY_TRANSFER_INSTANCE_ID(v, o); float code; float3 w = place(v, code), n = normalize(TransformObjectToWorldNormal(v.nrm)); o.pos = ApplyShadowClamping(TransformWorldToHClip(ApplyShadowBias(w, n, _LightDirection))); o.y = v.pos.y; if (code == FLAME) o.pos = float4(0, 0, -10, 1); return o; }
            half4 frag(V2F i) : SV_Target { UNITY_SETUP_INSTANCE_ID(i); float4 P = UNITY_ACCESS_INSTANCED_PROP(Props, _P); clip(P.z - i.y); return 0; }
            ENDHLSL
        }
    }
}
