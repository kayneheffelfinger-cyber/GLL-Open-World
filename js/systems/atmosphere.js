// ====================================================================
// js/systems/atmosphere.js — v2.104 ATMOSPHERE: warm horizon haze + warmer light.
// The Capital Rift look: the far land fades into a soft cream haze, the sky
// warms toward the horizon, and the sunlight is a touch warmer.
//
// ADDITIVE (AGENTS.md pattern): render/main.js and sky.js are not edited. This
// wraps WORLD.update (like sky.js does) and, once the world scene exists:
//   (1) sets scene.fog to a warm cream THREE.Fog whose distances SCALE WITH THE
//       CAMERA DISTANCE — at street zoom the haze only touches the far horizon
//       (the bird's-eye play view is unchanged); zoomed far out it stays out of
//       the way, so the planet-scale view is never washed out;
//   (2) repaints the sky dome with the SAME size/layout sky.js uses, but the
//       horizon band (and everything below it) is the SAME cream as the fog, so
//       the far-plane clip melts into the dome with no seam;
//   (3) warms the hemisphere light and the sun a little.
//
// OVERRIDES the v2.35 "ZERO FOG" rule — at the owner's explicit request. The
// kill switch is window.ATMOS.off() (restores no fog, sky.js's dome, the old
// light values); window.ATMOS.on() brings it back.
// Distant-city skylines and beacons keep fog:false on purpose, so they
// still read through the haze.
// Every step is try/caught: a mistake here can never stop the game.
// QA surface: window.ATMOS.
// ====================================================================
import * as THREE from 'three';
import { CAM_FAR } from '../config.js';
import { WORLD } from '../world/world.js';
import { SKY } from './sky.js';
import { worldScene, skyDome, sun } from '../render/main.js';

export const ATMOS = (() => {
  const HAZE_HEX = 0xe6dfcb, HAZE_CSS = '#e6dfcb';
  const W = 1024, H = 256;
  let enabled = true, strength = 1;
  let fog = null, domeTex = null, origMap = null, sceneSeen = null;
  let saved = {};

  function paintDome() {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#6f9fc6');
    gr.addColorStop(.30, '#8fb2ca');
    gr.addColorStop(.40, '#b4cbd3');
    gr.addColorStop(.455, '#d9dccd');
    gr.addColorStop(.5, HAZE_CSS);
    gr.addColorStop(1, HAZE_CSS);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    const gl = SKY && SKY.glow;
    if (gl) {
      ctx.save(); ctx.translate(gl.u * W, gl.v * H); ctx.scale(2, 1);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 34);
      g.addColorStop(0, 'rgba(255,244,214,.75)'); g.addColorStop(.35, 'rgba(255,238,200,.32)'); g.addColorStop(1, 'rgba(255,238,200,0)');
      ctx.fillStyle = g; ctx.fillRect(-40, -40, 80, 80); ctx.restore();
    }
    ctx.fillStyle = HAZE_CSS; ctx.fillRect(0, H / 2, W, H / 2);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
    return t;
  }

  function applyDome() {
    const cur = skyDome.material.map;
    if (cur === domeTex) return;
    origMap = cur;
    domeTex = paintDome();
    skyDome.material.map = domeTex;
    skyDome.material.needsUpdate = true;
  }

  function applyFog(camDist) {
    if (!fog) fog = new THREE.Fog(HAZE_HEX, 4000, 70000);
    if (worldScene.fog !== fog) worldScene.fog = fog;
    const d = (isFinite(camDist) && camDist > 0) ? camDist : 110;
    const far = Math.min(Math.max(70000, d * 30) / strength, CAM_FAR * .85);
    fog.far = far;
    fog.near = far * .06;
  }

  function applyLight() {
    const hemi = worldScene.children.find(o => o.isHemisphereLight);
    if (hemi && !saved.hemi) {
      saved.hemi = { ref: hemi, c: hemi.color.getHex(), g: hemi.groundColor.getHex() };
      hemi.color.setHex(0xf7f3e6);
      hemi.groundColor.setHex(0x9b9a79);
    }
    if (sun && !saved.sun) {
      saved.sun = { ref: sun, c: sun.color.getHex(), i: sun.intensity };
      sun.color.setHex(0xffeccf);
      sun.intensity = 1.95;
    }
  }

  function tick(camDist) {
    try {
      if (!enabled || !worldScene || !skyDome || !skyDome.parent) return;
      if (sceneSeen !== worldScene) { sceneSeen = worldScene; saved = {}; fog = null; domeTex = null; }
      applyFog(camDist);
      applyDome();
      applyLight();
    } catch (e) { console.error('[atmosphere]', e); }
  }

  function restore() {
    try {
      if (worldScene && fog && worldScene.fog === fog) worldScene.fog = null;
      if (skyDome && origMap && skyDome.material.map === domeTex) { skyDome.material.map = origMap; skyDome.material.needsUpdate = true; }
      domeTex = null;
      if (saved.hemi) { saved.hemi.ref.color.setHex(saved.hemi.c); saved.hemi.ref.groundColor.setHex(saved.hemi.g); }
      if (saved.sun) { saved.sun.ref.color.setHex(saved.sun.c); saved.sun.ref.intensity = saved.sun.i; }
      saved = {};
    } catch (e) { console.error('[atmosphere] restore', e); }
  }

  return {
    tick,
    on() { enabled = true; return true; },
    off() { enabled = false; restore(); return true; },
    set(opts) { if (opts && isFinite(opts.strength)) strength = Math.min(3, Math.max(.2, +opts.strength)); return { strength }; },
    get state() { return { enabled, strength, fog: !!(worldScene && worldScene.fog), far: fog ? Math.round(fog.far) : null }; },
  };
})();

const __atmosOrigUpdate = WORLD.update.bind(WORLD);
WORLD.update = function (dt, px, pz, camDist) {
  const req = __atmosOrigUpdate(dt, px, pz, camDist);
  ATMOS.tick(camDist);
  return req;
};
window.ATMOS = ATMOS;
