/**
 * KuroTodoPeeker3D — Real-Time 3D WebGL Peeking Cat / Character Renderer for cat-todo (API v4)
 * 100% Offline CSP Safe · Zero External Network · Supports:
 *   1) `baked_3d` (1:1 KuroCatEngine3D custom cats + 3D hats/halos/glasses/bowties, Skin Plaza GLB, Naiwa)
 *   2) `procedural_3d` (Skin Plaza 3D block characters)
 *   3) `builtin_cat` & `custom_cat` (All 10 KuroCat mochi-pear 3D breeds with true 3D markings,
 *      cursor-tracking curved eyes, natural blinking, happy arcs, whiskers, and color-matched 3D paws!)
 */
(function () {
  'use strict';

  var HEAD_W = 216;
  var HEAD_H = 132;
  var PAWS_W = 136;
  var PAWS_H = 36;
  var BODY_H = 1.98;
  var Z_SCALE = 0.82;
  var HEAD_CY = 1.56;
  var EYE_MAX_RX = 0.175;
  var EYE_MAX_RY = 0.160;

  var BREED_3D_PRESETS = {
    black: {
      fur: '#16161a', sec: '#16161a', mask: '#16161a', patch: '#16161a', stripe: '#16161a',
      earInner: '#282832', eyeTop: '#dcf546', eyeBot: '#bce528', pupil: '#090a0d',
      whisker: '#9ea3ad', paw: '#16161a', pawOut: null, pattern: 0
    },
    ragdoll: {
      fur: '#f6f0e6', sec: '#f6f0e6', mask: '#948377', patch: '#948377', stripe: '#948377',
      earInner: '#f4c0c7', eyeTop: '#3263b8', eyeBot: '#94d8ff', pupil: '#101624',
      whisker: '#8a7a6c', paw: '#f6f0e6', pawOut: '#5d5148', pattern: 1
    },
    orange: {
      fur: '#f2a452', sec: '#e38c38', mask: '#fdf6e8', patch: '#e38c38', stripe: '#b85d19',
      earInner: '#f3b9b5', eyeTop: '#c47518', eyeBot: '#ffd369', pupil: '#141210',
      whisker: '#855a36', paw: '#fdf6e8', pawOut: '#7d522c', pattern: 2
    },
    calico: {
      fur: '#fcfaf5', sec: '#f1ece2', mask: '#ea9446', patch: '#3c3634', stripe: '#3c3634',
      earInner: '#f2bfc4', eyeTop: '#5a8f3d', eyeBot: '#c9e87c', pupil: '#101412',
      whisker: '#7e7066', paw: '#fcfaf5', pawOut: '#5b5049', pattern: 3
    },
    cow: {
      fur: '#1d1f24', sec: '#faf9f5', mask: '#faf9f5', patch: '#1d1f24', stripe: '#1d1f24',
      earInner: '#dfb6bc', eyeTop: '#6db840', eyeBot: '#d8f568', pupil: '#0e1012',
      whisker: '#cfd4dc', paw: '#faf9f5', pawOut: '#393d48', pattern: 4
    },
    siamese: {
      fur: '#f3eadb', sec: '#e2d4be', mask: '#48362a', patch: '#3c2c22', stripe: '#3c2c22',
      earInner: '#bfa494', eyeTop: '#245ab8', eyeBot: '#8ad4ff', pupil: '#0e1320',
      whisker: '#806b5c', paw: '#3c2c22', pawOut: '#2a1e16', pattern: 5
    },
    white: {
      fur: '#faf7f1', sec: '#f2ece2', mask: '#faf7f1', patch: '#faf7f1', stripe: '#faf7f1',
      earInner: '#f2c4cc', eyeTop: '#4c9ce0', eyeBot: '#a3ddff', pupil: '#132030',
      whisker: '#a6988a', paw: '#faf7f1', pawOut: '#8c7a69', pattern: 0
    },
    british: {
      fur: '#7d8a99', sec: '#6c7988', mask: '#7d8a99', patch: '#7d8a99', stripe: '#667382',
      earInner: '#b8a0a6', eyeTop: '#cc8222', eyeBot: '#f4c552', pupil: '#1a1510',
      whisker: '#cfd6de', paw: '#7d8a99', pawOut: '#4d5866', pattern: 0
    },
    tabby: {
      fur: '#9c8c79', sec: '#837360', mask: '#e5dacb', patch: '#4b4036', stripe: '#3d332a',
      earInner: '#caa6a0', eyeTop: '#6d9b34', eyeBot: '#c7df64', pupil: '#141510',
      whisker: '#d4cabd', paw: '#d9cebe', pawOut: '#594c40', pattern: 2
    },
    silver: {
      fur: '#e4e8ee', sec: '#bfc7d1', mask: '#f4f6f9', patch: '#8a95a3', stripe: '#7c8796',
      earInner: '#dfb7be', eyeTop: '#4da37a', eyeBot: '#9ae6be', pupil: '#101d18',
      whisker: '#8c96a3', paw: '#eef1f5', pawOut: '#798491', pattern: 6
    }
  };

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function mix(a, b, t) { return a + (b - a) * t; }

  function normalizeBreedKey(raw) {
    var s = String(raw || 'black').trim().toLowerCase();
    if (BREED_3D_PRESETS[s]) return s;
    if (s.indexOf('orange') >= 0 || s.indexOf('ginger') >= 0) return 'orange';
    if (s.indexOf('rag') >= 0) return 'ragdoll';
    if (s.indexOf('calico') >= 0) return 'calico';
    if (s.indexOf('cow') >= 0 || s.indexOf('tux') >= 0) return 'cow';
    if (s.indexOf('siam') >= 0) return 'siamese';
    if (s.indexOf('white') >= 0) return 'white';
    if (s.indexOf('brit') >= 0 || s.indexOf('blue') >= 0) return 'british';
    if (s.indexOf('tabby') >= 0 || s.indexOf('lihua') >= 0) return 'tabby';
    if (s.indexOf('silver') >= 0 || s.indexOf('shaded') >= 0) return 'silver';
    return 'black';
  }

  function patternCodeFromName(pat) {
    var p = String(pat || 'solid').toLowerCase();
    if (p === 'bicolor') return 1;
    if (p === 'tabby') return 2;
    if (p === 'calico') return 3;
    if (p === 'tuxedo' || p === 'cow') return 4;
    if (p === 'siamese') return 5;
    if (p === 'shaded') return 6;
    return 0;
  }

  function isDarkHex(THREE, hex) {
    var c = new THREE.Color(hex || '#16161a');
    return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) < 0.28;
  }

  function createEngine() {
    var THREE = typeof window !== 'undefined' ? window.THREE : null;
    if (!THREE || !THREE.WebGLRenderer) return null;

    function makeLatheGeo(pts2d, segs, zScale) {
      var rows = pts2d.length;
      var cols = segs + 1;
      var positions = [];
      var uvs = [];
      var indices = [];
      var zs = zScale !== undefined ? zScale : 1.0;
      for (var r = 0; r < rows; r++) {
        var rad = pts2d[r].x;
        var y = pts2d[r].y;
        var v = r / Math.max(1, rows - 1);
        for (var c = 0; c <= segs; c++) {
          var u = c / segs;
          var phi = u * Math.PI * 2;
          positions.push(Math.sin(phi) * rad, y, Math.cos(phi) * rad * zs);
          uvs.push(u, v);
        }
      }
      for (var r2 = 0; r2 < rows - 1; r2++) {
        for (var c2 = 0; c2 < segs; c2++) {
          var a = r2 * cols + c2;
          var b = (r2 + 1) * cols + c2;
          var d = (r2 + 1) * cols + (c2 + 1);
          var e = r2 * cols + (c2 + 1);
          indices.push(a, e, b, e, d, b);
        }
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    var bodyCurve = new THREE.CatmullRomCurve3(
      [
        [0.0, 0.0], [0.46, 0.006], [0.60, 0.06], [0.74, 0.19], [0.80, 0.43],
        [0.76, 0.67], [0.68, 0.91], [0.60, 1.12], [0.57, 1.32], [0.65, 1.50],
        [0.61, 1.69], [0.52, 1.87], [0.34, 1.948], [0.0, BODY_H]
      ].map(function (pt) { return new THREE.Vector3(pt[0], pt[1], 0); }),
      false,
      'centripetal'
    );
    var outlinePts = bodyCurve.getSpacedPoints(220);

    function radiusAtY(y) {
      var cy = clamp(y, 0, BODY_H);
      for (var i = 0; i < outlinePts.length - 1; i++) {
        var a = outlinePts[i], b = outlinePts[i + 1];
        if ((cy >= a.y && cy <= b.y) || (cy <= a.y && cy >= b.y)) {
          var span = b.y - a.y;
          var t = Math.abs(span) > 1e-6 ? clamp((cy - a.y) / span, 0, 1) : 0;
          return mix(a.x, b.x, t);
        }
      }
      return outlinePts[outlinePts.length - 1].x;
    }

    function surfaceZ(localX, localY) {
      var r = radiusAtY(HEAD_CY + localY);
      return Math.sqrt(Math.max(0.001, r * r - localX * localX)) * Z_SCALE;
    }

    function makeCurvedFacePatchGeo(cx, cy, rx, ry, lift, segs) {
      var geo = new THREE.PlaneGeometry(rx * 2, ry * 2, segs, segs);
      var pos = geo.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        var x = cx + pos.getX(i);
        var y = cy + pos.getY(i);
        pos.setXYZ(i, x, y, surfaceZ(x, y) + lift);
      }
      geo.computeVertexNormals();
      return geo;
    }

    function buildEarGeometry() {
      var earPts = [
        [0.0, -0.05], [0.23, -0.05], [0.21, 0.03], [0.18, 0.12],
        [0.135, 0.21], [0.082, 0.28], [0.036, 0.322], [0.012, 0.336], [0.0, 0.340]
      ];
      var curve = new THREE.CatmullRomCurve3(
        earPts.map(function (p) { return new THREE.Vector3(p[0], p[1], 0); }),
        false,
        'centripetal'
      );
      var sampled = curve.getSpacedPoints(22).map(function (q) {
        return new THREE.Vector2(Math.max(0, q.x), q.y);
      });
      sampled[0].x = 0;
      sampled[sampled.length - 1].x = 0;
      return makeLatheGeo(sampled, 24, 1.0);
    }

    function makePlushPawGeo() {
      var g = new THREE.SphereGeometry(1, 20, 14);
      var q = g.attributes.position;
      for (var i = 0; i < q.count; i++) {
        var x = q.getX(i), y = q.getY(i), z = q.getZ(i);
        q.setXYZ(i, x * (1 + 0.10 * z), y < 0 ? y * 0.50 : y, z);
      }
      g.computeVertexNormals();
      return g;
    }

    function createFurMaterial(isEar, earSide) {
      return new THREE.ShaderMaterial({
        uniforms: {
          uFur: { value: new THREE.Color('#16161a') },
          uMask: { value: new THREE.Color('#16161a') },
          uPatch: { value: new THREE.Color('#16161a') },
          uStripe: { value: new THREE.Color('#16161a') },
          uEarInner: { value: new THREE.Color('#282832') },
          uPattern: { value: 0 },
          uIsDark: { value: 1.0 },
          uIsEar: { value: isEar ? 1.0 : 0.0 },
          uEarSide: { value: earSide || 0 },
          uLightDir: { value: new THREE.Vector3(-0.32, 0.76, 0.58).normalize() },
          uFillDir: { value: new THREE.Vector3(0.55, 0.28, 0.78).normalize() }
        },
        vertexShader: [
          'varying vec3 vNormalW;',
          'varying vec3 vViewDir;',
          'varying vec3 vLocalPos;',
          'void main() {',
          '  vLocalPos = position;',
          '  vec4 wp = modelMatrix * vec4(position, 1.0);',
          '  vNormalW = normalize(mat3(modelMatrix) * normal);',
          '  vViewDir = normalize(cameraPosition - wp.xyz);',
          '  gl_Position = projectionMatrix * viewMatrix * wp;',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform vec3 uFur;',
          'uniform vec3 uMask;',
          'uniform vec3 uPatch;',
          'uniform vec3 uStripe;',
          'uniform vec3 uEarInner;',
          'uniform float uPattern;',
          'uniform float uIsDark;',
          'uniform float uIsEar;',
          'uniform float uEarSide;',
          'uniform vec3 uLightDir;',
          'uniform vec3 uFillDir;',
          'varying vec3 vNormalW;',
          'varying vec3 vViewDir;',
          'varying vec3 vLocalPos;',
          'void main() {',
          '  vec3 N = normalize(vNormalW);',
          '  vec3 V = normalize(vViewDir);',
          '  float ndl = max(dot(N, uLightDir), 0.0);',
          '  float fill = max(dot(N, uFillDir), 0.0);',
          '  float ndv = max(dot(N, V), 0.0);',
          '  float fres = pow(1.0 - ndv, 2.15);',
          '  vec3 base = uFur;',
          '  if (uIsEar > 0.5) {',
          '    if (uPattern > 0.5 && uPattern < 1.5) base = uMask;', // ragdoll
          '    else if (uPattern > 2.5 && uPattern < 3.5) base = (uEarSide < 0.0) ? uPatch : uMask;', // calico
          '    else if (uPattern > 4.5 && uPattern < 5.5) base = uPatch;', // siamese
          '    float hollow = smoothstep(0.02, 0.14, vLocalPos.z) * smoothstep(0.0, 0.08, vLocalPos.y) * (1.0 - smoothstep(0.18, 0.30, vLocalPos.y));',
          '    float cx = 1.0 - smoothstep(0.0, 0.12, abs(vLocalPos.x));',
          '    base = mix(base, uEarInner, hollow * cx * 0.72);',
          '  } else {',
          '    float x = vLocalPos.x;',
          '    float y = vLocalPos.y;',
          '    float z = vLocalPos.z;',
          '    if (uPattern > 0.5 && uPattern < 1.5) {', // ragdoll bicolor inverted-V
          '      float vLine = 1.74 - abs(x) * 1.15;',
          '      float maskArea = smoothstep(vLine - 0.04, vLine + 0.04, y) * smoothstep(-0.08, 0.15, z);',
          '      base = mix(base, uMask, maskArea * 0.92);',
          '    } else if (uPattern > 1.5 && uPattern < 2.5) {', // tabby stripes + warm muzzle
          '      float muzzle = (1.0 - smoothstep(0.18, 0.34, length(vec2(x * 1.15, (y - 1.48) * 1.45)))) * smoothstep(0.15, 0.35, z);',
          '      base = mix(base, uMask, muzzle * 0.78);',
          '      float fBand = smoothstep(1.74, 1.80, y) * (1.0 - smoothstep(1.91, 1.97, y)) * smoothstep(0.10, 0.30, z);',
          '      float mWave = sin(x * 24.0) * 0.5 + 0.5;',
          '      float sideStr = smoothstep(0.32, 0.52, abs(x)) * (sin(y * 34.0) * 0.5 + 0.5) * smoothstep(-0.1, 0.25, z);',
          '      base = mix(base, uStripe, clamp(fBand * mWave * 0.65 + sideStr * 0.38, 0.0, 0.75));',
          '    } else if (uPattern > 2.5 && uPattern < 3.5) {', // calico patches
          '      float pL = (1.0 - smoothstep(0.24, 0.38, length(vec2(x + 0.36, (y - 1.78) * 1.1)))) * smoothstep(-0.2, 0.2, z);',
          '      float pR = (1.0 - smoothstep(0.24, 0.38, length(vec2(x - 0.36, (y - 1.76) * 1.1)))) * smoothstep(-0.2, 0.2, z);',
          '      base = mix(base, uPatch, pL * 0.94);',
          '      base = mix(base, uMask, pR * 0.94);',
          '    } else if (uPattern > 3.5 && uPattern < 4.5) {', // tuxedo / cow blaze
          '      float blaze = smoothstep(1.66, 1.44, y) * (1.0 - smoothstep(0.18, 0.36, abs(x) / max(0.22, (1.72 - y) * 1.35))) * smoothstep(0.12, 0.30, z);',
          '      base = mix(base, uMask, blaze * 0.96);',
          '    } else if (uPattern > 4.5 && uPattern < 5.5) {', // siamese colorpoint mask
          '      float smask = (1.0 - smoothstep(0.28, 0.46, length(vec2(x * 0.95, (y - 1.60) * 1.18)))) * smoothstep(0.10, 0.30, z);',
          '      base = mix(base, uMask, smask * 0.92);',
          '    } else if (uPattern > 5.5) {', // silver shaded crown mist
          '      float shade = smoothstep(1.68, 1.98, y) * 0.28;',
          '      base = mix(base, uStripe, shade);',
          '    }',
          '  }',
          '  vec3 col;',
          '  if (uIsDark > 0.5) {',
          '    col = base + vec3(0.21, 0.22, 0.27) * (0.62 * pow(ndl, 0.85) + 0.24 * fill);',
          '    col += vec3(0.35, 0.37, 0.45) * fres * 0.46;',
          '    col += vec3(0.06, 0.064, 0.078) * smoothstep(0.25, 0.95, N.y) * (1.0 - uIsEar * 0.5);',
          '  } else {',
          '    float shade = smoothstep(0.0, 1.0, 0.42 + 0.52 * ndl + 0.16 * fill);',
          '    col = mix(base * 0.78, base * 1.03, shade);',
          '    col += vec3(0.05, 0.05, 0.045) * pow(max(N.y, 0.0), 2.0);',
          '    float edge = smoothstep(0.56, 0.90, 1.0 - ndv);',
          '    col = mix(col, base * 0.68, edge * 0.32);',
          '  }',
          '  gl_FragColor = vec4(col, 1.0);',
          '}'
        ].join('\n')
      });
    }

    function createEyeMaterial(side) {
      return new THREE.ShaderMaterial({
        uniforms: {
          uTilt: { value: side * -0.09 },
          uEyeTop: { value: new THREE.Color('#dcf546') },
          uEyeBot: { value: new THREE.Color('#bce528') },
          uPupilCol: { value: new THREE.Color('#090a0d') },
          uPupilCenter: { value: new THREE.Vector2(0, 0) },
          uBlink: { value: 0.0 },
          uHappy: { value: 0.0 },
          uIsDarkFur: { value: 1.0 }
        },
        transparent: true,
        depthTest: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        vertexShader: [
          'varying vec2 vUv;',
          'void main() {',
          '  vUv = uv * 2.0 - 1.0;',
          '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform float uTilt;',
          'uniform vec3 uEyeTop;',
          'uniform vec3 uEyeBot;',
          'uniform vec3 uPupilCol;',
          'uniform vec2 uPupilCenter;',
          'uniform float uBlink;',
          'uniform float uHappy;',
          'uniform float uIsDarkFur;',
          'varying vec2 vUv;',
          'void main() {',
          '  float c = cos(uTilt), s = sin(uTilt);',
          '  vec2 p = vec2(vUv.x * c - vUv.y * s, vUv.x * s + vUv.y * c);',
          '  if (uHappy > 0.5) {',
          '    float ax = p.x / 0.86;',
          '    float curveY = -0.10 + 0.34 * cos(clamp(ax, -1.0, 1.0) * 1.5707963);',
          '    float dist = abs(p.y - curveY);',
          '    float inX = 1.0 - smoothstep(0.78, 0.96, abs(ax));',
          '    float stroke = (1.0 - smoothstep(0.085, 0.145, dist)) * inX;',
          '    if (stroke < 0.02) discard;',
          '    vec3 arcCol = uIsDarkFur > 0.5 ? mix(uEyeBot, uEyeTop, 0.7) : vec3(0.24, 0.18, 0.14);',
          '    gl_FragColor = vec4(arcCol, stroke);',
          '    return;',
          '  }',
          '  float openY = max(0.08, 1.0 - uBlink * 0.92);',
          '  vec2 ep = vec2(p.x / 0.90, p.y / (0.85 * openY));',
          '  float dEye = length(ep);',
          '  float eyeAlpha = 1.0 - smoothstep(0.92, 1.02, dEye);',
          '  if (eyeAlpha < 0.01) discard;',
          '  vec3 iris = mix(uEyeBot, uEyeTop, clamp(ep.y * 0.5 + 0.5, 0.0, 1.0));',
          '  iris *= mix(1.0, 0.82, smoothstep(0.70, 0.98, dEye));',
          '  vec2 pp = (p - uPupilCenter) / vec2(0.38, 0.58 * openY);',
          '  float pupilMask = 1.0 - smoothstep(0.88, 1.02, length(pp));',
          '  vec3 col = mix(iris, uPupilCol, pupilMask);',
          '  vec2 sp = (p - (uPupilCenter * 0.5 + vec2(-0.16, 0.24))) / vec2(0.12, 0.10);',
          '  float spec = (1.0 - smoothstep(0.65, 1.05, length(sp))) * (1.0 - uBlink);',
          '  col = mix(col, vec3(0.99, 1.0, 0.95), spec * (uIsDarkFur > 0.5 ? 0.26 : 0.62));',
          '  gl_FragColor = vec4(col, eyeAlpha);',
          '}'
        ].join('\n')
      });
    }

    function createPawMaterial(baseHex, outlineHex) {
      var base = new THREE.Color(baseHex || '#16161a');
      var dark = isDarkHex(THREE, baseHex || '#16161a');
      var sheen = dark ? base.clone().lerp(new THREE.Color('#4a5064'), 0.45) : base.clone().lerp(new THREE.Color('#ffffff'), 0.40);
      var shadow = dark ? base.clone().multiplyScalar(0.75) : (outlineHex ? new THREE.Color(outlineHex).lerp(base, 0.58) : base.clone().multiplyScalar(0.74));
      var rim = dark ? new THREE.Color('#6a7086') : (outlineHex ? new THREE.Color(outlineHex) : new THREE.Color('#8e7863'));
      return new THREE.ShaderMaterial({
        uniforms: {
          uBase: { value: base },
          uSheen: { value: sheen },
          uShadow: { value: shadow },
          uRim: { value: rim },
          uIsDark: { value: dark ? 1.0 : 0.0 },
          uLightDir: { value: new THREE.Vector3(-0.30, 0.78, 0.55).normalize() }
        },
        vertexShader: [
          'varying vec3 vNormalW;',
          'varying vec3 vViewDir;',
          'void main() {',
          '  vec4 wp = modelMatrix * vec4(position, 1.0);',
          '  vNormalW = normalize(mat3(modelMatrix) * normal);',
          '  vViewDir = normalize(cameraPosition - wp.xyz);',
          '  gl_Position = projectionMatrix * viewMatrix * wp;',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform vec3 uBase;',
          'uniform vec3 uSheen;',
          'uniform vec3 uShadow;',
          'uniform vec3 uRim;',
          'uniform float uIsDark;',
          'uniform vec3 uLightDir;',
          'varying vec3 vNormalW;',
          'varying vec3 vViewDir;',
          'void main() {',
          '  vec3 N = normalize(vNormalW);',
          '  vec3 V = normalize(vViewDir);',
          '  float ndl = max(dot(N, uLightDir), 0.0);',
          '  float ndv = max(dot(N, V), 0.0);',
          '  float fres = pow(1.0 - ndv, 2.0);',
          '  vec3 col;',
          '  if (uIsDark > 0.5) {',
          '    col = mix(uShadow, uBase, 0.55 + 0.45 * ndl) + uSheen * pow(ndl, 1.1) * 0.48 + uRim * fres * 0.44;',
          '  } else {',
          '    col = mix(uShadow, uBase, smoothstep(0.05, 0.85, ndl * 0.75 + 0.35));',
          '    col = mix(col, uSheen, pow(max(N.y, 0.0), 1.8) * 0.42);',
          '    col = mix(col, uRim, smoothstep(0.50, 0.86, 1.0 - ndv) * 0.48);',
          '  }',
          '  gl_FragColor = vec4(col, 1.0);',
          '}'
        ].join('\n')
      });
    }

    // ---- Head WebGL Renderer (preserveDrawingBuffer: true for PNG poster capture!) ----
    var headCanvas = document.createElement('canvas');
    headCanvas.className = 'kuro-3d-head-canvas';
    headCanvas.width = HEAD_W;
    headCanvas.height = HEAD_H;
    headCanvas.style.cssText = 'width:' + HEAD_W + 'px;height:' + HEAD_H + 'px;display:block;pointer-events:none;transform:translateY(-2px);filter:drop-shadow(0 5px 8px rgba(64,46,30,0.16));';

    var headRenderer;
    try {
      headRenderer = new THREE.WebGLRenderer({ canvas: headCanvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    } catch (_e) {
      return null;
    }
    headRenderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    headRenderer.setSize(HEAD_W, HEAD_H, false);
    headRenderer.setClearColor(0x000000, 0);
    if ('outputColorSpace' in headRenderer && THREE.SRGBColorSpace) headRenderer.outputColorSpace = THREE.SRGBColorSpace;

    var headScene = new THREE.Scene();
    var hemi = new THREE.HemisphereLight(0xfffaf0, 0x7c7066, 1.35);
    headScene.add(hemi);
    var keyLight = new THREE.DirectionalLight(0xfff8ee, 1.45);
    keyLight.position.set(-2.2, 3.8, 4.5);
    headScene.add(keyLight);
    var rimLight = new THREE.DirectionalLight(0xdce8ff, 0.65);
    rimLight.position.set(2.8, 2.2, -2.0);
    headScene.add(rimLight);

    var headCam = new THREE.PerspectiveCamera(23, HEAD_W / HEAD_H, 0.25, 30);

    // Group A: Built-in / custom_cat mochi-pear 3D cat
    var mochiRoot = new THREE.Group();
    headScene.add(mochiRoot);

    var profile = bodyCurve.getSpacedPoints(46).map(function (q) { return new THREE.Vector2(Math.max(0, q.x), q.y); });
    profile[0].x = 0;
    profile[profile.length - 1].x = 0;
    var bodyGeo = makeLatheGeo(profile, 52, Z_SCALE);
    var bodyMat = createFurMaterial(false, 0);
    mochiRoot.add(new THREE.Mesh(bodyGeo, bodyMat));

    var headMount = new THREE.Group();
    headMount.position.set(0, HEAD_CY, 0);
    mochiRoot.add(headMount);

    var earGeo = buildEarGeometry();
    var ears = [];
    var earMats = [];
    [-1, 1].forEach(function (s) {
      var g = new THREE.Group();
      g.position.set(s * 0.295, 0.255, -0.015);
      g.rotation.set(-0.06, 0, -s * 0.06);
      g.scale.set(1.0, 1.06, 1.0);
      var em = createFurMaterial(true, s);
      var m = new THREE.Mesh(earGeo, em);
      m.scale.set(1, 1, 0.56);
      g.add(m);
      headMount.add(g);
      ears.push({ group: g, s: s });
      earMats.push(em);
    });

    var eyeMats = [];
    [-1, 1].forEach(function (s) {
      var eyeGeo = makeCurvedFacePatchGeo(s * 0.232, 0.105, EYE_MAX_RX, EYE_MAX_RY, 0.025, 18);
      var mat = createEyeMaterial(s);
      var mesh = new THREE.Mesh(eyeGeo, mat);
      mesh.renderOrder = 10;
      headMount.add(mesh);
      eyeMats.push({ mat: mat, s: s });
    });

    var whiskerMat = new THREE.MeshBasicMaterial({ color: '#9ea3ad', transparent: true, opacity: 0.82 });
    [-1, 1].forEach(function (s) {
      var ys = [-0.045, -0.088, -0.130];
      var tilts = [0.05, 0.0, -0.06];
      for (var w = 0; w < 3; w++) {
        var wy = ys[w];
        var r = radiusAtY(HEAD_CY + wy);
        var x0 = s * (r * 0.80);
        var x1 = s * (r * 1.24);
        var z0 = surfaceZ(x0, wy) + 0.02;
        var z1 = z0 - 0.05;
        var c = new THREE.CatmullRomCurve3([
          new THREE.Vector3(x0, wy, z0),
          new THREE.Vector3((x0 + x1) * 0.5, wy + tilts[w] * 0.5, (z0 + z1) * 0.5 + 0.008),
          new THREE.Vector3(x1, wy + tilts[w], z1)
        ]);
        var tube = new THREE.Mesh(new THREE.TubeGeometry(c, 5, 0.008, 5, false), whiskerMat);
        tube.renderOrder = 12;
        headMount.add(tube);
      }
    });

    // Optional procedural hat slot for custom_cat
    var customHatHolder = new THREE.Group();
    customHatHolder.position.set(0, 0.36, 0);
    headMount.add(customHatHolder);

    // Group B: Baked 3D / Procedural 3D character from KuroSkill.pet.getCharacterModel()
    var bakedRoot = new THREE.Group();
    bakedRoot.visible = false;
    headScene.add(bakedRoot);
    var bakedHolder = new THREE.Group();
    bakedRoot.add(bakedHolder);
    var bakedDisposables = { geos: [], mats: [], texs: [] };
    var bakedGen = 0;

    function clearBaked() {
      bakedGen++;
      while (bakedHolder.children.length > 0) bakedHolder.remove(bakedHolder.children[0]);
      for (var i = 0; i < bakedDisposables.geos.length; i++) bakedDisposables.geos[i].dispose();
      for (var j = 0; j < bakedDisposables.mats.length; j++) bakedDisposables.mats[j].dispose();
      for (var k = 0; k < bakedDisposables.texs.length; k++) bakedDisposables.texs[k].dispose();
      bakedDisposables = { geos: [], mats: [], texs: [] };
    }

    // ---- Paws WebGL Renderer ----
    var pawsCanvas = document.createElement('canvas');
    pawsCanvas.className = 'kuro-3d-paws-canvas';
    pawsCanvas.width = PAWS_W;
    pawsCanvas.height = PAWS_H;
    pawsCanvas.style.cssText = 'width:' + PAWS_W + 'px;height:' + PAWS_H + 'px;display:block;flex-shrink:0;pointer-events:none;transform:translateY(8px);filter:drop-shadow(0 3px 3.5px rgba(72,50,30,0.32));';

    var pawsRenderer = new THREE.WebGLRenderer({ canvas: pawsCanvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    pawsRenderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    pawsRenderer.setSize(PAWS_W, PAWS_H, false);
    pawsRenderer.setClearColor(0x000000, 0);
    if ('outputColorSpace' in pawsRenderer && THREE.SRGBColorSpace) pawsRenderer.outputColorSpace = THREE.SRGBColorSpace;

    var pawsScene = new THREE.Scene();
    var pawsCam = new THREE.PerspectiveCamera(22, PAWS_W / PAWS_H, 0.3, 20);
    pawsCam.position.set(0, 0.42, 2.35);
    pawsCam.lookAt(0, 0, 0);

    var pawGeo = makePlushPawGeo();
    var pawMat = createPawMaterial('#16161a', null);
    var pawMeshes = [];
    [-1, 1].forEach(function (s) {
      var pm = new THREE.Mesh(pawGeo, pawMat);
      pm.scale.set(0.32, 0.20, 0.25);
      pm.position.set(s * 0.72, 0, 0);
      pm.rotation.set(0.32, -s * 0.14, -s * 0.12);
      pawsScene.add(pm);
      pawMeshes.push({ mesh: pm, s: s });
    });

    // Camera framing defaults (for mochi-pear built-in cat)
    var camX = 0, camY = 1.66, camZ = 4.15, camLookY = 1.56;
    var activeMode = 'mochi'; // 'mochi' | 'baked' | 'off'
    var showPaws = true;

    function updatePawColor(pawHex, outHex) {
      var nextMat = createPawMaterial(pawHex, outHex);
      var prev = pawMat;
      pawMat = nextMat;
      for (var i = 0; i < pawMeshes.length; i++) pawMeshes[i].mesh.material = pawMat;
      prev.dispose();
    }

    function applyMochiStyle(breedId, customSkin) {
      var key = normalizeBreedKey(breedId);
      var base = BREED_3D_PRESETS[key] || BREED_3D_PRESETS.black;
      var fur = (customSkin && customSkin.furColor) || base.fur;
      var mask = (customSkin && (customSkin.maskColor || customSkin.bellyBibColor || customSkin.furSecondaryColor)) || base.mask;
      var patch = (customSkin && (customSkin.calicoPatchColor || customSkin.earOuterColor)) || base.patch;
      var stripe = (customSkin && customSkin.stripeColor) || base.stripe;
      var earInner = (customSkin && customSkin.earInnerColor) || base.earInner;
      var pat = customSkin && customSkin.pattern ? patternCodeFromName(customSkin.pattern) : base.pattern;
      var dark = isDarkHex(THREE, fur);

      var mats = [bodyMat].concat(earMats);
      for (var i = 0; i < mats.length; i++) {
        mats[i].uniforms.uFur.value.set(fur);
        mats[i].uniforms.uMask.value.set(mask);
        mats[i].uniforms.uPatch.value.set(patch);
        mats[i].uniforms.uStripe.value.set(stripe);
        mats[i].uniforms.uEarInner.value.set(earInner);
        mats[i].uniforms.uPattern.value = pat;
        mats[i].uniforms.uIsDark.value = dark ? 1.0 : 0.0;
      }

      var eTopL = (customSkin && customSkin.eyeColorTop) || base.eyeTop;
      var eBotL = (customSkin && customSkin.eyeColorBottom) || base.eyeBot;
      var eTopR = (customSkin && customSkin.rightEyeColorTop) || eTopL;
      var eBotR = (customSkin && customSkin.rightEyeColorBottom) || eBotL;
      var pup = (customSkin && customSkin.pupilColor) || base.pupil;

      for (var ei = 0; ei < eyeMats.length; ei++) {
        var em = eyeMats[ei].mat;
        var isRight = eyeMats[ei].s > 0;
        em.uniforms.uEyeTop.value.set(isRight ? eTopR : eTopL);
        em.uniforms.uEyeBot.value.set(isRight ? eBotR : eBotL);
        em.uniforms.uPupilCol.value.set(pup);
        em.uniforms.uIsDarkFur.value = dark ? 1.0 : 0.0;
      }

      whiskerMat.color.set((customSkin && customSkin.whiskerColor) || base.whisker);
      updatePawColor((customSkin && customSkin.pawColor) || base.paw, (customSkin && customSkin.pawOutlineColor) || base.pawOut);

      activeMode = 'mochi';
      showPaws = true;
      mochiRoot.visible = true;
      bakedRoot.visible = false;
      camX = 0; camY = 1.66; camZ = 4.15; camLookY = 1.56;
    }

    function computeBounds(rootObj) {
      rootObj.updateMatrixWorld(true);
      var minX = Infinity, minY = Infinity, minZ = Infinity;
      var maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      var v = new THREE.Vector3();
      rootObj.traverse(function (node) {
        if (!node.isMesh || !node.geometry) return;
        var pos = node.geometry.attributes && node.geometry.attributes.position;
        if (!pos) return;
        var step = Math.max(1, Math.floor(pos.count / 600));
        for (var i = 0; i < pos.count; i += step) {
          v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(node.matrixWorld);
          if (v.x < minX) minX = v.x; if (v.x > maxX) maxX = v.x;
          if (v.y < minY) minY = v.y; if (v.y > maxY) maxY = v.y;
          if (v.z < minZ) minZ = v.z; if (v.z > maxZ) maxZ = v.z;
        }
      });
      if (!Number.isFinite(minY)) return null;
      return { minX: minX, maxX: maxX, minY: minY, maxY: maxY, minZ: minZ, maxZ: maxZ };
    }

    function frameBakedHead(isKuroCat) {
      var box = computeBounds(bakedHolder);
      if (!box) return;
      var h = Math.max(0.2, box.maxY - box.minY);
      var w = Math.max(0.2, box.maxX - box.minX);
      var cx = (box.minX + box.maxX) * 0.5;
      // Tuck lower torso behind .notebook-card while showing full head + ears + hats/halos!
      var neckY = isKuroCat ? (box.minY + h * 0.44) : (box.minY + h * 0.46);
      var topY = box.maxY + h * 0.04;
      var spanAboveRim = Math.max(0.55, topY - neckY);
      var pxAboveRim = 88;
      var pxPerUnit = pxAboveRim / spanAboveRim;
      var totalH = HEAD_H / pxPerUnit;
      var halfH = totalH * 0.5;
      var centerY = neckY + (HEAD_H * 0.5 - 32) / pxPerUnit;
      var tanHalf = Math.tan((headCam.fov * Math.PI) / 360);
      var distH = halfH / tanHalf;
      var distW = (w * 0.62) / (tanHalf * headCam.aspect);
      camX = cx;
      camLookY = centerY;
      camY = centerY + h * 0.04;
      camZ = Math.max(2.6, distH, distW);
    }

    function applyBakedModel(model) {
      clearBaked();
      if (!model || !Array.isArray(model.meshes) || model.meshes.length === 0) return false;
      var rawTexs = Array.isArray(model.textures) ? model.textures : [];
      var texSlots = [];
      for (var ti = 0; ti < rawTexs.length; ti++) texSlots.push({ mats: [] });

      for (var mi = 0; mi < model.meshes.length; mi++) {
        var mp = model.meshes[mi];
        if (!mp || !mp.positions || mp.positions.length < 9) continue;
        var posArr = mp.positions instanceof Float32Array ? mp.positions : new Float32Array(mp.positions);
        var geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
        if (mp.normals && mp.normals.length === posArr.length) {
          var nArr = mp.normals instanceof Float32Array ? mp.normals : new Float32Array(mp.normals);
          geo.setAttribute('normal', new THREE.Float32BufferAttribute(nArr, 3));
        }
        if (mp.uvs && mp.uvs.length > 0) {
          var uvArr = mp.uvs instanceof Float32Array ? mp.uvs : new Float32Array(mp.uvs);
          geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
        }
        var hasVCol = Boolean(mp.colors && mp.colors.length === posArr.length);
        if (hasVCol) {
          var cArr = mp.colors instanceof Float32Array ? mp.colors : new Float32Array(mp.colors);
          geo.setAttribute('color', new THREE.Float32BufferAttribute(cArr, 3));
        }
        if (mp.indices && mp.indices.length >= 3) {
          var idxArr = mp.indices instanceof Uint32Array ? mp.indices : new Uint32Array(mp.indices);
          geo.setIndex(new THREE.BufferAttribute(idxArr, 1));
        }
        if (!mp.normals || mp.normals.length !== posArr.length) geo.computeVertexNormals();

        var baseCol = new THREE.Color(typeof mp.colorHex === 'number' ? mp.colorHex : 0xffffff);
        var opts = {
          color: baseCol,
          side: mp.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
          vertexColors: hasVCol
        };
        if (mp.transparent || (typeof mp.opacity === 'number' && mp.opacity < 0.98)) {
          opts.transparent = true;
          opts.opacity = typeof mp.opacity === 'number' ? mp.opacity : 1;
        }
        if (mp.alphaTest > 0.005) opts.alphaTest = mp.alphaTest;
        if (mp.depthWrite === false) opts.depthWrite = false;
        if (mp.polygonOffset) {
          opts.polygonOffset = true;
          opts.polygonOffsetFactor = -2;
          opts.polygonOffsetUnits = -2;
        }
        var mat;
        if (mp.unlit) {
          mat = new THREE.MeshBasicMaterial(opts);
        } else {
          opts.roughness = typeof mp.roughness === 'number' ? clamp(mp.roughness, 0.32, 0.92) : 0.72;
          opts.metalness = typeof mp.metalness === 'number' ? clamp(mp.metalness, 0, 0.65) : 0.06;
          if (typeof mp.emissiveHex === 'number' && mp.emissiveHex !== 0 && mp.emissiveIntensity > 0) {
            opts.emissive = new THREE.Color(mp.emissiveHex);
            opts.emissiveIntensity = Math.min(1.0, mp.emissiveIntensity);
          }
          mat = new THREE.MeshStandardMaterial(opts);
        }
        if (mp.texIdx >= 0 && texSlots[mp.texIdx]) {
          texSlots[mp.texIdx].mats.push(mat);
        }
        var mesh = new THREE.Mesh(geo, mat);
        if (typeof mp.renderOrder === 'number' && mp.renderOrder !== 0) mesh.renderOrder = mp.renderOrder;
        bakedHolder.add(mesh);
        bakedDisposables.geos.push(geo);
        bakedDisposables.mats.push(mat);
      }

      // Baked cockpit models face -Z, rotate PI so the character looks straight at the user (+Z)!
      bakedHolder.rotation.set(0, Math.PI, 0);
      bakedHolder.position.set(0, 0, 0);
      bakedHolder.scale.set(1, 1, 1);

      var myGen = ++bakedGen;
      for (var t2 = 0; t2 < rawTexs.length; t2++) {
        (function (idx, url) {
          if (typeof url !== 'string' || url.indexOf('data:image/') !== 0) return;
          var img = new Image();
          img.onload = function () {
            if (myGen !== bakedGen) return;
            var tc = document.createElement('canvas');
            tc.width = Math.min(256, img.naturalWidth || 128);
            tc.height = Math.min(256, img.naturalHeight || 128);
            var ctx = tc.getContext('2d');
            if (!ctx) return;
            ctx.drawImage(img, 0, 0, tc.width, tc.height);
            var tex = new THREE.CanvasTexture(tc);
            if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
            tex.flipY = false;
            tex.needsUpdate = true;
            bakedDisposables.texs.push(tex);
            var list = texSlots[idx].mats;
            for (var m = 0; m < list.length; m++) {
              list[m].map = tex;
              list[m].needsUpdate = true;
            }
          };
          img.src = url;
        })(t2, rawTexs[t2]);
      }

      var isKuroCat = model.sourceKind === 'kurocat_3d';
      frameBakedHead(isKuroCat);
      activeMode = 'baked';
      showPaws = isKuroCat;
      mochiRoot.visible = false;
      bakedRoot.visible = true;
      return true;
    }

    function applyProceduralModel(proc) {
      clearBaked();
      var prims = proc && Array.isArray(proc.primitives) ? proc.primitives : [];
      if (prims.length === 0) return false;
      for (var i = 0; i < prims.length; i++) {
        var pr = prims[i];
        if (!pr) continue;
        var shape = String(pr.shape || 'sphere').toLowerCase();
        var geo;
        if (shape === 'box' || shape === 'roundedbox') geo = new THREE.BoxGeometry(1, 1, 1);
        else if (shape === 'cylinder') geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
        else if (shape === 'cone') geo = new THREE.ConeGeometry(0.5, 1, 16);
        else if (shape === 'torus') geo = new THREE.TorusGeometry(0.4, 0.14, 12, 24);
        else geo = new THREE.SphereGeometry(0.5, 16, 12);
        var mat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(pr.color || '#cccccc'),
          roughness: typeof pr.roughness === 'number' ? pr.roughness : 0.65,
          metalness: typeof pr.metalness === 'number' ? pr.metalness : 0.08
        });
        var mesh = new THREE.Mesh(geo, mat);
        var pos = Array.isArray(pr.pos) ? pr.pos : [0, 0, 0];
        var scl = Array.isArray(pr.scale) ? pr.scale : [0.3, 0.3, 0.3];
        var rot = Array.isArray(pr.rot) ? pr.rot : [0, 0, 0];
        mesh.position.set(pos[0] || 0, pos[1] || 0, pos[2] || 0);
        mesh.scale.set(scl[0] || 0.3, scl[1] || 0.3, scl[2] || 0.3);
        mesh.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
        bakedHolder.add(mesh);
        bakedDisposables.geos.push(geo);
        bakedDisposables.mats.push(mat);
      }
      bakedHolder.rotation.set(0, 0, 0);
      frameBakedHead(false);
      activeMode = 'baked';
      showPaws = false;
      mochiRoot.visible = false;
      bakedRoot.visible = true;
      return true;
    }

    // ---- Animation Loop (Phase-accumulated, zero chirp!) ----
    var breathPhase = 0;
    var lookTX = 0, lookTY = 0, lookX = 0, lookY = 0;
    var blinkTimer = 2.8, blinkDur = 0;
    var happyTimer = 0, reactPhase = 0;
    var lastNow = performance.now();
    var rafStarted = false;

    window.addEventListener('pointermove', function (ev) {
      lookTX = clamp((ev.clientX / Math.max(1, window.innerWidth)) * 2 - 1, -1, 1);
      lookTY = clamp(-((ev.clientY / Math.max(1, window.innerHeight)) * 2 - 1), -1, 1);
    });

    function tick(now) {
      requestAnimationFrame(tick);
      if (window.__kuroExternal3dOverride || activeMode === 'off') return;
      var dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      breathPhase = (breathPhase + dt * 2.1) % (Math.PI * 2);
      var damp = 1 - Math.exp(-dt * 9.0);
      lookX += (lookTX - lookX) * damp;
      lookY += (lookTY - lookY) * damp;

      blinkTimer -= dt;
      var blinkAmt = 0;
      if (blinkTimer <= 0) {
        blinkDur += dt;
        if (blinkDur < 0.18) blinkAmt = Math.sin((blinkDur / 0.18) * Math.PI);
        else { blinkDur = 0; blinkTimer = 2.6 + Math.random() * 2.8; }
      }

      var happyAmt = 0, bounceY = 0, tiltZ = 0, earWig = 0;
      if (happyTimer > 0) {
        happyTimer = Math.max(0, happyTimer - dt);
        reactPhase = (reactPhase + dt * 11.5) % (Math.PI * 2);
        happyAmt = 1.0;
        var env = Math.min(1, happyTimer * 2.2);
        bounceY = Math.abs(Math.sin(reactPhase)) * 0.085 * env;
        tiltZ = Math.sin(reactPhase * 0.7) * 0.10 * env;
        earWig = Math.sin(reactPhase * 1.4) * 0.15 * env;
      }

      var targetRoot = activeMode === 'baked' ? bakedRoot : mochiRoot;
      targetRoot.position.y = Math.sin(breathPhase) * 0.02 + bounceY;
      targetRoot.rotation.y = lookX * 0.17;
      targetRoot.rotation.x = -lookY * 0.09 - bounceY * 0.4;
      targetRoot.rotation.z = -lookX * 0.04 + tiltZ;
      var sq = bounceY * 0.5;
      targetRoot.scale.set(1 - sq * 0.4, 1 + sq * 0.6, 1 - sq * 0.3);

      if (activeMode === 'mochi') {
        for (var ei = 0; ei < ears.length; ei++) {
          ears[ei].group.rotation.z = -ears[ei].s * (0.06 + earWig * 0.6 + Math.sin(breathPhase * 0.5) * 0.02);
        }
        for (var mi = 0; mi < eyeMats.length; mi++) {
          var em = eyeMats[mi].mat;
          em.uniforms.uPupilCenter.value.set(lookX * 0.22, lookY * 0.18);
          em.uniforms.uBlink.value = blinkAmt;
          em.uniforms.uHappy.value = happyAmt;
        }
      }

      headCam.position.set(camX, camY, camZ);
      headCam.lookAt(camX, camLookY, 0);
      headRenderer.render(headScene, headCam);

      if (showPaws) {
        for (var pi = 0; pi < pawMeshes.length; pi++) {
          var pm = pawMeshes[pi];
          var pat = happyTimer > 0 ? Math.max(0, Math.sin(reactPhase + (pm.s > 0 ? Math.PI : 0))) * 0.075 : 0;
          pm.mesh.position.y = pat + Math.sin(breathPhase) * 0.01;
          pm.mesh.rotation.x = 0.32 - pat * 2.0;
        }
        pawsRenderer.render(pawsScene, pawsCam);
      }
    }

    function ensureLoop() {
      if (!rafStarted) {
        rafStarted = true;
        lastNow = performance.now();
        requestAnimationFrame(tick);
      }
    }

    function mountIntoDom() {
      if (window.__kuroExternal3dOverride || activeMode === 'off') return false;
      var figEl = document.getElementById('peeker-figure');
      var pawsEl = document.getElementById('peeker-paws');
      if (!figEl || !pawsEl) return false;
      if (!figEl.contains(headCanvas)) {
        figEl.innerHTML = '';
        figEl.appendChild(headCanvas);
      }
      if (showPaws) {
        if (!pawsEl.contains(pawsCanvas)) {
          pawsEl.className = 'peeker-paws';
          pawsEl.style.justifyContent = 'center';
          pawsEl.innerHTML = '';
          pawsEl.appendChild(pawsCanvas);
        }
      } else {
        pawsEl.className = 'peeker-paws is-perched';
        pawsEl.style.justifyContent = '';
        pawsEl.innerHTML = '<span class="peeker-perch-rim"></span>';
      }
      ensureLoop();
      return true;
    }

    return {
      isLive3D: function () {
        if (window.__kuroExternal3dOverride) return true;
        return activeMode !== 'off';
      },
      applyModel: function (model, petMeta) {
        if (window.__kuroExternal3dOverride) return true;
        if (!model) {
          var kind = petMeta && petMeta.characterKind;
          var br = (petMeta && petMeta.breed) || 'black';
          if (kind === 'sprite_2d' || br === 'dafeiyu') {
            activeMode = 'off';
            return false;
          }
          applyMochiStyle(br, null);
          return mountIntoDom();
        }
        if (model.kind === 'sprite_2d') {
          activeMode = 'off';
          return false;
        }
        if (model.kind === 'baked_3d' && applyBakedModel(model)) {
          if (model.sourceKind === 'kurocat_3d') {
            var pKey = normalizeBreedKey(model.breed || (petMeta && petMeta.breed));
            var pBase = BREED_3D_PRESETS[pKey] || BREED_3D_PRESETS.black;
            updatePawColor(pBase.paw, pBase.pawOut);
          }
          return mountIntoDom();
        }
        if (model.kind === 'procedural_3d' && applyProceduralModel(model.procedural3d || model)) {
          return mountIntoDom();
        }
        if (model.kind === 'custom_cat') {
          applyMochiStyle(model.breed || (petMeta && petMeta.breed), model.skin || null);
          return mountIntoDom();
        }
        applyMochiStyle(model.breed || (petMeta && petMeta.breed) || 'black', null);
        return mountIntoDom();
      },
      mount: mountIntoDom,
      triggerReact: function (kind) {
        if (window.__kuroReal3dBridge && typeof window.__kuroReal3dBridge.react === 'function') {
          window.__kuroReal3dBridge.react(kind || 'happy');
        }
        happyTimer = kind === 'cheer' ? 1.55 : 1.05;
        reactPhase = 0;
      },
      captureHeadDataUrl: function () {
        if (window.__kuroReal3dBridge && typeof window.__kuroReal3dBridge.captureHeadDataUrl === 'function') {
          return window.__kuroReal3dBridge.captureHeadDataUrl();
        }
        if (activeMode === 'off') return '';
        try {
          headRenderer.render(headScene, headCam);
          return headCanvas.toDataURL('image/png');
        } catch (_e) {
          return '';
        }
      },
      capturePawsDataUrl: function () {
        if (window.__kuroReal3dBridge && typeof window.__kuroReal3dBridge.capturePawsDataUrl === 'function') {
          return window.__kuroReal3dBridge.capturePawsDataUrl();
        }
        if (activeMode === 'off' || !showPaws) return '';
        try {
          pawsRenderer.render(pawsScene, pawsCam);
          return pawsCanvas.toDataURL('image/png');
        } catch (_e) {
          return '';
        }
      }
    };
  }

  var instance = null;
  window.KuroTodoPeeker3D = {
    get: function () {
      if (!instance) instance = createEngine();
      return instance;
    }
  };
})();
