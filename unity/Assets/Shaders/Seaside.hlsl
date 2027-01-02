// 바닷가 섬 — 셰이더가 함께 쓰는 것: 시간, 계절, 바람, 불빛. 값은 Sky.cs가 장면마다 넣어요
#ifndef SEASIDE_INCLUDED
#define SEASIDE_INCLUDED
#include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
#include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

#define LIGHTS 16
float4 _Now;        // x 시간, y 어둠, z 바람, w 구름 그림자의 세기
float4 _Year;       // x 눈, y 단풍, z 봄, w 겨울
float4 _SunCol, _AmbTop, _AmbLow;
float4 _LampPos[LIGHTS], _LampCol[LIGHTS];
float4 _Feet[8];    // 사람 발밑: xz, 세기
TEXTURE2D(_Noise); SAMPLER(sampler_Noise);
TEXTURE2D(_Worn); SAMPLER(sampler_Worn);     // r 물건이 차지한 칸, g 사람이 다녀서 닳은 길

// 계산이 깨진 점(NaN)이나 지나치게 밝은 점은 번짐 효과가 하얀 섬광으로 키워요. 그 전에 걸러요
float4 _Dry;        // 원두막 지붕: 화면의 자리 xy, 크기 z, 앉아 있나 w
float4 _Wet;        // x 비의 세기: 빛깔이 가라앉고 푸르스름한 물안개가 껴요
float3 calm(float3 o) { o = o.r + o.g + o.b > -1000. ? clamp(o, 0, 5) : float3(.16, .18, .12); float m = dot(o, float3(.3, .55, .15)); return lerp(o, lerp(o, m * float3(.86, 1, 1.14), .42) * .86 + float3(.018, .026, .034) * _Wet.y, _Wet.x); }
float3 dirOf(float3 n) { float q = dot(n, n); return q > 1e-12 ? n * rsqrt(q) : float3(0, 1, 0); }
float noiseAt(float2 p) { return SAMPLE_TEXTURE2D(_Noise, sampler_Noise, p).r; }
float4 wornAt(float2 xz) { return SAMPLE_TEXTURE2D_LOD(_Worn, sampler_Worn, float2(xz.x + .5, -xz.y + .5) / 100., 0); }
float cloudShade(float2 xz)
{
    float2 p = xz * .016 + float2(_Now.x * .006, _Now.x * .0024);
    float n = noiseAt(p) * .65 + noiseAt(p * 2.3 + .37) * .35;
    return 1 - _Now.w * smoothstep(.52, .68, n);
}
float3 lampLight(float3 w, float3 n)
{
    float3 sum = 0;
    for (int k = 0; k < LIGHTS; k++)
    {
        float3 d = _LampPos[k].xyz - w; float r = _LampPos[k].w; if (r <= 0) continue;
        float q = saturate(1 - dot(d, d) / (r * r)); float3 dir = normalize(d + float3(0, .001, 0));
        sum = max(sum, sum * .55 + _LampCol[k].rgb * q * q * (dot(n, dir) * .45 + .55));
    }
    return sum;
}
float3 windPush(float3 w, float sway, float seed)
{
    float t = _Now.x, a = sin(t * 1.25 + w.x * .38 + w.z * .31 + seed * 6.3) * .6 + sin(t * 2.9 + w.x * 1.1 - w.z * .8 + seed * 11) * .28;
    float gust = .6 + .9 * smoothstep(.4, .7, SAMPLE_TEXTURE2D_LOD(_Noise, sampler_Noise, w.xz * .02 + float2(-t * .045, t * .012), 0).r);
    return float3(1, -.12, .35) * a * gust * sway * (.35 + _Now.z * .055);
}
#endif
