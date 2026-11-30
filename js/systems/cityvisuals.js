// ====================================================================
// js/systems/cityvisuals.js — v2.105 CITY RENEWAL.
// A presentation-only pass layered on top of real OSM footprints:
// projecting shop awnings, readable storefront signs, apartment balconies,
// facade datums and vertical trim. No city data, plots, roads or saves change.
// ====================================================================
import * as THREE from 'three';
import { CITY } from '../world/city.js';
import { _mulberry, hashStr } from '../util.js';

const SIGN_WORDS = ['MARKET', 'CAFE', 'BAKERY', 'HOTEL', 'PHARMACY', 'GROCERY', 'BOOKS', 'DELI',
  'BANK', 'GOODS', 'FRESH', 'DAILY', 'EATERY', 'STYLE', 'WORKS', 'REPAIR'];
const AWNING_PALETTES = [
  [0xb94a3d, 0xf0e8da], [0x315d78, 0xe9e2d4], [0x4c795c, 0xeee6d8],
  [0x9b6b3f, 0xf2e4c7], [0x76527f, 0xeee2e8], [0x2e7977, 0xe0e9e4],
];

function colorOf(hex) { return new THREE.Color(hex); }
function makeArray() { return { pos: [], norm: [], uv: [], col: [] }; }

function pushQuad(arr, p1, p2, p3, p4, normal, color, uv, ax, az) {
  const points = [p1, p2, p3, p1, p3, p4];
  const tex = uv || [[0, 0], [0, 1], [1, 1], [1, 0]];
  const uvs = [tex[0], tex[1], tex[2], tex[0], tex[2], tex[3]];
  const c = color && color.isColor ? color : colorOf(color === undefined ? 0xffffff : color);
  for (let i = 0; i < 6; i++) {
    arr.pos.push(points[i][0] - ax, points[i][1], points[i][2] - az);
    arr.norm.push(normal[0], normal[1], normal[2]);
    arr.uv.push(uvs[i][0], uvs[i][1]);
    arr.col.push(c.r, c.g, c.b);
  }
}

