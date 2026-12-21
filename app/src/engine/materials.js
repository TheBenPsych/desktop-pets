// How things look: fur, eyes, wet noses, cloth.
import * as THREE from 'three';

const LIGHT = /* glsl */`
  const vec3 KEY = vec3(-0.38, 0.72, 0.58);
  vec3 skyLight(vec3 n){ return mix(vec3(.36,.31,.30), vec3(.80,.86,.98), n.y*.5+.5); }
`;

/** Layered fur: the skin is drawn many times, each layer a little further out. */
export function furMaterial({ layers, density, stripe }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLayers: { value: layers }, uDensity: { value: density }, uTime: { value: 0 },
      uStripe: { value: new THREE.Color(stripe || '#000') }, uMotion: { value: new THREE.Vector3() },
      uGloss: { value: 0.25 }, uFade: { value: 1 },
    },
    vertexShader: /* glsl */`
      #include <common>
      #include <skinning_pars_vertex>
      attribute vec3 comb, tint, coat; attribute float ao;
      uniform float uLayers, uTime; uniform vec3 uMotion;
      varying vec3 vBind, vTint, vN, vView, vComb; varying vec2 vStripe; varying float vH, vAo, vLen;
      void main(){
        float h = float(gl_InstanceID) / max(uLayers - 1., 1.);
        vH = h; vBind = position; vTint = tint; vStripe = coat.yz; vAo = ao; vLen = coat.x;
        #include <skinbase_vertex>
        mat4 sm = bindMatrixInverse * (skinWeight.x*boneMatX + skinWeight.y*boneMatY + skinWeight.z*boneMatZ + skinWeight.w*boneMatW) * bindMatrix;
        vec3 p = (sm * vec4(position, 1.)).xyz;
        vec3 n = normalize(mat3(sm) * normal);
        vec3 c = mat3(sm) * comb; c = c - n * dot(c, n);
        vec3 lean = c * 1.15 + vec3(0., -.22, 0.) + uMotion;
        p += (n * h + lean * h * h * .8) * coat.x;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vN = normalize(normalMatrix * n); vComb = normalize(normalMatrix * (c + n * .35) + 1e-5); vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      uniform float uDensity, uGloss, uLayers; uniform vec3 uStripe;
      varying vec3 vBind, vTint, vN, vView, vComb; varying vec2 vStripe; varying float vH, vAo, vLen;
      ${LIGHT}
      float h31(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x+p.y)*p.z); }
      float vnoise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        // one hair per little cell of skin
        vec3 q = vBind * uDensity, id = floor(q);
        float rnd = h31(id + 7.), hairLen = .45 + .55 * rnd;
        float clump = vnoise(vBind * uDensity * .22);
        hairLen *= .72 + .42 * clump;
        vec3 o = fract(q) - .5 - (vec3(h31(id), h31(id+19.), h31(id+41.)) - .5) * .45;
        float r = .74 * sqrt(max(0., 1. - vH / hairLen));
        if (gl_InstanceID_f() > .5 && (length(o) > r || vLen < .0015)) discard;
        // colour
        float n1 = vnoise(vBind * 26.), n2 = vnoise(vBind * 9. + 4.);
        float s = sin(vStripe.x + (n1 - .5) * 1.7 + (n2 - .5) * 1.6);
        float band = smoothstep(-.05, .55, s) * vStripe.y * (.72 + .4 * n1);
        vec3 col = mix(vTint, uStripe, clamp(band, 0., 1.));
        col *= mix(1., .84 + .3 * rnd, smoothstep(.004, .012, vLen)); col *= .93 + .16 * n2;
        float depth = mix(1., mix(.5, 1.12, pow(vH, .8)), smoothstep(.002, .009, vLen));
        // light
        vec3 N = normalize(vN), V = normalize(vView), L = normalize(KEY);
        float wrap = clamp((dot(N, L) + .35) / 1.35, 0., 1.);
        vec3 lit = skyLight(N) * .62 * vAo + vec3(1.06,.98,.88) * 1.25 * wrap * mix(.55, 1., vAo);
        vec3 c = col * lit * depth;
        // soft sheen that runs along the hair
        vec3 T = normalize(vComb), H = normalize(L + V);
        float th = dot(T, H), sp = pow(max(0., 1. - th * th), 28.) * smoothstep(-.1, .5, dot(N, L));
        c += (col * 1.6 + .07) * sp * uGloss * vH * vAo;
        float rim = pow(1. - max(dot(N, V), 0.), 3.2);
        c += (col * .9 + .035) * rim * (.45 + .55 * max(N.y, 0.)) * vAo * vec3(.85,.93,1.1);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`.replace('gl_InstanceID_f()', '(vH * uLayers)'),
  });
}

