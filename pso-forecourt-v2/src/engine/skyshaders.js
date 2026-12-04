// GLSL for the sky: atmosphere LUT, sky pass (stars, Milky Way, moon, sun,
// volumetric or 2D clouds, cirrus, rainbow, lightning glow) and cloud shadows.

export const COMMON = /* glsl */`
#define PI 3.14159265
float hash13(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vnoise3(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  float a = hash13(i), b = hash13(i+vec3(1,0,0)), c = hash13(i+vec3(0,1,0)), d = hash13(i+vec3(1,1,0));
  float e = hash13(i+vec3(0,0,1)), g = hash13(i+vec3(1,0,1)), h = hash13(i+vec3(0,1,1)), k = hash13(i+vec3(1,1,1));
  return mix(mix(mix(a,b,f.x), mix(c,d,f.x), f.y), mix(mix(e,g,f.x), mix(h,k,f.x), f.y), f.z);
}
float vnoise2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x), f.y); }
float fbm2(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=a*vnoise2(p); p=p*2.03+17.1; a*=0.5; } return s; }
// Worley-ish cellular noise (inverted) for billowy cloud detail
float worley3(vec3 p){
  vec3 i = floor(p), f = fract(p); float d = 1.0;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){
    vec3 o = vec3(x,y,z); vec3 r = o + vec3(hash13(i+o), hash13(i+o+7.1), hash13(i+o+13.7)) - f; d = min(d, dot(r,r)); }
  return 1.0 - sqrt(d);
}
`;

// ---- Atmosphere LUT: Rayleigh + Mie single scattering, ozone, approximate multiple scattering
export const ATMOS_LUT_FRAG = /* glsl */`
precision highp float;
#define PI 3.14159265
varying vec2 vUv;
uniform vec3 uSunDir; uniform vec3 uMoonDir; uniform float uMoonI; uniform float uHaze; uniform float uDust;
const float Rp = 6371e3, Ra = 6471e3;
const vec3 bR = vec3(5.802e-6, 13.558e-6, 33.1e-6);
const vec3 bOz = vec3(0.650e-6, 1.881e-6, 0.085e-6);
const float Hr = 8000.0, Hm = 1200.0;
vec2 rsi(vec3 r0, vec3 rd, float sr){ float a=dot(rd,rd), b=2.0*dot(rd,r0), c=dot(r0,r0)-sr*sr; float d=b*b-4.0*a*c; if(d<0.0) return vec2(1e5,-1e5); return vec2((-b-sqrt(d))/(2.0*a),(-b+sqrt(d))/(2.0*a)); }
vec3 atmo(vec3 rd, vec3 ls, float I){
  vec3 r0 = vec3(0.0, Rp + 120.0, 0.0);
  vec3 bM = vec3(3.996e-6) * uHaze * mix(vec3(1.0), vec3(0.75, 1.0, 1.45), uDust);
  vec2 p = rsi(r0, rd, Ra); if(p.x>p.y) return vec3(0); p.y = min(p.y, rsi(r0, rd, Rp).x > 0.0 ? rsi(r0, rd, Rp).x : p.y);
  const int N = 20; const int M = 8;
  float ds = (p.y - max(p.x,0.0)) / float(N); float t = max(p.x,0.0);
  vec3 tR = vec3(0), tM = vec3(0); float odR = 0.0, odM = 0.0;
  float mu = dot(rd, ls), mumu = mu*mu, g = 0.76, gg = g*g;
  float pR = 3.0/(16.0*PI)*(1.0+mumu);
  float pM = 3.0/(8.0*PI)*((1.0-gg)*(mumu+1.0))/(pow(1.0+gg-2.0*mu*g,1.5)*(2.0+gg));
  for(int i=0;i<N;i++){
    vec3 x = r0 + rd*(t + ds*0.5); float h = length(x) - Rp;
    float dR = exp(-h/Hr)*ds, dM = exp(-h/Hm)*ds; odR += dR; odM += dM;
    float dsl = rsi(x, ls, Ra).y / float(M); float tl = 0.0, oR = 0.0, oM = 0.0; bool shade = false;
    for(int j=0;j<M;j++){ vec3 y = x + ls*(tl+dsl*0.5); float hl = length(y)-Rp; if(hl<0.0){ shade=true; break;} oR += exp(-hl/Hr)*dsl; oM += exp(-hl/Hm)*dsl; tl += dsl; }
    vec3 att = exp(-(bR*(odR+oR) + bM*1.11*(odM+oM) + bOz*(odR+oR)*2.5));
    if(!shade){ tR += dR*att; tM += dM*att; }
    else { tR += dR*att*0.02; }
    t += ds;
  }
  vec3 single = I*(pR*bR*tR + pM*bM*tM);
  // approximate multiple scattering: an isotropic fraction of the in-scattered light
  vec3 multi = I*(bR*tR + bM*tM) * 0.065 * smoothstep(-0.25, 0.1, ls.y);
  return single + multi;
}
void main(){
  float az = vUv.x * 2.0 * PI; float tv = vUv.y*2.0-1.0; float el = sign(tv)*tv*tv*(PI*0.5);
  vec3 rd = vec3(cos(el)*sin(az), sin(el), -cos(el)*cos(az));
  vec3 c = atmo(rd, uSunDir, 22.0);
  if (uMoonI > 0.0) c += atmo(rd, uMoonDir, uMoonI);
  gl_FragColor = vec4(c, 1.0);
}
`;