function toMesh(arr, material, name, host) {
  if (!arr.pos.length) return 0;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(arr.pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(arr.norm, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(arr.uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(arr.col, 3));
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  host.add(mesh);
  return arr.pos.length / 3;
}

function signAtlas() {
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 192;
  const ctx = cv.getContext('2d');
  const board = ['#27323a', '#263e4b', '#3a3230', '#294436', '#4b3430', '#2f3d4b', '#443b30', '#283f3e',
    '#35343b', '#4a3a2d', '#344047', '#493544', '#2b4244', '#3d3a2f', '#303e4b', '#3d3933'];
  for (let i = 0; i < SIGN_WORDS.length; i++) {
    const x = (i % 8) * 128;
    const y = Math.floor(i / 8) * 96;
    ctx.fillStyle = board[i]; ctx.fillRect(x + 3, y + 8, 122, 78);
    ctx.fillStyle = i % 3 === 0 ? '#e0ae62' : '#d8d3c8';
    ctx.fillRect(x + 9, y + 14, 110, 4);
    ctx.fillStyle = '#f3eee4';
    ctx.font = '800 17px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(SIGN_WORDS[i], x + 64, y + 51, 112);
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.fillRect(x + 8, y + 78, 112, 2);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function addBalcony(arr, cx, cz, ux, uz, nx, nz, width, y, ax, az, metalArr) {
  const depth = .86, half = width / 2;
  const point = (t, out, yy) => [cx + ux * t + nx * out, yy, cz + uz * t + nz * out];
  const left = point(-half, .08, y), right = point(half, .08, y);
  const farRight = point(half, depth, y), farLeft = point(-half, depth, y);
  pushQuad(arr, left, right, farRight, farLeft, [0, 1, 0], 0xc7c9c7, null, ax, az);
  // slab fascia
  pushQuad(arr, point(-half, depth, y - .17), point(-half, depth, y), point(half, depth, y), point(half, depth, y - .17),
    [nx, 0, nz], 0x8d9294, null, ax, az);
  const railBase = y + .08, railTop = y + .96;
  pushQuad(metalArr, point(-half, depth, railBase), point(-half, depth, railBase + .075),
    point(half, depth, railBase + .075), point(half, depth, railBase), [nx, 0, nz], 0x45515a, null, ax, az);
  // open the rail visually with inset glass panels and dark vertical posts
  for (const t of [-.42, -.14, .14, .42]) {
    const x = t * width;
    pushQuad(metalArr, point(x - .035, depth, railBase), point(x - .035, depth, railTop),
      point(x + .035, depth, railTop), point(x + .035, depth, railBase), [nx, 0, nz], 0x303a42, null, ax, az);
  }
  pushQuad(metalArr, point(-half, depth, railTop - .06), point(-half, depth, railTop + .04),
    point(half, depth, railTop + .04), point(half, depth, railTop - .06), [nx, 0, nz], 0xd0d0c8, null, ax, az);
  // short side returns keep the balcony attached to the facade.
  for (const side of [-1, 1]) {
    const t = side * half;
    pushQuad(metalArr, point(t, .08, railBase), point(t, .08, railTop), point(t, depth, railTop), point(t, depth, railBase),
      [ux * side, 0, uz * side], 0x59636a, null, ax, az);
  }
}

function addAwning(arr, cx, cz, ux, uz, nx, nz, width, palette, ax, az) {
  const stripes = 8, depth = 1.05, half = width / 2;
  const point = (t, out, y) => [cx + ux * t + nx * out, y, cz + uz * t + nz * out];
  for (let i = 0; i < stripes; i++) {
    const t0 = -half + width * i / stripes, t1 = -half + width * (i + 1) / stripes;
    const color = palette[i % 2];
    const a = point(t0, .06, 3.62), b = point(t1, .06, 3.62);
    const c = point(t1, depth, 3.36), d = point(t0, depth, 3.36);
    pushQuad(arr, a, b, c, d, [0, 1, 0], color, null, ax, az);
    // striped hanging valance at the outer lip
    pushQuad(arr, point(t0, depth, 3.08), point(t0, depth, 3.36),
      point(t1, depth, 3.36), point(t1, depth, 3.08), [nx, 0, nz], color, null, ax, az);
  }
}

function addSign(arr, cx, cz, ux, uz, nx, nz, width, labelIndex, ax, az) {
  const h = .72, y = 2.32, out = .09;
  const left = [cx - ux * width / 2 + nx * out, y, cz - uz * width / 2 + nz * out];
  const right = [cx + ux * width / 2 + nx * out, y, cz + uz * width / 2 + nz * out];
  const u0 = (labelIndex % 8) / 8, u1 = u0 + 1 / 8;
  const row = Math.floor(labelIndex / 8);
  const v0 = 1 - (row + 1) / 2, v1 = 1 - row / 2;
  const tint = colorOf(0xffffff);
  pushQuad(arr, left, [left[0], y + h, left[2]], [right[0], y + h, right[2]], right, [nx, 0, nz], tint,
    [[u0, v0], [u0, v1], [u1, v1], [u1, v0]], ax, az);
}

function decorateCity(g) {
  const rec = CITY.rec;
  const buildings = CITY.buildingPolys || [];
  if (!g || !buildings.length || (rec && rec.pasture)) {
    window.CITYVISUALS = { buildings: 0, balconies: 0, awnings: 0, signs: 0, bands: 0, fins: 0 };
    return;
  }
  const anchor = CITY.anchor || { x: 0, z: 0 };
  const ax = anchor.x || 0, az = anchor.z || 0;
  const mobile = !!CITY.isMob;
  const detail = new THREE.Group();
  detail.name = 'cityvisuals-capitalrift-style';
  detail.position.set(ax, 0, az);

  const bands = makeArray(), fins = makeArray(), balconies = makeArray(), metal = makeArray();
  const awnings = makeArray(), signs = makeArray();
  let balconyCount = 0, awningCount = 0, signCount = 0, bandCount = 0, finCount = 0;

  for (let bi = 0; bi < buildings.length; bi++) {
    const b = buildings[bi], poly0 = b.poly;
    if (!poly0 || poly0.length < 3 || !Number.isFinite(b.h) || b.h < 7) continue;
    const poly = poly0.slice();
    const signedArea = poly.reduce((sum, p, i) => sum + p[0] * poly[(i + 1) % poly.length][1] -
      poly[(i + 1) % poly.length][0] * p[1], 0) / 2;
    if (signedArea < 0) poly.reverse();
    const area = Math.abs(signedArea);
    if (area < 48) continue;
    const rnd = _mulberry(hashStr('cityvisual:' + (b.bkey || bi)));
    const edges = [];
    let roadEdge = null;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], c = poly[(i + 1) % poly.length];
      const dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 5) continue;
      const ux = dx / len, uz = dz / len, nx = dz / len, nz = -dx / len;
      const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      const edge = { a, c, len, ux, uz, nx, nz, mx, mz };
      edges.push(edge);
      try {
        const d = CITY.distToRoad(mx, mz);
        const score = d && d.rd ? d.d - (d.rd.w || 0) * .5 : 1e9;
        if (!roadEdge || score < roadEdge.score) roadEdge = { ...edge, score, distance: d ? d.d : 1e9 };
      } catch (e) { }
    }
    if (!edges.length) continue;

    const tint = [0xc9c2b6, 0x9ba8ae, 0xb8b0a2, 0xd4cabc, 0x8c989d][Math.floor(rnd() * 5)];
    // Facade datums: a subtle continuous ledge at every third floor breaks up tall blank walls.
    if (b.h >= 12 && b.h <= 36 && rnd() < (mobile ? .16 : .29)) {
      for (let y = 6.4; y < Math.min(b.h - .6, 29); y += 9.6) {
        for (const e of edges) {
          const p1 = [e.a[0] + e.nx * .075, y, e.a[1] + e.nz * .075];
          const p2 = [e.a[0] + e.nx * .075, y + .13, e.a[1] + e.nz * .075];
          const p3 = [e.c[0] + e.nx * .075, y + .13, e.c[1] + e.nz * .075];
          const p4 = [e.c[0] + e.nx * .075, y, e.c[1] + e.nz * .075];
          pushQuad(bands, p1, p2, p3, p4, [e.nx, 0, e.nz], tint, null, ax, az);
          bandCount++;
        }
      }
    }
    // Vertical fins: restrained on mid-rise offices and apartment corners only.
    if (b.h >= 16 && b.h <= 34 && rnd() < (mobile ? .08 : .17)) {
      for (const e of edges) {
        if (e.len < 10) continue;
        const center = [(e.a[0] + e.c[0]) / 2, (e.a[1] + e.c[1]) / 2];
        const half = .10;
        const left = [center[0] - e.ux * half + e.nx * .09, .3, center[1] - e.uz * half + e.nz * .09];
        const right = [center[0] + e.ux * half + e.nx * .09, .3, center[1] + e.uz * half + e.nz * .09];
        pushQuad(fins, left, [left[0], Math.min(b.h, 31), left[2]], [right[0], Math.min(b.h, 31), right[2]], right,
          [e.nx, 0, e.nz], 0xe2ddd2, null, ax, az);
        finCount++;
      }
    }
    // Balconies: small, physical projections on a subset of residential-scale blocks.
    if (b.h >= 10 && b.h <= 31 && area >= 95 && area <= 1200 && rnd() < (mobile ? .06 : .18)) {
      const longEdges = edges.filter(e => e.len >= 14).sort((a, c) => c.len - a.len).slice(0, 2);
      let added = 0;
      for (const e of longEdges) {
        const levels = [2, 4, 6].filter(f => f * 3.2 + 1.1 < b.h);
        if (!levels.length) continue;
        const level = levels[Math.floor(rnd() * levels.length)];
        const width = Math.min(3.1, e.len * .34);
        const offset = (rnd() - .5) * Math.max(0, e.len - width - 5);
        addBalcony(balconies, e.mx + e.ux * offset, e.mz + e.uz * offset, e.ux, e.uz, e.nx, e.nz,
          width, .15 + level * 3.2, ax, az, metal);
        balconyCount++;
        added++;
        if (added >= 2) break;
      }
    }
    // The most road-facing edge gets the shop treatment. These remain scenery only.
    if (b.h >= 8.5 && area >= 70 && roadEdge && roadEdge.distance < 34 && roadEdge.len > 9 &&
      rnd() < (mobile ? .12 : .28)) {
      const width = Math.min(5.0, roadEdge.len * .62);
      if (rnd() < .76) {
        const palette = AWNING_PALETTES[Math.floor(rnd() * AWNING_PALETTES.length)];
        addAwning(awnings, roadEdge.mx, roadEdge.mz, roadEdge.ux, roadEdge.uz, roadEdge.nx, roadEdge.nz,
          width, palette, ax, az);
        awningCount++;
      }
      if (rnd() < .72) {
        addSign(signs, roadEdge.mx, roadEdge.mz, roadEdge.ux, roadEdge.uz, roadEdge.nx, roadEdge.nz,
          Math.min(3.4, width * .78), Math.floor(rnd() * SIGN_WORDS.length), ax, az);
        signCount++;
      }
    }
  }

  toMesh(bands, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'cityvisuals-floor-bands', detail);
  toMesh(fins, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'cityvisuals-vertical-fins', detail);
  toMesh(balconies, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'cityvisuals-balcony-slabs', detail);
  toMesh(metal, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'cityvisuals-balcony-rails', detail);
  toMesh(awnings, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'cityvisuals-shop-awnings', detail);
  if (signs.pos.length) {
    const signTex = signAtlas();
    toMesh(signs, new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide, toneMapped: false }), 'cityvisuals-shop-signs', detail);
  }

  if (detail.children.length) g.add(detail);
  window.CITYVISUALS = {
    buildings: buildings.length, balconies: balconyCount, awnings: awningCount, signs: signCount,
    bands: bandCount, fins: finCount, mobile, city: rec && rec.name || 'unknown',
  };
}

const _build = CITY.build;
CITY.build = async function (...args) {
  const g = await _build.apply(this, args);
  try { decorateCity(g); } catch (e) { console.warn('[cityvisuals] detail pass skipped', e); }
  return g;
};

window.CITYVISUALS = window.CITYVISUALS || { buildings: 0, balconies: 0, awnings: 0, signs: 0, bands: 0, fins: 0 };