/** Glassy eyes whose pupils follow a gaze direction. slit = 1 for cats. */
export function eyeMaterial({ iris, iris2, slit, size }) {
  return new THREE.ShaderMaterial({
    uniforms: { uIris: { value: new THREE.Color(iris) }, uIris2: { value: new THREE.Color(iris2) }, uGaze: { value: new THREE.Vector3(0, 0, 1) },
      uSlit: { value: slit }, uSize: { value: size }, uPupil: { value: 0.5 } },
    vertexShader: `varying vec3 vO, vN, vV; void main(){ vO = normalize(position); vN = normalize(normalMatrix*normal); vec4 m = modelViewMatrix*vec4(position,1.); vV=-m.xyz; gl_Position = projectionMatrix*m; }`,
    fragmentShader: /* glsl */`
      #include <common>
      varying vec3 vO, vN, vV; uniform vec3 uIris, uIris2, uGaze; uniform float uSlit, uSize, uPupil;
      ${LIGHT}
      void main(){
        vec3 g = normalize(uGaze), x = normalize(cross(vec3(0,1,0), g)), y = cross(g, x);
        vec2 u = vec2(dot(vO, x), dot(vO, y)) / uSize; float r = length(u);
        float f = .5 + .5 * sin(atan(u.y, u.x) * 34.) * .35;
        vec3 c = mix(uIris2, uIris, smoothstep(.25, .95, r) * .8 + f * .2);
        c *= 1. - .75 * smoothstep(.8, 1., r);
        vec2 pu = mix(u, vec2(u.x / mix(.32, 1., uPupil), u.y * .92), uSlit);
        float pr = mix(.52, mix(.72, .74, uPupil), uSlit);
        c = mix(vec3(.004), c, smoothstep(pr - .06, pr + .05, length(pu)));
        c = mix(c, vec3(.10,.07,.06), smoothstep(.97, 1.08, r));
        c *= .55 + .75 * smoothstep(-.8, .7, -vO.y + .25);
        vec3 N = normalize(vN), V = normalize(vV);
        vec3 H = normalize(normalize(KEY) + V);
        c += vec3(1.) * smoothstep(.955, .975, dot(N, H)) * 1.1;
        c += vec3(.6,.75,.95) * smoothstep(.90, .99, dot(N, normalize(vec3(.45,-.35,.75)))) * .008;
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

/** Simple lit surface for noses, tongues, collars and toys. */
export function plainMaterial(color, { gloss = 0.3, sharp = 40, rough = 0, side = THREE.FrontSide } = {}) {
  return new THREE.ShaderMaterial({
    side,
    uniforms: { uCol: { value: new THREE.Color(color) }, uGloss: { value: gloss }, uSharp: { value: sharp }, uRough: { value: rough } },
    vertexShader: `varying vec3 vN, vV, vO; void main(){ vO = position; vN = normalize(normalMatrix*normal); vec4 m = modelViewMatrix*vec4(position,1.); vV=-m.xyz; gl_Position = projectionMatrix*m; }`,
    fragmentShader: /* glsl */`
      #include <common>
      varying vec3 vN, vV, vO; uniform vec3 uCol; uniform float uGloss, uSharp, uRough;
      ${LIGHT}
      float h(vec3 p){ p = fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main(){
        vec3 N = normalize(vN), V = normalize(vV), L = normalize(KEY); if (!gl_FrontFacing) N = -N;
        vec3 col = uCol * (1. - uRough * .35 * h(floor(vO * 260.)));
        vec3 c = col * (skyLight(N) * .6 + vec3(1.06,.98,.88) * 1.15 * clamp((dot(N,L)+.25)/1.25, 0., 1.));
        c += uGloss * pow(max(dot(N, normalize(L+V)), 0.), uSharp);
        c += (col * .5 + .02) * pow(1. - max(dot(N,V),0.), 3.) * .7;
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

/** Soft round shadow on the ground. */
export function shadowMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uA: { value: 0.4 } },
    vertexShader: `varying vec2 u; void main(){ u = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 u; uniform float uA; void main(){ float r = clamp(1.-length(u),0.,1.); gl_FragColor = vec4(.05,.03,.05, r*r*(3.-2.*r)*uA); }`,
  });
}
