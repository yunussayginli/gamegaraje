import * as T from 'three';
import { noiseData } from './terrain.mjs';

const { smoothstep, lerp } = T.MathUtils;
const width = 256, layers = 16, span = 10800, base = 3090, depth = 1024;
// Arazi gölgesi ve bitki temas dokusundaki güneş yönü.
export const sunlight = new T.Vector3(-1, .87, -.52).normalize();

// Periyodik değer gürültüsü. Katmanlar kayarken haritanın karşı kenarları birleşir.
function field(x, z, period) {
  const a = Math.floor(x), b = Math.floor(z);
  const u = smoothstep(x-a, 0, 1), v = smoothstep(z-b, 0, 1);
  const mask = period - 1;
  const i = a & mask, j = (a+1) & mask;
  const p = (b & mask) * 256, q = ((b+1) & mask) * 256;
  return lerp(lerp(noiseData[i+p], noiseData[j+p], u), lerp(noiseData[i+q], noiseData[j+q], u), v) / 255;
}

function weather() {
  const area = width * width;
  const data = new Uint8Array(area * layers * 2);
  const cover = new Float32Array(area), billows = new Float32Array(area);
  const shade = new Uint8Array(area);
  for (let i = 0; i < area; i++) {
    const x = (i % width) / width, z = Math.floor(i / width) / width;
    const u = x + .065 * field(x*8, z*8, 8);
    const v = z + .054 * field(z*8, x*8+3, 8);
    cover[i] = .54 * field(u*8, v*8, 8) + .31 * field(v*16, u*16, 16)
      + .15 * field(u*32, v*32, 32);
    billows[i] = .54 * field(v*32, u*32, 32) + .29 * field(u*64, v*64, 64)
      + .17 * field(u*128, v*128, 128);
  }
  // Yukarıdan aşağıya bir kez hesapla. R yoğunluk, G güneş yönünde kalan ışık.
  const dx = sunlight.x / sunlight.y * depth / layers * width / span;
  const dz = sunlight.z / sunlight.y * depth / layers * width / span;
  const prev = new Float32Array(area), next = new Float32Array(area);
  for (let k = layers - 1; k >= 0; k--) {
    const h = (k + .5) / layers;
    const threshold = .536 + .184*h*h + .13*(1 - smoothstep(h, 0, .19));
    const ax = Math.floor(dx), az = Math.floor(dz);
    for (let i = 0; i < area; i++) {
      const x = i % width, z = Math.floor(i / width);
      const j = (x + ax) & 255, n = (j+1) & 255;
      const m = ((z + az) & 255)*width, l = ((z + az+1) & 255)*width;
      const optical = lerp(lerp(prev[m+j], prev[m+n], dx-ax), lerp(prev[l+j], prev[l+n], dx-ax), dz-az);
      const puffs = billows[((z+k) & 255)*width + ((x-k) & 255)];
      const density = smoothstep(cover[i] + .32*(puffs-.5) + .17*(billows[i]-.5),
        threshold-.065, threshold+.105) * smoothstep(h, 0, .12) * (1-smoothstep(h, .81, 1));
      const offset = 2*(k*area+i);
      data[offset] = density * 255;
      data[offset+1] = 255 * Math.exp(-.39 * (optical + .5*density));
      next[i] = optical + density;
      if (k === 0) shade[i] = 255 * (1 - Math.exp(-.31*next[i]));
    }
    prev.set(next);
  }
  const volume = new T.Data3DTexture(data, width, width, layers);
  volume.format = T.RGFormat;
  const shadow = new T.DataTexture(shade, width, width, T.RedFormat);
  for (const map of [volume, shadow]) {
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.magFilter = map.minFilter = T.LinearFilter;
    map.needsUpdate = true;
  }
  shadow.generateMipmaps = true;
  shadow.minFilter = T.LinearMipmapLinearFilter;
  return { volume, shadow };
}

