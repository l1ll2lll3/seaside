// 바닷가 섬 — 바다: 물가까지의 거리(_Shore)로 깊이와 물거품을 정하고, 물결과 햇살, 달빛을 얹어요
Shader "Seaside/Sea"
{
    SubShader
    {
        Tags { "RenderPipeline" = "UniversalPipeline" "RenderType" = "Transparent" "Queue" = "Transparent-100" }
        Pass
        {
            Tags { "LightMode" = "UniversalForward" }
            Blend SrcAlpha OneMinusSrcAlpha ZWrite Off
            HLSLPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS
            #pragma multi_compile_fragment _ _SHADOWS_SOFT
            #include "Seaside.hlsl"
            TEXTURE2D(_Shore); SAMPLER(sampler_Shore);
            float4 _Raft;       // xz 자리, z 떠서 가는 중, w 빠르기
            float4 _Raft2; float4 _Trail2[14];      // 나룻배나 요트
            float4 _Trail[14];  // 물살이 지나온 자리: xz, z 남은 세기, w 배에서 잰 거리
            struct V2F { float4 pos : SV_POSITION; float3 w : TEXCOORD0; float3 lamp : TEXCOORD1; };
            float wave(float2 p) { float t = _Now.x; return sin(p.x * .7 + t * 1.1) * .5 + sin(p.y * .9 - t * .8 + p.x * .3) * .35 + sin((p.x + p.y) * 1.9 + t * 1.9) * .15; }
            V2F vert(float3 v : POSITION) { V2F o; o.w = TransformObjectToWorld(v); o.w.y += wave(o.w.xz) * .045; o.pos = TransformWorldToHClip(o.w); o.lamp = lampLight(o.w, float3(0, 1, 0)); return o; }
            half4 frag(V2F i) : SV_Target
            {
                float2 p = i.w.xz; float brook = 0; float2 uv = float2(p.x + .5, -p.y + .5) / 100.; float t = _Now.x; float d = 8; if (all(uv > 0) && all(uv < 1)) { float4 s = SAMPLE_TEXTURE2D(_Shore, sampler_Shore, uv); d = s.r * 8; brook = s.g; }
                float edge = min(min(uv.x, 1 - uv.x), min(uv.y, 1 - uv.y)) * 100; d = lerp(8, d, saturate(edge * .5));
                float n1 = noiseAt(p * .055 + float2(t * .010, -t * .006)), n2 = noiseAt(p * .17 + float2(-t * .017, t * .013)), n3 = noiseAt(p * .43 + float2(t * .03, t * .021));
                float q = d + (n2 - .5) * 1.1;
                float3 shoal = float3(.36, .82, .76), mid = float3(.075, .50, .62), deep = float3(.030, .235, .43);
                float3 c = lerp(shoal, mid, smoothstep(.2, 2.6, q)); c = lerp(c, deep, smoothstep(2.4, 7.4, q)); c *= .86 + n1 * .3; float pond = brook * smoothstep(.45, 1.3, d); c = lerp(c, float3(.13, .44, .40) * (.9 + n2 * .25), pond * .75);      // 갈대섬 웅덩이는 풀빛이 도는 잔잔한 물
               
                c = lerp(c, c * float3(.86, .95, 1.06) + .03, _Year.w);
                // 물 밑에 어른거리는 빛
                float ca = 1 - abs(n2 + n3 - 1); ca = pow(saturate(ca), 14); c += ca * .16 * smoothstep(4.5, .5, d) * (1 - _Now.y);
                // 기울기 → 햇살과 하늘빛
                float e = .35; float2 g = float2(noiseAt((p + float2(e, 0)) * .17 + float2(-t * .017, t * .013)) - n2, noiseAt((p + float2(0, e)) * .17 + float2(-t * .017, t * .013)) - n2) * 2.4 + float2(noiseAt((p + float2(e, 0)) * .43 + float2(t * .03, t * .021)) - n3, noiseAt((p + float2(0, e)) * .43 + float2(t * .03, t * .021)) - n3) * 1.2;
                float3 n = normalize(float3(-g.x, 1, -g.y)), eye = normalize(_WorldSpaceCameraPos - i.w); Light L = GetMainLight(TransformWorldToShadowCoord(i.w)); float shade = L.shadowAttenuation * lerp(1, cloudShade(p), .8);
                float fres = pow(1 - saturate(dot(n, eye)), 4); float3 h = normalize(L.direction + eye); float spec = pow(saturate(dot(n, h)), 220);
                float3 o = c * (_AmbTop.rgb * 1.05 + _SunCol.rgb * .55 * (.45 + .55 * shade) + i.lamp * .8); o = lerp(o, _AmbTop.rgb * float3(.75, .95, 1.1), fres * .3); o += _SunCol.rgb * spec * shade * .8;
                float glint = smoothstep(.79, .84, n3) * smoothstep(.55, .66, n1); o += glint * (_SunCol.rgb * shade * .22 + _AmbTop.rgb * .18);
                // 물거품: 밀려왔다 밀려가는 세 겹
                float foam = 0; float beat = t * .42; for (int k = 0; k < 3; k++) { float ph = frac(beat * .5 + k / 3.), at = lerp(2.5, .12, ph); float w = lerp(.10, .26, ph); float band = 1 - smoothstep(0, w, abs(q * .92 + (n3 - .5) * .5 - at)); foam = max(foam, band * smoothstep(0, .35, ph) * smoothstep(1, .82, ph) * smoothstep(.30, .52, n3 + ph * .22)); }
                foam *= 1 - brook; foam = max(foam, (1 - smoothstep(.0, lerp(.22, .06, brook), d + (n3 - .5) * lerp(.22, .10, brook))) * lerp(.85, .22, brook));
                { float run = noiseAt(float2((p.x + p.y) * .035 - t * .03, (p.x - p.y) * .33)); foam = max(foam, brook * (1 - pond) * smoothstep(.66, .74, run) * .4); }
                // 뗏목이 지나간 자리
                { float2 r = p - _Raft.xy; if (dot(r, r) < 130) { float near = 1e5, along = 0, live = 0; for (int w = 0; w < 13; w++) { float2 a = _Trail[w].xy, e = _Trail[w + 1].xy - a; float h = saturate(dot(p - a, e) / max(1e-5, dot(e, e))); float2 g = p - a - e * h; float q = dot(g, g); if (q < near) { near = q; along = lerp(_Trail[w].w, _Trail[w + 1].w, h); live = lerp(_Trail[w].z, _Trail[w + 1].z, h); } } float side = sqrt(near), v = smoothstep(.16, 0, abs(side - .45 - along * .2)) * smoothstep(5.5, .3, along) + smoothstep(.55, 0, side) * smoothstep(4.5, 0, along) * .5; foam = max(foam, saturate(v * smoothstep(.3, .62, n3) * 1.1) * saturate(live * 1.4)); } float ring = length(r); foam = max(foam, (1 - _Raft.z) * _Raft.w * smoothstep(.12, 0, abs(ring - .85 - sin(t * 1.3) * .05)) * .35); }
                { float2 r = p - _Raft2.xy; if (dot(r, r) < 130) { float near = 1e5, along = 0, live = 0; for (int w = 0; w < 13; w++) { float2 a = _Trail2[w].xy, e = _Trail2[w + 1].xy - a; float h = saturate(dot(p - a, e) / max(1e-5, dot(e, e))); float2 g = p - a - e * h; float q = dot(g, g); if (q < near) { near = q; along = lerp(_Trail2[w].w, _Trail2[w + 1].w, h); live = lerp(_Trail2[w].z, _Trail2[w + 1].z, h); } } float side = sqrt(near), v = smoothstep(.16, 0, abs(side - (.38) - along * .2)) * smoothstep(5.5, .3, along) + smoothstep(.55, 0, side) * smoothstep(4.5, 0, along) * .5; foam = max(foam, saturate(v * smoothstep(.3, .62, n3) * 1.1) * saturate(live * 1.4)); } float ring = length(r); foam = max(foam, (1 - _Raft2.z) * _Raft2.w * smoothstep(.12, 0, abs(ring - 1.2 - sin(t * 1.3) * .05)) * .35); }
                o = lerp(o, (_AmbTop.rgb + _SunCol.rgb * .75 * shade + i.lamp * .7) * float3(.92, .98, 1), saturate(foam) * .9);
                float alpha = saturate(max(smoothstep(-.05, lerp(1.7, .5, brook), d) * .72 + .26, foam));
                return half4(calm(o), alpha);
            }
            ENDHLSL
        }
    }
}
