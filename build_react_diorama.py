import re

with open(r'K:\downloads\logiq\logiq\sample 3d v1.html', 'r', encoding='utf-8') as f:
    html = f.read()

# Extract script inside <script type="module">
m = re.search(r'<script type="module">(.*?)</script>', html, re.DOTALL)
if not m:
    print('Failed to find module script')
    exit(1)

body = m.group(1)

# Replace imports to point to three/examples/jsm/...
imports_old = """import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';"""

react_header = """import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export default function IslandDiorama({ height = 640, bg = '#f4efe9' }) {
  const mountRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let animId = null;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || height || 640;
    const bgColor = bg === 'transparent' ? null : new THREE.Color(bg);
"""

# Remove the original imports from body
body_no_imports = body.replace(imports_old, '').strip()

# In body_no_imports:
# Replace renderer creation
# const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: true });
# renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
# renderer.setSize(innerWidth, innerHeight);
# ...
# document.body.appendChild(renderer.domElement);

old_renderer = """const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25; 
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x000000, 0); 
document.body.appendChild(renderer.domElement);"""

new_renderer = """const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(w, h);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25; 
renderer.outputColorSpace = THREE.SRGBColorSpace;
if (bgColor) {
  renderer.setClearColor(bgColor, 1);
} else {
  renderer.setClearColor(0x000000, 0);
}
container.appendChild(renderer.domElement);"""

body_no_imports = body_no_imports.replace(old_renderer, new_renderer)

# Scene background
old_scene = """const scene = new THREE.Scene();
scene.background = null;"""

new_scene = """const scene = new THREE.Scene();
scene.background = bgColor;"""

body_no_imports = body_no_imports.replace(old_scene, new_scene)

# Camera
old_cam = """const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 1000);"""
new_cam = """const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 1000);"""
body_no_imports = body_no_imports.replace(old_cam, new_cam)

# Composer
old_comp = """const composer = new EffectComposer(renderer);
composer.setSize(innerWidth, innerHeight);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.45, 0.65, 0.88));
composer.addPass(new SMAAPass(innerWidth, innerHeight)); 
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null }, vignette: { value: 0.28 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vignette; varying vec2 vUv;
    void main(){ vec4 col = texture2D(tDiffuse, vUv); vec2 c = vUv - 0.5;
      col.rgb *= 1.0 - dot(c, c) * vignette * 2.0; gl_FragColor = col; }`,
}));
composer.addPass(new OutputPass());"""

new_comp = """const composer = new EffectComposer(renderer);
composer.setSize(w, h);
const renderPass = new RenderPass(scene, camera);
if (bgColor) {
  renderPass.clearColor = bgColor;
  renderPass.clearAlpha = 1;
}
composer.addPass(renderPass);
composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.35, 0.65, 0.95));
composer.addPass(new SMAAPass(w, h)); 
if (!bgColor) {
  composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null }, vignette: { value: 0.15 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float vignette; varying vec2 vUv;
      void main(){ vec4 col = texture2D(tDiffuse, vUv); vec2 c = vUv - 0.5;
        col.rgb *= 1.0 - dot(c, c) * vignette * 2.0; gl_FragColor = col; }`,
  }));
}
composer.addPass(new OutputPass());"""

body_no_imports = body_no_imports.replace(old_comp, new_comp)

# Animate loop and resize listener
old_anim_end = """  controls.update();
  composer.render();
  requestAnimationFrame(animate);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

animate();"""

new_anim_end = """  controls.update();
  composer.render();
  animId = requestAnimationFrame(animate);
}

const handleResize = () => {
  if (!container) return;
  const newW = container.clientWidth || window.innerWidth;
  const newH = container.clientHeight || height || 640;
  camera.aspect = newW / newH;
  camera.updateProjectionMatrix();
  renderer.setSize(newW, newH);
  composer.setSize(newW, newH);
};

window.addEventListener('resize', handleResize);
animId = requestAnimationFrame(animate);

return () => {
  if (animId) cancelAnimationFrame(animId);
  window.removeEventListener('resize', handleResize);
  controls.dispose();
  renderer.dispose();
  if (renderer.domElement && renderer.domElement.parentNode) {
    renderer.domElement.parentNode.removeChild(renderer.domElement);
  }
};
  }, [height, bg]);

  return (
    <div
      ref={mountRef}
      style={{
        width: '100%',
        height: typeof height === 'number' ? `${height}px` : height,
        position: 'relative',
        background: 'transparent',
        overflow: 'visible',
      }}
    />
  );
}
"""

body_no_imports = body_no_imports.replace(old_anim_end, new_anim_end)

final_code = react_header + "\n" + body_no_imports

with open(r'K:\downloads\logiq\logiq\frontend\src\components\IslandDiorama.jsx', 'w', encoding='utf-8') as out:
    out.write(final_code)

print('IslandDiorama.jsx built successfully!')

