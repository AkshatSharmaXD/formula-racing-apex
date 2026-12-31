import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mesh } from "./render";

// Batch the fixed body parts while leaving the animated axles alone.
export function batchBody(body: T.Group, helmet: T.Object3D) {
  const groups = new Map<T.Material, T.Mesh[]>();
  for (const o of body.children) {
    if (!(o instanceof T.Mesh) || o === helmet || o.material.map) continue;
    if (!groups.has(o.material)) groups.set(o.material, []);
    groups.get(o.material)!.push(o);
  }
  for (const [m, parts] of groups) {
    if (parts.length < 2) continue;
    const data = parts.map((o) => {
      o.updateMatrix();
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
      g.deleteAttribute("uv");
      return g.applyMatrix4(o.matrix);
    });
    const combined = mergeGeometries(data);
    if (combined) {
      mesh(body, combined, m);
      for (const o of parts) {
        o.removeFromParent();
        o.geometry.dispose();
      }
    }
  }
}
export function contact(root: T.Group) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#000e");
  g.addColorStop(0.62, "#0009");
  g.addColorStop(1, "#0000");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const m = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
  });
  const shadow = mesh(root, new T.PlaneGeometry(3.5, 7), m, 0, 0.048, 0);
  shadow.castShadow = false;
  shadow.rotation.x = -Math.PI / 2;
}
export function skyDome(s: T.Scene, sky: number) {
  const m = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { tint: { value: new T.Color(sky) } },
    vertexShader: `
 varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,
    fragmentShader: `
 varying vec3 ray;
 uniform vec3 tint;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise2(vec2 p){
 vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
 return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1)),b.x),b.y);
 }
 void main(){
 vec3 d=normalize(ray);
 float sun=pow(max(0.,dot(d,normalize(vec3(.38,.24,-1.)))),35.);
 vec3 col=tint*(1.2-.88*smoothstep(.0,.55,d.y))+tint*sun*.65;
 vec2 q=d.xz/(.14+max(0.,d.y))*2.9;
 float cloud=noise2(q)*.55+noise2(q*2.15)*.26+noise2(q*4.56)*.13+noise2(q*9.9)*.06;
 col=mix(col,vec3(.96,.97,1.)*min(1.,tint.b*1.4),smoothstep(.46,.73,cloud)*smoothstep(.01,.24,d.y));
 col+=pow(max(0.,dot(d,normalize(vec3(.38,.24,-1.)))),2400.)*tint.b*2.;
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  });
  const skyMesh = mesh(s, new T.SphereGeometry(980, 32, 18), m);
  skyMesh.castShadow = false;
  return skyMesh as T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
}