export const SKY_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D uLUT;
uniform mat4 uInvProj; uniform mat4 uCamWorld; uniform vec3 uCamPos;
uniform vec3 uSunDir, uMoonDir, uSunCol, uSkyZenith, uSkyHorizon, uAmbient;
uniform float uTime, uSunVis, uMoonFrac, uMoonWaxing, uMoonVis, uNightK, uStarRot, uLat;
uniform float uCover, uCloudType, uCloudDensity, uCirrus, uRain, uFlash, uHaze, uDust, uMist, uSteps, uVolumetric;
uniform vec2 uWindOff; uniform vec3 uFlashPos; uniform float uRainbow, uExposureHint;
${COMMON}
vec3 lut(vec3 d){ float az = atan(d.x, -d.z); if(az<0.0) az += 2.0*PI; float el = asin(clamp(d.y,-1.0,1.0)); float t = sqrt(abs(el)/(PI*0.5))*sign(el);
  return texture2D(uLUT, vec2(az/(2.0*PI), t*0.5+0.5)).rgb; }
// rotate a direction from horizon frame into the celestial frame (pole at altitude = latitude, due north)
vec3 toCelestial(vec3 d){
  float la = uLat; // radians
  // horizon frame: x east, y up, -z north. Celestial: z' = pole
  vec3 n = vec3(0.0, sin(la), -cos(la)); // north celestial pole
  vec3 e = vec3(1.0, 0.0, 0.0); vec3 m = normalize(cross(n, e));
  vec3 c = vec3(dot(d, e), dot(d, m), dot(d, n));
  float s = sin(uStarRot), co = cos(uStarRot);
  return vec3(c.x*co - c.y*s, c.x*s + c.y*co, c.z);
}
vec3 stars(vec3 d){
  vec3 c = toCelestial(d);
  vec3 col = vec3(0.0);
  for (int layer=0; layer<2; layer++){
    float sc = layer==0 ? 140.0 : 330.0;
    vec3 p = c*sc; vec3 i = floor(p); vec3 f = fract(p)-0.5;
    float h = hash13(i + float(layer)*17.0);
    if (h > (layer==0 ? 0.985 : 0.992)) {
      vec3 off = vec3(hash13(i+1.3), hash13(i+2.7), hash13(i+5.1)) - 0.5;
      float r = length(f - off*0.7);
      float mag = pow(hash13(i+9.9), 6.0);
      float tw = 0.75 + 0.25*sin(uTime*(3.0+h*7.0) + h*100.0) * (1.0 + 2.0*(1.0-clamp(d.y*3.0,0.0,1.0)));
      float temp = hash13(i+3.3);
      vec3 tint = mix(vec3(1.0,0.72,0.5), vec3(0.72,0.82,1.0), temp);
      col += tint * (0.6 + 14.0*mag) * smoothstep(0.09, 0.0, r) * tw;
    }
  }
  // Milky Way: galactic plane with dust lanes
  vec3 gp = normalize(vec3(-0.867, -0.198, 0.456));
  float b = dot(c, gp);
  float band = exp(-b*b*28.0);
  float along = atan(c.y, c.x);
  float dust = fbm2(vec2(along*3.0, b*18.0)) ;
  float glow = band * (0.55 + 0.6*fbm2(vec2(along*6.0, b*30.0)+3.0)) * smoothstep(0.35, 0.75, 1.0 - abs(b - 0.02 + (dust-0.5)*0.12)*6.0);
  col += vec3(0.62,0.66,0.8) * glow * 0.45;
  // a few steady planets
  return col;
}
vec4 moon(vec3 d){
  float R = 0.0105; // radians (~0.6 deg, enlarged for legibility)
  vec3 md = normalize(uMoonDir);
  float cd = dot(d, md); if (cd < cos(R*1.6)) return vec4(0);
  vec3 up = abs(md.y) < 0.99 ? vec3(0,1,0) : vec3(1,0,0);
  vec3 tx = normalize(cross(up, md)), ty = cross(md, tx);
  vec2 q = vec2(dot(d,tx), dot(d,ty)) / R;
  float rr = dot(q,q); if (rr > 1.0) { float halo = smoothstep(2.6, 1.0, sqrt(rr)); return vec4(vec3(0.6,0.65,0.75)*halo*0.05*uMoonFrac, 0.0); }
  vec3 n = vec3(q, sqrt(1.0-rr));
  // sun direction relative to the moon disc from phase angle
  float ph = uMoonWaxing > 0.5 ? acos(1.0-2.0*uMoonFrac) : -acos(1.0-2.0*uMoonFrac);
  vec3 L = normalize(vec3(sin(ph), 0.12, -cos(ph)));
  float lit = clamp(dot(n, L)*1.4, 0.0, 1.0);
  float maria = fbm2(q*2.3+4.0); float crat = 1.0 - smoothstep(0.55, 0.6, vnoise2(q*9.0))*0.25;
  vec3 alb = mix(vec3(0.42,0.41,0.4), vec3(0.78,0.77,0.74), smoothstep(0.42,0.62,maria)) * crat;
  vec3 earthshine = alb * 0.02;
  return vec4(alb*lit*2.2 + earthshine, 1.0);
}
// ---- clouds
float cloudBase(){ return mix(900.0, 1400.0, step(0.5, uCloudType)); }
float cloudTop(){ return cloudBase() + mix(600.0, mix(1500.0, 7000.0, clamp(uCloudType-1.0,0.0,1.0)), clamp(uCloudType,0.0,1.0)); }
float heightGrad(float h){ // h 0..1 within slab
  float strat = smoothstep(0.0,0.1,h)*smoothstep(1.0,0.4,h);
  float cum = smoothstep(0.0,0.12,h)*smoothstep(1.0,0.55,h);
  float cb = smoothstep(0.0,0.08,h)*(1.0 - smoothstep(0.85,1.0,h)*0.5);
  return uCloudType < 1.0 ? mix(strat, cum, uCloudType) : mix(cum, cb, uCloudType-1.0);
}
float cloudDensityAt(vec3 p, bool detail){
  float B = cloudBase(), T = cloudTop(); float h = (p.y - B)/(T - B); if (h<0.0||h>1.0) return 0.0;
  vec3 q = p*0.00042 + vec3(uWindOff.x, 0.0, uWindOff.y)*0.00042;
  float base = vnoise3(q)*0.55 + vnoise3(q*2.1+3.7)*0.3 + vnoise3(q*4.3+8.1)*0.15;
  base = base*0.8 + worley3(q*1.4)*0.35;
  float cov = clamp(uCover*1.05, 0.0, 1.0);
  float d = clamp((base - (1.0 - cov)) / max(cov, 0.05), 0.0, 1.0) * heightGrad(h);
  if (detail && d > 0.0) { float e = worley3(q*7.0 + vec3(uTime*0.004)); d = clamp(d - (1.0-e)*0.28*(1.0-d), 0.0, 1.0); }
  return d * uCloudDensity;
}
float hg(float c, float g){ float gg=g*g; return (1.0-gg)/(4.0*PI*pow(1.0+gg-2.0*g*c,1.5)); }
vec4 volumetricClouds(vec3 ro, vec3 rd, vec3 L, vec3 Lcol, vec3 amb){
  if (rd.y < 0.01 || uCover < 0.01) return vec4(0,0,0,1);
  float B = cloudBase(), T = cloudTop();
  float t0 = (B - ro.y)/rd.y, t1 = (T - ro.y)/rd.y; t1 = min(t1, t0 + 9000.0); if (t0 > 45000.0) return vec4(0,0,0,1);
  float n = uSteps; float dt = (t1 - t0)/n;
  float jit = hash12(gl_FragCoord.xy + fract(uTime*7.13)*100.0);
  float t = t0 + dt*jit; vec3 S = vec3(0); float Tr = 1.0;
  float c = dot(rd, L); float ph = mix(hg(c, 0.6), hg(c, -0.3), 0.3);
  for (int i=0;i<64;i++){
    if (float(i) >= n || Tr < 0.03) break;
    vec3 p = ro + rd*t; float d = cloudDensityAt(p, true);
    if (d > 0.002) {
      float sl = 0.0; float ls = 120.0;
      for (int j=0;j<4;j++){ sl += cloudDensityAt(p + L*ls*(float(j)+0.5), false); }
      float od = sl*ls*0.012;
      float beer = exp(-od) ; float powder = 1.0 - exp(-od*2.0 - d*2.0);
      float h = (p.y - B)/(T-B);
      vec3 lum = Lcol * beer * mix(1.0, powder, 0.6) * ph * 14.0 + amb * mix(0.35, 1.0, h);
      float sig = d * 0.025; float a = exp(-sig*dt);
      S += Tr * (1.0 - a) * lum; Tr *= a;
    }
    t += dt;
  }
  float fade = smoothstep(0.01, 0.12, rd.y);
  return vec4(S*fade, mix(1.0, Tr, fade));
}
vec4 flatClouds(vec3 rd, vec3 L, vec3 Lcol, vec3 amb){
  if (rd.y < 0.005) return vec4(0,0,0,1);
  vec2 uv = rd.xz / (rd.y + 0.08) * 0.9 + uWindOff*0.00035;
  float base = fbm2(uv*1.2);
  float cov = clamp(uCover,0.0,1.0);
  float d = smoothstep(1.0-cov, 1.0-cov+0.28, base) * clamp(uCloudDensity,0.0,1.4);
  float lightS = fbm2(uv*1.2 + L.xz*0.06);
  float shade = clamp(1.0 - (lightS - base)*3.0, 0.3, 1.2);
  vec3 col = Lcol*shade*1.4 + amb*0.9;
  col = mix(col, amb*0.55, clamp(uCloudDensity-0.6,0.0,1.0)*0.7);
  float fade = smoothstep(0.005, 0.1, rd.y);
  float a = d*fade;
  return vec4(col*a, 1.0 - a);
}
vec3 cirrus(vec3 rd, vec3 L, vec3 Lcol){
  if (rd.y < 0.02 || uCirrus < 0.01) return vec3(0);
  vec2 uv = rd.xz/(rd.y)*0.25 + uWindOff*0.00012;
  float s = fbm2(vec2(uv.x*3.0, uv.y*0.7)) ; float m = smoothstep(0.55, 0.85, s) * uCirrus;
  return Lcol * m * 0.5 * smoothstep(0.02, 0.2, rd.y);
}
void main(){
  vec4 cp = uInvProj * vec4(vUv*2.0-1.0, 1.0, 1.0); cp /= cp.w;
  vec3 rd = normalize((uCamWorld * vec4(cp.xyz, 0.0)).xyz);
  vec3 col = lut(vec3(rd.x, max(rd.y, -0.02), rd.z));
  // below-horizon ground haze so the far edge never shows a void
  if (rd.y < 0.0) col = mix(col, uSkyHorizon*0.6, clamp(-rd.y*8.0,0.0,1.0));
  // overcast: flatten toward grey, darken
  float oc = clamp((uCover - 0.55)/0.45, 0.0, 1.0) * clamp(uCloudDensity, 0.0, 1.3);
  vec3 grey = vec3(dot(uSkyZenith, vec3(0.3,0.5,0.2))) * mix(1.3, 0.55, uRain);
  col = mix(col, grey * (0.8 + 0.4*rd.y), oc*0.92);
  // night sky
  vec3 night = vec3(0.0012, 0.0018, 0.0035) * (1.0 + (1.0 - abs(rd.y))*0.5);
  col += night * uNightK;
  vec3 st = stars(rd) * uNightK * (1.0 - oc) * smoothstep(-0.02, 0.15, rd.y) * (1.0 - uHaze*0.08) * (1.0 - uMist*0.7);
  col += st * 0.03;
  vec4 mo = moon(rd);
  float mB = mix(0.35, 1.6, uNightK) * (1.0 - oc*0.95) * (1.0 - uMist*0.6);
  col = mix(col, col*0.25 + mo.rgb*mB, mo.a*uMoonVis);
  col += mo.rgb*(1.0-mo.a)*uMoonVis*uNightK;
  // sun disc with limb darkening
  float sd = dot(rd, uSunDir); float sr = 0.00468*1.4;
  float disc = smoothstep(cos(sr), cos(sr*0.92), sd);
  col += uSunCol * disc * 30.0 * uSunVis * (1.0 - oc);
  // rainbow 42 deg from antisolar point
  if (uRainbow > 0.0) {
    float ang = acos(clamp(dot(rd, -uSunDir), -1.0, 1.0));
    float k = (ang - 0.7155)/0.03; // ~1.7 deg band
    if (abs(k) < 1.0) { vec3 spec = clamp(vec3(1.5 - abs(k-0.65)*3.0, 1.5 - abs(k)*3.0, 1.5 - abs(k+0.65)*3.0), 0.0, 1.0); col += spec * uRainbow * 0.08 * uSunCol * smoothstep(0.0,0.05,rd.y); }
  }
  // clouds
  vec3 L = uSunVis > 0.0 ? uSunDir : uMoonDir;
  vec3 Lc = uSunCol;
  vec4 cl = uVolumetric > 0.5 ? volumetricClouds(uCamPos + vec3(0.0, 0.0, 0.0), rd, L, Lc, uAmbient) : flatClouds(rd, L, Lc, uAmbient);
  col = col*cl.a + cl.rgb + cirrus(rd, L, Lc)*cl.a;
  // lightning glow inside cloud
  if (uFlash > 0.0) { float f = pow(max(dot(rd, normalize(uFlashPos)), 0.0), 12.0); col += vec3(0.8,0.85,1.0) * uFlash * (f*6.0 + 0.6) * smoothstep(-0.05, 0.2, rd.y); }
  // dust / mist veil near horizon
  float veil = (uDust*0.5 + uMist*0.6) * exp(-max(rd.y,0.0)*6.0);
  col = mix(col, uSkyHorizon * mix(vec3(1.0), vec3(1.25,1.02,0.75), uDust), clamp(veil,0.0,0.9));
  // dither against banding
  col += (hash12(gl_FragCoord.xy + uTime) - 0.5) / 255.0 * max(col, vec3(0.02));
  gl_FragColor = vec4(col, 1.0);
}
`;

export const SHADOW_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform vec2 uWindOff; uniform float uCover, uCloudDensity, uCloudType, uTime; uniform vec3 uSunDir; uniform float uExtent;
${COMMON}
float cloudBase(){ return mix(900.0, 1400.0, step(0.5, uCloudType)); }
void main(){
  // world xz of this texel (centred on origin), project up along the sun to the cloud base
  vec2 xz = (vUv - 0.5) * uExtent;
  float B = cloudBase() + 300.0;
  vec2 p = xz + uSunDir.xz / max(uSunDir.y, 0.15) * B;
  vec3 q = vec3(p.x, B, p.y)*0.00042 + vec3(uWindOff.x,0.0,uWindOff.y)*0.00042;
  float base = vnoise3(q)*0.55 + vnoise3(q*2.1+3.7)*0.3 + vnoise3(q*4.3+8.1)*0.15;
  base = base*0.8 + worley3(q*1.4)*0.35;
  float cov = clamp(uCover*1.05, 0.0, 1.0);
  float d = clamp((base - (1.0 - cov)) / max(cov, 0.05), 0.0, 1.0) * uCloudDensity;
  float sh = 1.0 - clamp(d*1.6, 0.0, 0.78);
  gl_FragColor = vec4(sh, sh, sh, 1.0);
}
`;

export const QUAD_VERT = /* glsl */`
varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
