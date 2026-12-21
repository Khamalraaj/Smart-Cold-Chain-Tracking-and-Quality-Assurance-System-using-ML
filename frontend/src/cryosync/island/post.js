import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HorizontalTiltShiftShader } from 'three/addons/shaders/HorizontalTiltShiftShader.js';
import { VerticalTiltShiftShader } from 'three/addons/shaders/VerticalTiltShiftShader.js';
import * as THREE from 'three';

// Subtle bloom for the emissive risk lights and a tilt-shift blur that gives the miniature, macro-lens look.
export function createPost(renderer, scene, camera, width, height) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(width, height), 0.32, 0.55, 0.92));
  const h = new ShaderPass(HorizontalTiltShiftShader);
  const v = new ShaderPass(VerticalTiltShiftShader);
  h.uniforms.r.value = 0.5;
  v.uniforms.r.value = 0.5;
  const blur = 2.4 / height;
  h.uniforms.h.value = blur;
  v.uniforms.v.value = blur;
  composer.addPass(h);
  composer.addPass(v);
  composer.addPass(new OutputPass());
  composer.setSize(width, height);
  const resize = (w, hh) => {
    composer.setSize(w, hh);
    const b = 2.4 / hh;
    h.uniforms.h.value = b;
    v.uniforms.v.value = b;
  };
  return { composer, resize, dispose: () => composer.dispose() };
}
