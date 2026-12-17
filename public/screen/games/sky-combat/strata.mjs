import * as T from 'three';
import { air } from './atmosphere.mjs';
import { sequence, noise } from './terrain.mjs';

// Tek yüzey dokusu. Kırmızı ve yeşil kanallar kabartma, mavi tane, alfa geniş renk değişimi.
function surfaceMap() {
  const size = 512, bytes = new Uint8Array(size * size * 4);
  const random = sequence(671);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const k = 4 * (i + size * j);
      const u = i / 2, v = j / 2;
      const grain = noise(u, v);
      bytes[k] = 128 + 122 * (noise(u + .5, v) - grain);
      bytes[k + 1] = 128 + 122 * (noise(u, v + .5) - grain);
      bytes[k + 2] = 255 * (.48 * grain + .52 * random());
      bytes[k + 3] = 255 * noise(u + v, v - u);
    }
  }
  const texture = new T.DataTexture(bytes, size, size);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = texture.needsUpdate = true;
  return texture;
}

export function strata(material, textures, detail, cover, sky) {
  material.fog = false;
  material.map = surfaceMap();
  const cliffs = !!(textures?.[0] && textures[1]);
  material.defines = { ...material.defines, HAS_CLIFFS: Number(cliffs) };
  material.onBeforeCompile = (shader) => {
    if (cliffs) {
      shader.uniforms.cliff = { value: textures[0] };
      shader.uniforms.relief = { value: textures[1] };
    }
    Object.assign(shader.uniforms, sky.uniforms);
    shader.uniforms.quality = detail;
    shader.uniforms.cover = cover;
    const varying = 'varying vec3 land; varying vec3 slope;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nland = position; slope = normal;');
    shader.fragmentShader = varying + air + 'uniform sampler2D cliff, relief; uniform float quality, cover;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        vec3 N = normalize(slope);
        float dist = distance(cameraPosition, land);
        vec2 uv = land.xz + vec2(.24, -.32) * land.y;
        vec4 moss = texture2D(map, uv / 8200.);
        float patchiness = moss.a - .5;
        float frost = smoothstep(1470.,1690.,land.y + 730.*(N.y-.64) + 240.*patchiness);
        float face = 1. - smoothstep(.52,.88,N.y + .24*patchiness);
        float rockMask = max(face, smoothstep(790.,1140.,land.y)) * (1.-.9*frost);
        float gravel = (1. - smoothstep(5.,34.,land.y+10.*patchiness)) * (1.-face);
        float soil = smoothstep(.14,.39,patchiness) * (1.-rockMask)*(1.-frost);
        float nearMask = 1.-smoothstep(600., 1700.+quality*900., dist);
        vec4 grit = texture2D(map, uv / 175.);
        float fleck = grit.b-.5;
        vec3 tint = diffuseColor.rgb;
        tint *= 1. + (.21*patchiness + .24*(moss.b-.5)) * (1.-.72*frost);
        tint = mix(tint, vec3(.28,.205,.125), soil*.25);
        tint = mix(tint, vec3(.44,.414,.337), gravel*.52);
        tint = mix(tint, vec3(.78,.875,.97), frost*.28);
        tint *= 1. + fleck * (.44 + .72*gravel - .31*frost) * nearMask;
        vec3 rockUV = (land + vec3(.31,0.,.16)*land.y) / 377.;
        vec3 weight = pow(abs(N),vec3(4.));
        weight /= max(.001, dot(weight, vec3(1.)));
        float mask = rockMask * (1.-smoothstep(2400.,4100.+quality*1400.,dist));
        #if HAS_CLIFFS
          if (mask > .015) {
            vec2 planar = weight.y >= max(weight.x,weight.z) ? rockUV.xz :
              (weight.x > weight.z ? rockUV.zy : rockUV.xy);
            vec3 stone = texture2D(cliff, quality > .5 ? rockUV.xz : planar).rgb;
            if (quality > .5) {
              stone = stone*weight.y + texture2D(cliff,rockUV.zy).rgb*weight.x
                + texture2D(cliff,rockUV.xy).rgb*weight.z;
            }
            tint *= mix(vec3(1.), clamp(stone * 4.45 + .1, .18, 2.05), mask);
          }
        #endif
        // Kırıklı tabakalar yüksek kayalıklarda, uzak çizimlerde de silueti destekler.
        vec2 strataUV = vec2(land.x + land.z*.58, land.y*1.7 + .34*land.z);
        vec4 seam = texture2D(map, strataUV / 15800.);
        tint *= 1. + (seam.b-.5) * (.68*rockMask + .23*frost);
        float contact = texture2D(aoMap, land.xz/12000. + .5).r;
        diffuseColor.rgb = tint * mix(1., contact, (.27 + .58*nearMask) * cover);
      `).replace('#include <opaque_fragment>', `
        outgoingLight = aerial(outgoingLight * cloudLight(land),land);
        #include <opaque_fragment>
      `).replace('#include <aomap_fragment>', '').replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(.94 - .21*rockMask + .05*frost + .16*fleck - .23*gravel,.46,1.);
      `).replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        vec3 shift = vec3(grit.r-.5,0.,grit.g-.5) * (.38 + gravel*.75 - frost*.26);
        #if HAS_CLIFFS
          if (quality > .5 && mask > .015 && nearMask > .001) {
            vec2 dx = texture2D(relief,rockUV.zy).rg - .5;
            vec2 dy = texture2D(relief,rockUV.xz).rg - .5;
            vec2 dz = texture2D(relief,rockUV.xy).rg - .5;
            shift += 1.8 * mask * (vec3(0.,dx.y,dx.x)*weight.x +
              vec3(dy.x,0.,dy.y)*weight.y + vec3(dz.x,dz.y,0.)*weight.z);
          }
        #endif
        normal = normalize(normal + mat3(viewMatrix) * (shift - N * dot(shift,N)) * nearMask);
      `);
  };
}