// Uzak nesneler ve gök kubbe aynı doğrusal ufuk rengine yaklaşır.
export const air = `
  uniform vec3 solar;
  uniform sampler2D cloudShade;
  uniform vec2 wind;
  vec3 cloudLight(vec3 world) {
    vec2 uv = (world.xz + wind + solar.xz/solar.y * (${base}.-world.y))/${span}.;
    return 1. - vec3(.32,.27,.19)*texture2D(cloudShade,uv).r;
  }
  vec3 horizon(vec3 d, float height) {
    float a = smoothstep(0.,3200.,height);
    float mu = max(0., dot(d,solar));
    return mix(vec3(.39,.59,.78),vec3(.24,.45,.73),a)
      + vec3(.25,.18,.10)*mu*mu*mu*mu;
  }
  vec3 aerial(vec3 color, vec3 world) {
    vec3 delta = world - cameraPosition;
    float range = max(length(delta),.01);
    vec3 d = delta / range;
    float density = mix(.00016,.000115,smoothstep(0.,5100.,world.y+cameraPosition.y));
    float optical = max(0., range-100.) * density;
    float haze = 1.-exp(-optical*(.055+.56*optical*optical));
    return mix(color,horizon(d,cameraPosition.y),haze);
  }
`;

const fragmentShader = `
  varying vec3 ray;
  uniform highp sampler3D volume;
  uniform int steps;
  ${air}
  void main() {
    vec3 d = normalize(ray);
    float altitude = smoothstep(0.,3200.,cameraPosition.y);
    float y = max(.0,d.y);
    float mu = dot(d,solar);
    float forward = max(mu,0.);
    float rayleigh = .78 + .38*mu*mu;
    vec3 zenith = mix(vec3(.04,.17,.39),vec3(.017,.084,.255),altitude);
    vec3 haze = horizon(d,cameraPosition.y);
    vec3 sky = mix(zenith*rayleigh,haze,exp(-y*(5.6+altitude*1.9)));
    // İleri saçılma ve piksel genişliğiyle yumuşatılan güneş diski.
    float angle = length(d-solar);
    float aa = max(fwidth(angle),.0001);
    float disk = 1.-smoothstep(.006-aa,.006+aa,angle);
    vec3 warmth = vec3(1.,.84,.61);
    sky += warmth * (.009 / (.021 + angle*angle) + .88*exp(-angle*20.));
    // Ufka yaklaştıkça yolu kısalt. Seyrek örneklerin yatay bant oluşturmasını sınırlar.
    float rise = sqrt(.017 + .983*y*y);
    vec2 slope = d.xz / rise;
    vec2 start = (cameraPosition.xz + wind + slope*(${base}.-cameraPosition.y)) / ${span}.;
    vec2 travel = d.xz / sqrt(.41+.59*y*y) * (${depth}./${span}.);
    if (steps >= 5) {
      vec2 uv = (cameraPosition.xz + wind*1.4 + slope*(6400.-cameraPosition.y)) / ${span}.;
      vec2 veil = uv*vec2(.91,1.42)+.34;
      float ice = texture2D(cloudShade,veil).r * (.42 + .58*texture2D(cloudShade,veil.yx*2.3).r);
      sky = mix(sky,vec3(1.4,1.45,1.55),ice*.035*smoothstep(.06,.36,y));
    }
    sky += vec3(18.,15.,11.)*disk;
    if (steps >= 7) {
      vec2 curl = vec2(texture2D(cloudShade,start*3.).r,texture2D(cloudShade,start.yx*4.).r);
      start += (.0031*curl + .0013*texture2D(cloudShade,start*13.).r) * smoothstep(.08,.39,y);
    }
    float transmission = 1.;
    vec3 light = vec3(0.);
    float count = float(max(1,steps));
    float extinction = 6.5 / (count*max(.68,y));
    vec3 lit = vec3(.99,.96,.87) + warmth*(.28+1.6*pow(forward,12.));
    if (y > .035) {
      for (int i=0; i<16; i++) {
        if (i>=steps || transmission < .004) break;
        float h = (float(i)+.5)/count;
        vec2 uv = start + travel*h;
        vec2 cell = textureLod(volume,vec3(uv,h),0.).rg;
        float density = cell.r;
        if (steps >= 9 && density > .002) {
          float erosion = textureLod(volume,vec3(uv*6.0+.17,.26+.45*h),0.).r;
          density *= .79 + .97 * erosion;
        }
        float alpha = 1.-exp(-density*extinction);
        vec3 shade = vec3(.168,.24,.352) * (.73+.81*h);
        light += transmission*alpha*(shade + lit*cell.g*cell.g);
        transmission *= 1.-alpha;
      }
    }
    float fade = smoothstep(.035,.22,y)*exp(-.000032*max(0.,(${base}.-cameraPosition.y)/rise));
    sky = mix(sky,sky*transmission+light,fade);
    gl_FragColor = vec4(sky,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// Yansımalar için aynı güneş, ufuk ve bulut alanından tek doğrusal HDR panorama.
function reflection(shadow) {
  const buffer = new Uint16Array(256 * 128 * 4);
  const color = new T.Color(), horizon = new T.Color(.56,.76,.97);
  const ground = new T.Color(.052,.083,.061), blue = new T.Color(.034,.149,.39);
  const cloud = new T.Color(1.38,1.44,1.52), dir = new T.Vector3();
  for (let k = 0; k < 256 * 128; k++) {
    const lat = ((Math.floor(k / 256)+.5) / 128 - .5) * Math.PI;
    const lon = ((k % 256 + .5) / 256 - .5) * Math.PI * 2;
    dir.set(Math.cos(lat)*Math.cos(lon), Math.sin(lat), Math.cos(lat)*Math.sin(lon));
    const y = dir.y;
    color.copy(horizon).lerp(y < 0 ? ground : blue, 1-Math.exp(-Math.abs(y)*5));
    if (y > .03) {
      const x = Math.floor(dir.x*1850/y*width/span) & 255;
      const z = Math.floor((2400+dir.z*1850/y)*width/span) & 255;
      color.lerp(cloud, shadow.image.data[x+z*width]/255 * smoothstep(y,.03,.27));
      color.addScalar(23 * Math.pow(Math.max(0, dir.dot(sunlight)), 480));
    }
    const half = T.DataUtils.toHalfFloat;
    buffer[k*4] = half(color.r);
    buffer[k*4+1] = half(color.g);
    buffer[k*4+2] = half(color.b);
    buffer[k*4+3] = half(1);
  }
  const map = new T.DataTexture(buffer, 256, 128, T.RGBAFormat, T.HalfFloatType);
  map.mapping = T.EquirectangularReflectionMapping;
  map.colorSpace = T.LinearSRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

export function atmosphere(scene) {
  const { volume, shadow } = weather();
  const solar = { value: sunlight };
  const wind = { value: new T.Vector2() }, steps = { value: 9 };
  const uniforms = { solar, wind, cloudShade: { value: shadow } };
  // Dünya konumu örneklenen çam ve taşların gerçek dönüşümünü de kapsar.
  function illuminate(root) {
    root.traverse((obj) => {
      if (!obj.isMesh || obj.material.name === 'Exhaust') return;
      const material = obj.material;
      material.fog = false;
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        const varying = 'varying vec3 airPoint;\n';
        shader.vertexShader = varying + shader.vertexShader.replace('#include <project_vertex>', `
          #include <project_vertex>
          vec4 localPoint = vec4(transformed,1.);
          #ifdef USE_INSTANCING
            localPoint = instanceMatrix * localPoint;
          #endif
          airPoint = (modelMatrix * localPoint).xyz;`);
        shader.fragmentShader = varying + air + shader.fragmentShader.replace('#include <opaque_fragment>', `
          outgoingLight = aerial(outgoingLight * cloudLight(airPoint),airPoint);
          #include <opaque_fragment>`);
      };
    });
  }
  const dome = new T.Mesh(new T.SphereGeometry(1, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { ...uniforms, steps, volume: { value: volume } },
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww;
      }`,
    fragmentShader,
  }));
  dome.name = 'Atmosphere';
  dome.frustumCulled = false;
  dome.renderOrder = 1;
  scene.environment = reflection(shadow);
  scene.environmentIntensity = .46;
  scene.fog = new T.FogExp2(0xb7cee3, .00018);
  scene.add(dome);
  let level = 2, views = 1;
  function configure() {
    const budget = [3, 5, 9, 16][level];
    steps.value = Math.min(budget, views > 4 ? 5 : views > 2 ? 7 : 16);
  }
  return {
    uniforms, illuminate,
    quality(index) { level = index; configure(); },
    setViews(count) { views = count; configure(); },
    update(time) { wind.value.set(time*14, time*6); },
    prepare(camera) {
      const altitude = smoothstep(camera.position.y, 0, 3200);
      scene.fog.density = lerp(.000202,.000137,altitude);
      scene.fog.color.setRGB(.68-.25*altitude,.84-.18*altitude,1.02-.08*altitude);
    },
  };
}
