import * as T from 'three';

// Ton eşlenmiş kareyi bir kez kopyala. Komşu örnekler kendi görünümünün
// tam piksel sınırlarında kalır. HTML göstergeler bu geçişe girmez.
export function edgeFilter(renderer) {
  const camera = new T.Camera();
  const color = { value: null }, limits = { value: new T.Vector4() }, strength = { value: 0 };
  const material = new T.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { color, limits, strength },
    vertexShader: 'void main() { gl_Position = vec4(position.xy,0.,1.); }',
    fragmentShader: `
      uniform sampler2D color;
      uniform vec4 limits;
      uniform float strength;
      vec3 readColor(ivec2 p) {
        return texelFetch(color,clamp(p,ivec2(limits.xy),ivec2(limits.zw)),0).rgb;
      }
      float luma(vec3 c) { return dot(c,vec3(.299,.587,.114)); }
      void main() {
        ivec2 p = ivec2(gl_FragCoord.xy);
        vec3 c = readColor(p);
        vec3 a = readColor(p + ivec2(-1,0)), b = readColor(p + ivec2(1,0));
        vec3 d = readColor(p + ivec2(0,-1)), e = readColor(p + ivec2(0,1));
        vec2 slope = abs(vec2(luma(a-b), luma(d-e)));
        float edge = smoothstep(.045,.23,max(slope.x,slope.y));
        // Çapraz basamaklarda kenar boyunca süz. İnce ve düz çizgileri koru.
        float diagonal = min(slope.x,slope.y) / (.001 + max(slope.x,slope.y));
        vec3 along = mix(a+b,d+e,smoothstep(-.12,.12,slope.x-slope.y))*.5;
        gl_FragColor = vec4(mix(c,along,strength*edge*(.26+.26*diagonal)),1.);
      }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const stage = new T.Scene();
  stage.add(quad);

  function draw(views, amount) {
    const { width, height } = renderer.domElement;
    if (color.value?.image.width !== width || color.value.image.height !== height) {
      color.value?.dispose();
      color.value = new T.FramebufferTexture(width, height);
    }
    strength.value = amount;
    renderer.copyFramebufferToTexture(color.value);
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    try {
      for (const { pixels } of views) {
        const { x, y, z: w, w: h } = pixels;
        limits.value.set(x, y, x+w-1, y+h-1);
        renderer.setViewport(pixels);
        renderer.setScissor(pixels);
        renderer.render(stage, camera);
      }
    } finally {
      renderer.autoClear = auto;
    }
  }
  function dispose() {
    color.value?.dispose();
    material.dispose();
    quad.geometry.dispose();
  }
  return { draw, dispose };
}
