/**
 * Shared 270x480 retro 3D pixel post-processing pipeline (core/engine)
 * - Accepts THREE namespace via dependency injection (no hardcoded node_modules paths)
 * - Low-resolution 3D render target (Color + DepthTexture)
 * - Depth + subtle coplanar color-contrast 1px dark outline edge detection
 * - Pixel bloom/glow on bright flame/gas/energy regions
 * - 4x4 ordered Bayer dithering + color quantization
 */
export class PixelPostPipeline {
  /**
   * @param {object} renderer - THREE.WebGLRenderer instance
   * @param {number} width - Native horizontal pixels (default 270)
   * @param {number} height - Native vertical pixels (default 480)
   * @param {object} THREE - Three.js module namespace
   * @param {object} [options] - Optional dithering levels, bloom strength, colorEdgeStrength, etc.
   */
  constructor(renderer, width = 270, height = 480, THREE = null, options = {}) {
    if (!THREE) {
      throw new Error('PixelPostPipeline: THREE namespace must be passed as the 4th argument.');
    }
    this.THREE = THREE;
    this.renderer = renderer;
    this.width = width;
    this.height = height;

    const quantLevels = options.levels ?? 13.0;
    const ditherSpread = options.ditherSpread ?? 1.45;
    const bloomStrength = options.bloomStrength ?? 1.35;
    const colorEdgeStrength = options.colorEdgeStrength ?? 0.35;

    this.sceneTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
    });
    this.sceneTarget.depthTexture = new THREE.DepthTexture(width, height);
    this.sceneTarget.depthTexture.format = THREE.DepthFormat;
    this.sceneTarget.depthTexture.type = THREE.UnsignedIntType;

    this.bloomTargetA = new THREE.WebGLRenderTarget(Math.floor(width / 2), Math.floor(height / 2), {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });
    this.bloomTargetB = new THREE.WebGLRenderTarget(Math.floor(width / 2), Math.floor(height / 2), {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });

    this.quadScene = new THREE.Scene();
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new THREE.PlaneGeometry(2, 2);

    this.bloomExtractMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uTexelSize: { value: new THREE.Vector2(1 / width, 1 / height) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 uTexelSize;
        varying vec2 vUv;

        vec3 extractGlow(vec3 c) {
          float warm = max(0.0, c.r * 0.65 + c.g * 0.45 - c.b * 0.25);
          float luma = dot(c, vec3(0.299, 0.587, 0.114));
          float mask = smoothstep(0.68, 0.98, max(luma, warm));
          return c * mask;
        }

        void main() {
          vec3 sum = vec3(0.0);
          float weights[5];
          weights[0] = 0.227027;
          weights[1] = 0.1945946;
          weights[2] = 0.1216216;
          weights[3] = 0.054054;
          weights[4] = 0.016216;

          sum += extractGlow(texture2D(tDiffuse, vUv).rgb) * weights[0];
          for (int i = 1; i < 5; i++) {
            vec2 off = vec2(float(i) * uTexelSize.x * 3.0, 0.0);
            sum += extractGlow(texture2D(tDiffuse, vUv + off).rgb) * weights[i];
            sum += extractGlow(texture2D(tDiffuse, vUv - off).rgb) * weights[i];
          }
          gl_FragColor = vec4(sum, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    this.bloomBlurVMat = new THREE.ShaderMaterial({
      uniforms: {
        tBloom: { value: null },
        uTexelSize: { value: new THREE.Vector2(1 / (width * 0.5), 1 / (height * 0.5)) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tBloom;
        uniform vec2 uTexelSize;
        varying vec2 vUv;

        void main() {
          vec3 sum = vec3(0.0);
          float weights[5];
          weights[0] = 0.227027;
          weights[1] = 0.1945946;
          weights[2] = 0.1216216;
          weights[3] = 0.054054;
          weights[4] = 0.016216;

          sum += texture2D(tBloom, vUv).rgb * weights[0];
          for (int i = 1; i < 5; i++) {
            vec2 off = vec2(0.0, float(i) * uTexelSize.y * 2.4);
            sum += texture2D(tBloom, vUv + off).rgb * weights[i];
            sum += texture2D(tBloom, vUv - off).rgb * weights[i];
          }
          gl_FragColor = vec4(sum, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    this.compositeMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: null },
        tBloom: { value: null },
        uResolution: { value: new THREE.Vector2(width, height) },
        uCameraNear: { value: 0.1 },
        uCameraFar: { value: 120.0 },
        uBloomStrength: { value: bloomStrength },
        uLevels: { value: quantLevels },
        uDitherSpread: { value: ditherSpread },
        uColorEdgeStrength: { value: colorEdgeStrength },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform sampler2D tBloom;
        uniform vec2 uResolution;
        uniform float uCameraNear;
        uniform float uCameraFar;
        uniform float uBloomStrength;
        uniform float uLevels;
        uniform float uDitherSpread;
        uniform float uColorEdgeStrength;
        varying vec2 vUv;

        float linearizeDepth(float d) {
          float z = d * 2.0 - 1.0;
          return (2.0 * uCameraNear * uCameraFar) / (uCameraFar + uCameraNear - z * (uCameraFar - uCameraNear));
        }

        float bayer4x4(vec2 pos) {
          int x = int(mod(pos.x, 4.0));
          int y = int(mod(pos.y, 4.0));
          int idx = y * 4 + x;
          float m = 0.0;
          if (idx == 0) m = 0.0;   else if (idx == 1) m = 8.0;  else if (idx == 2) m = 2.0;  else if (idx == 3) m = 10.0;
          else if (idx == 4) m = 12.0; else if (idx == 5) m = 4.0; else if (idx == 6) m = 14.0; else if (idx == 7) m = 6.0;
          else if (idx == 8) m = 3.0;  else if (idx == 9) m = 11.0; else if (idx == 10) m = 1.0; else if (idx == 11) m = 9.0;
          else if (idx == 12) m = 15.0; else if (idx == 13) m = 7.0; else if (idx == 14) m = 13.0; else m = 5.0;
          return (m + 0.5) / 16.0 - 0.5;
        }

        void main() {
          vec2 texel = 1.0 / uResolution;
          vec3 col = texture2D(tDiffuse, vUv).rgb;
          vec3 bloom = texture2D(tBloom, vUv).rgb;

          float dc = linearizeDepth(texture2D(tDepth, vUv).r);
          float dl = linearizeDepth(texture2D(tDepth, vUv - vec2(texel.x, 0.0)).r);
          float dr = linearizeDepth(texture2D(tDepth, vUv + vec2(texel.x, 0.0)).r);
          float du = linearizeDepth(texture2D(tDepth, vUv + vec2(0.0, texel.y)).r);
          float dd = linearizeDepth(texture2D(tDepth, vUv - vec2(0.0, texel.y)).r);

          float maxDiff = max(max(abs(dc - dl), abs(dc - dr)), max(abs(dc - du), abs(dc - dd)));
          float edgeThresh = max(0.28, dc * 0.032);
          float depthEdge = (dc < 55.0) ? smoothstep(edgeThresh, edgeThresh * 1.8, maxDiff) : 0.0;

          // Subtle coplanar color/material seam edge detection for touching parts at equal Z depth
          vec3 cl = texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb;
          vec3 cr = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb;
          vec3 cu = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
          vec3 cd = texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb;
          float colDiff = max(
            max(length(col - cl), length(col - cr)),
            max(length(col - cu), length(col - cd))
          );
          float colorEdge = (dc < 48.0) ? smoothstep(0.24, 0.46, colDiff) * uColorEdgeStrength : 0.0;
          float edge = max(depthEdge, colorEdge);

          float glowLuma = dot(bloom, vec3(0.3, 0.59, 0.11));
          edge *= (1.0 - clamp(glowLuma * 2.5, 0.0, 1.0));

          col = mix(col, col * 0.22, edge * 0.85);
          col += bloom * uBloomStrength;

          vec2 centered = (vUv - 0.5) * vec2(1.0, 1.15);
          float vig = 1.0 - dot(centered, centered) * 0.26;
          col *= clamp(vig, 0.65, 1.0);

          vec2 pixelPos = floor(gl_FragCoord.xy);
          float dither = bayer4x4(pixelPos);
          vec3 dithered = col + dither * (uDitherSpread / uLevels);
          vec3 quantized = floor(clamp(dithered, 0.0, 1.0) * uLevels + 0.5) / uLevels;

          gl_FragColor = vec4(quantized, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    this.quadMesh = new THREE.Mesh(quadGeo, this.compositeMat);
    this.quadScene.add(this.quadMesh);
  }

  render(scene, camera) {
    this.renderer.setRenderTarget(this.sceneTarget);
    this.renderer.clear();
    this.renderer.render(scene, camera);

    this.bloomExtractMat.uniforms.tDiffuse.value = this.sceneTarget.texture;
    this.quadMesh.material = this.bloomExtractMat;
    this.renderer.setRenderTarget(this.bloomTargetA);
    this.renderer.render(this.quadScene, this.quadCamera);

    this.bloomBlurVMat.uniforms.tBloom.value = this.bloomTargetA.texture;
    this.quadMesh.material = this.bloomBlurVMat;
    this.renderer.setRenderTarget(this.bloomTargetB);
    this.renderer.render(this.quadScene, this.quadCamera);

    this.compositeMat.uniforms.tDiffuse.value = this.sceneTarget.texture;
    this.compositeMat.uniforms.tDepth.value = this.sceneTarget.depthTexture;
    this.compositeMat.uniforms.tBloom.value = this.bloomTargetB.texture;
    this.compositeMat.uniforms.uCameraNear.value = camera.near;
    this.compositeMat.uniforms.uCameraFar.value = camera.far;
    this.quadMesh.material = this.compositeMat;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.quadCamera);
  }
}
