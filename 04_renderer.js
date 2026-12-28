// ============================================================
// MATRIX MATH & PURE WEBGL2 VOXEL RENDERER (ZERO CDN NEEDED!)
// ============================================================
function m4Identity() {
  const m = new Float32Array(16);
  m[0]=m[5]=m[10]=m[15]=1;
  return m;
}
function m4Perspective(out, fovDeg, aspect, near, far) {
  const f = 1 / Math.tan((fovDeg * Math.PI / 180) * 0.5);
  const nf = 1 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = (2 * far * near) * nf;
  return out;
}
function m4Mul(out, a, b) {
  const r = new Float32Array(16);
  for (let i=0;i<4;i++) {
    for (let j=0;j<4;j++) {
      r[j*4+i] = a[i]*b[j*4] + a[4+i]*b[j*4+1] + a[8+i]*b[j*4+2] + a[12+i]*b[j*4+3];
    }
  }
  out.set(r);
  return out;
}
function m4Translate(out, x, y, z) {
  out[12] += out[0]*x + out[4]*y + out[8]*z;
  out[13] += out[1]*x + out[5]*y + out[9]*z;
  out[14] += out[2]*x + out[6]*y + out[10]*z;
  out[15] += out[3]*x + out[7]*y + out[11]*z;
  return out;
}
function m4Scale(out, x, y, z) {
  for (let i=0;i<4;i++){ out[i]*=x; out[4+i]*=y; out[8+i]*=z; }
  return out;
}
function m4RotY(out, rad) {
  const s=Math.sin(rad), c=Math.cos(rad);
  const m = m4Identity();
  m[0]=c; m[2]=-s; m[8]=s; m[10]=c;
  return m4Mul(out, out, m);
}
function m4RotX(out, rad) {
  const s=Math.sin(rad), c=Math.cos(rad);
  const m = m4Identity();
  m[5]=c; m[6]=s; m[9]=-s; m[10]=c;
  return m4Mul(out, out, m);
}
function m4RotZ(out, rad) {
  const s=Math.sin(rad), c=Math.cos(rad);
  const m = m4Identity();
  m[0]=c; m[1]=s; m[4]=-s; m[5]=c;
  return m4Mul(out, out, m);
}
function m4LookCamera(out, ex, ey, ez, yaw, pitch) {
  // First-person camera: yaw=0 looks along -Z
  out.set(m4Identity());
  m4RotX(out, -pitch);
  m4RotY(out, -yaw);
  m4Translate(out, -ex, -ey, -ez);
  return out;
}
function projectPoint(vp, x, y, z, w, h) {
  const cx = vp[0]*x + vp[4]*y + vp[8]*z + vp[12];
  const cy = vp[1]*x + vp[5]*y + vp[9]*z + vp[13];
  const cw = vp[3]*x + vp[7]*y + vp[11]*z + vp[15];
  if (cw <= 0.1) return null;
  return { x: (cx/cw*0.5+0.5)*w, y: (1 - (cy/cw*0.5+0.5))*h, z: cw };
}

class GLRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    const opts = { antialias: false, alpha: false, powerPreference: 'high-performance', depth: true };
    this.gl = canvas.getContext('webgl2', opts) || canvas.getContext('webgl', opts);
    if (!this.gl) {
      alert('Thiết bị của bạn không hỗ trợ WebGL để chạy Phuoc Loc Craft!');
      return;
    }
    this.isWebGL2 = (typeof WebGL2RenderingContext !== 'undefined') && (this.gl instanceof WebGL2RenderingContext);
    this.proj = m4Identity();
    this.view = m4Identity();
    this.vp = m4Identity();
    this.initShaders();
    this.initAtlasTexture();
    this.initUnitMeshes();
    this.resize();
  }

  compile(type, src) {
    const gl = this.gl;
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error('Shader error:', gl.getShaderInfoLog(s));
    }
    return s;
  }
  link(vs, fs) {
    const gl = this.gl;
    const p = gl.createProgram();
    gl.attachShader(p, this.compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, this.compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(p));
    }
    return p;
  }

  initShaders() {
    // 1. Main Voxel Terrain Shader (AO + Dual Light + Wind + Animated Water + Lava + Fog + Specular)
    const vVox = `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      attribute vec3 aPos;
      attribute vec2 aUV;
      attribute float aSky;
      attribute float aBlk;
      attribute float aShade;
      attribute float aKind;
      uniform mat4 uVP;
      uniform float uTime;
      uniform float uWaveAmt;
      varying vec2 vUV;
      varying float vSky;
      varying float vBlk;
      varying float vShade;
      varying float vDist;
      varying float vKind;
      varying vec3 vWPos;
      uniform vec3 uCamPos;
      void main() {
        vec3 p = aPos;
        if (aKind > 0.5 && aKind < 1.5 && uWaveAmt > 0.01) {
          float sw = sin(uTime * 2.1 + p.x * 0.9 + p.z * 0.7) * 0.055 * uWaveAmt;
          float sw2 = cos(uTime * 1.7 + p.z * 1.1) * 0.04 * uWaveAmt;
          p.x += sw; p.z += sw2;
        } else if (aKind > 1.5 && aKind < 2.5) {
          float wp = sin(uTime * 2.4 + p.x * 1.1 + p.z * 0.9) * 0.045 * max(0.3, uWaveAmt);
          p.y += wp;
        }
        vWPos = p;
        vUV = aUV;
        vSky = aSky;
        vBlk = aBlk;
        vShade = aShade;
        vKind = aKind;
        vDist = length(p - uCamPos);
        gl_Position = uVP * vec4(p, 1.0);
      }
    `;
    const fVox = `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      varying vec2 vUV;
      varying float vSky;
      varying float vBlk;
      varying float vShade;
      varying float vDist;
      varying float vKind;
      varying vec3 vWPos;
      uniform sampler2D uAtlas;
      uniform vec3 uFogCol;
      uniform float uFogStart;
      uniform float uFogEnd;
      uniform float uDayBright;
      uniform vec3 uSkyTint;
      uniform float uTime;
      uniform float uAlpha;
      uniform vec3 uSunDir;
      uniform vec3 uCamPos;
      void main() {
        vec2 uv = vUV;
        if (vKind > 1.5 && vKind < 2.5) {
          uv.x += sin(uTime * 1.5 + vWPos.z * 0.8) * 0.002;
        } else if (vKind > 2.5) {
          uv.y += sin(uTime * 2.0 + vWPos.x) * 0.0018;
        }
        vec4 tex = texture2D(uAtlas, uv);
        if (tex.a < 0.28) discard;

        vec3 skyL = (vSky * uDayBright) * uSkyTint;
        float flick = 1.0 + sin(uTime * 6.5 + vWPos.x * 2.0 + vWPos.z) * 0.04;
        vec3 blkL = (vBlk * flick) * vec3(1.08, 0.72, 0.34);
        vec3 minAmb = vec3(0.065, 0.072, 0.095);
        vec3 light = max(max(skyL, blkL), minAmb);
        if (vKind > 2.5) light = vec3(1.25, 0.98, 0.78); // lava self-lit

        vec3 col = tex.rgb * vShade * light;
        float alpha = tex.a * uAlpha;

        if (vKind > 1.5 && vKind < 2.5) {
          // Animated water specular highlight + Fresnel-ish shimmer
          vec3 V = normalize(uCamPos - vWPos);
          float ripple = sin(vWPos.x * 3.1 + uTime * 2.2) * cos(vWPos.z * 2.7 - uTime * 1.8);
          vec3 N = normalize(vec3(ripple * 0.14, 1.0, ripple * 0.14));
          vec3 H = normalize(uSunDir + V);
          float spec = pow(max(dot(N, H), 0.0), 38.0) * uDayBright;
          col = mix(col, vec3(0.16, 0.44, 0.82), 0.18) + vec3(0.85, 0.94, 1.0) * spec * 0.65;
          alpha = 0.76;
        }

        // Subtle warm golden horizon boost at sunrise/sunset
        float fogT = clamp((vDist - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
        fogT = fogT * fogT * (3.0 - 2.0 * fogT);
        col = mix(col, uFogCol, fogT);
        gl_FragColor = vec4(col, alpha);
      }
    `;
    this.voxProg = this.link(vVox, fVox);
    const gl = this.gl;
    this.vLoc = {
      pos: gl.getAttribLocation(this.voxProg, 'aPos'),
      uv: gl.getAttribLocation(this.voxProg, 'aUV'),
      sky: gl.getAttribLocation(this.voxProg, 'aSky'),
      blk: gl.getAttribLocation(this.voxProg, 'aBlk'),
      shade: gl.getAttribLocation(this.voxProg, 'aShade'),
      kind: gl.getAttribLocation(this.voxProg, 'aKind'),
      uVP: gl.getUniformLocation(this.voxProg, 'uVP'),
      uTime: gl.getUniformLocation(this.voxProg, 'uTime'),
      uWaveAmt: gl.getUniformLocation(this.voxProg, 'uWaveAmt'),
      uAtlas: gl.getUniformLocation(this.voxProg, 'uAtlas'),
      uFogCol: gl.getUniformLocation(this.voxProg, 'uFogCol'),
      uFogStart: gl.getUniformLocation(this.voxProg, 'uFogStart'),
      uFogEnd: gl.getUniformLocation(this.voxProg, 'uFogEnd'),
      uDayBright: gl.getUniformLocation(this.voxProg, 'uDayBright'),
      uSkyTint: gl.getUniformLocation(this.voxProg, 'uSkyTint'),
      uAlpha: gl.getUniformLocation(this.voxProg, 'uAlpha'),
      uSunDir: gl.getUniformLocation(this.voxProg, 'uSunDir'),
      uCamPos: gl.getUniformLocation(this.voxProg, 'uCamPos'),
    };

    // 2. Simple Colored Box Shader (arm, mobs, clouds, friends, particles, sun/moon)
    const vCol = `
      attribute vec3 aPos;
      attribute vec3 aNorm;
      uniform mat4 uMVP;
      uniform vec3 uColor;
      uniform float uLight;
      uniform vec3 uTint;
      varying vec3 vCol;
      void main() {
        float dir = 0.72 + max(dot(aNorm, vec3(0.28, 0.88, 0.36)), 0.0) * 0.32;
        if (aNorm.y < -0.5) dir = 0.56;
        vCol = uColor * dir * uLight * uTint;
        gl_Position = uMVP * vec4(aPos, 1.0);
      }
    `;
    const fCol = `
      precision mediump float;
      varying vec3 vCol;
      uniform float uAlpha;
      void main() { gl_FragColor = vec4(vCol, uAlpha); }
    `;
    this.colProg = this.link(vCol, fCol);
    this.cLoc = {
      pos: gl.getAttribLocation(this.colProg, 'aPos'),
      norm: gl.getAttribLocation(this.colProg, 'aNorm'),
      uMVP: gl.getUniformLocation(this.colProg, 'uMVP'),
      uColor: gl.getUniformLocation(this.colProg, 'uColor'),
      uLight: gl.getUniformLocation(this.colProg, 'uLight'),
      uTint: gl.getUniformLocation(this.colProg, 'uTint'),
      uAlpha: gl.getUniformLocation(this.colProg, 'uAlpha'),
    };

    // 3. Textured Unit Cube (held blocks, cracks, dropped items)
    const vTex = `
      attribute vec3 aPos;
      attribute vec2 aUV;
      attribute float aShade;
      uniform mat4 uMVP;
      uniform vec2 uUVOff;
      uniform vec2 uUVScale;
      varying vec2 vUV;
      varying float vSh;
      void main() {
        vUV = uUVOff + aUV * uUVScale;
        vSh = aShade;
        gl_Position = uMVP * vec4(aPos, 1.0);
      }
    `;
    const fTex = `
      precision mediump float;
      varying vec2 vUV;
      varying float vSh;
      uniform sampler2D uAtlas;
      uniform float uLight;
      uniform float uAlpha;
      void main() {
        vec4 t = texture2D(uAtlas, vUV);
        if (t.a < 0.08) discard;
        gl_FragColor = vec4(t.rgb * vSh * uLight, t.a * uAlpha);
      }
    `;
    this.texProg = this.link(vTex, fTex);
    this.tLoc = {
      pos: gl.getAttribLocation(this.texProg, 'aPos'),
      uv: gl.getAttribLocation(this.texProg, 'aUV'),
      shade: gl.getAttribLocation(this.texProg, 'aShade'),
      uMVP: gl.getUniformLocation(this.texProg, 'uMVP'),
      uUVOff: gl.getUniformLocation(this.texProg, 'uUVOff'),
      uUVScale: gl.getUniformLocation(this.texProg, 'uUVScale'),
      uAtlas: gl.getUniformLocation(this.texProg, 'uAtlas'),
      uLight: gl.getUniformLocation(this.texProg, 'uLight'),
      uAlpha: gl.getUniformLocation(this.texProg, 'uAlpha'),
    };

    // 4. Sky Gradient Dome Shader
    const vSky = `
      attribute vec2 aQuad;
      varying vec2 vQ;
      void main() { vQ = aQuad; gl_Position = vec4(aQuad, 0.9999, 1.0); }
    `;
    const fSky = `
      precision mediump float;
      varying vec2 vQ;
      uniform vec3 uTop;
      uniform vec3 uBot;
      void main() {
        float t = clamp(vQ.y * 0.55 + 0.45, 0.0, 1.0);
        gl_FragColor = vec4(mix(uBot, uTop, pow(t, 0.72)), 1.0);
      }
    `;
    this.skyProg = this.link(vSky, fSky);
    this.sLoc = {
      quad: gl.getAttribLocation(this.skyProg, 'aQuad'),
      uTop: gl.getUniformLocation(this.skyProg, 'uTop'),
      uBot: gl.getUniformLocation(this.skyProg, 'uBot'),
    };
  }

  initAtlasTexture() {
    const gl = this.gl;
    this.atlasTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  initUnitMeshes() {
    const gl = this.gl;
    // Unit cube centered at origin [-0.5..0.5] with normals (6 floats/vert)
    const box = [];
    const pushF = (verts, n) => {
      for (const i of [0,1,2, 0,2,3]) {
        box.push(verts[i][0]-0.5, verts[i][1]-0.5, verts[i][2]-0.5, n[0], n[1], n[2]);
      }
    };
    for (const f of FACES) pushF(f.v, f.d);
    this.cubeVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeVBO);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(box), gl.STATIC_DRAW);
    this.cubeCount = 36;

    // Textured unit cube [0..1] (x,y,z, u,v, shade)
    const tbox = [];
    for (const f of FACES) {
      for (const i of [0,1,2, 0,2,3]) {
        tbox.push(f.v[i][0], f.v[i][1], f.v[i][2], f.uv[i][0], f.uv[i][1], f.sh);
      }
    }
    this.tcubeVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tcubeVBO);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tbox), gl.STATIC_DRAW);

    // Wireframe outline box [0..1]
    const e = [
      0,0,0, 1,0,0,  1,0,0, 1,0,1,  1,0,1, 0,0,1,  0,0,1, 0,0,0,
      0,1,0, 1,1,0,  1,1,0, 1,1,1,  1,1,1, 0,1,1,  0,1,1, 0,1,0,
      0,0,0, 0,1,0,  1,0,0, 1,1,0,  1,0,1, 1,1,1,  0,0,1, 0,1,1
    ];
    const lineData = [];
    for (let i=0;i<e.length;i+=3) lineData.push(e[i], e[i+1], e[i+2], 0,1,0);
    this.lineVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVBO);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lineData), gl.STATIC_DRAW);

    // Sky quad
    this.skyVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyVBO);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,-1, 1,1, -1,1]), gl.STATIC_DRAW);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, GFX.preset === 'fast' ? 1.0 : GFX.preset === 'high' ? 1.5 : 1.75);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  uploadChunkMesh(ch, data) {
    const gl = this.gl;
    if (ch.meshes) {
      if (ch.meshes.opBuf) gl.deleteBuffer(ch.meshes.opBuf);
      if (ch.meshes.cuBuf) gl.deleteBuffer(ch.meshes.cuBuf);
      if (ch.meshes.waBuf) gl.deleteBuffer(ch.meshes.waBuf);
    }
    const mk = (arr) => {
      if (!arr || !arr.length) return { buf:null, cnt:0 };
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      return { buf, cnt: arr.length / 9 };
    };
    const op = mk(data.opaque), cu = mk(data.cutout), wa = mk(data.water);
    ch.meshes = { opBuf:op.buf, opCnt:op.cnt, cuBuf:cu.buf, cuCnt:cu.cnt, waBuf:wa.buf, waCnt:wa.cnt };
    ch.dirty = false;
  }

  freeChunkMesh(ch) {
    if (!ch || !ch.meshes) return;
    const gl = this.gl;
    if (ch.meshes.opBuf) gl.deleteBuffer(ch.meshes.opBuf);
    if (ch.meshes.cuBuf) gl.deleteBuffer(ch.meshes.cuBuf);
    if (ch.meshes.waBuf) gl.deleteBuffer(ch.meshes.waBuf);
    ch.meshes = null;
  }

  drawVoxBatch(buf, cnt) {
    if (!buf || !cnt) return;
    const gl = this.gl, L = this.vLoc;
    this._setAttribs([L.pos, L.uv, L.sky, L.blk, L.shade, L.kind]);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const st = 9 * 4;
    gl.vertexAttribPointer(L.pos,   3, gl.FLOAT, false, st, 0);
    gl.vertexAttribPointer(L.uv,    2, gl.FLOAT, false, st, 12);
    gl.vertexAttribPointer(L.sky,   1, gl.FLOAT, false, st, 20);
    gl.vertexAttribPointer(L.blk,   1, gl.FLOAT, false, st, 24);
    gl.vertexAttribPointer(L.shade, 1, gl.FLOAT, false, st, 28);
    gl.vertexAttribPointer(L.kind,  1, gl.FLOAT, false, st, 32);
    gl.drawArrays(gl.TRIANGLES, 0, cnt);
  }

  _setAttribs(enabledLocs) {
    const gl = this.gl;
    const maxA = this._maxAttribs || (this._maxAttribs = Math.min(16, gl.getParameter(gl.MAX_VERTEX_ATTRIBS)));
    const keep = new Set(enabledLocs.filter(x => x >= 0));
    for (let i = 0; i < 8 && i < maxA; i++) {
      if (keep.has(i)) gl.enableVertexAttribArray(i);
      else gl.disableVertexAttribArray(i);
    }
  }

  useBoxShader() {
    const gl = this.gl, L = this.cLoc;
    gl.useProgram(this.colProg);
    this._setAttribs([L.pos, L.norm]);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeVBO);
    gl.vertexAttribPointer(L.pos,  3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(L.norm, 3, gl.FLOAT, false, 24, 12);
  }

  drawBox(mvp, color, light=1.0, alpha=1.0, tint=[1,1,1]) {
    const gl = this.gl, L = this.cLoc;
    gl.uniformMatrix4fv(L.uMVP, false, mvp);
    gl.uniform3f(L.uColor, color[0], color[1], color[2]);
    gl.uniform1f(L.uLight, light);
    gl.uniform3f(L.uTint, tint[0], tint[1], tint[2]);
    gl.uniform1f(L.uAlpha, alpha);
    gl.drawArrays(gl.TRIANGLES, 0, 36);
  }

  drawTexCube(mvp, tid, light=1.0, alpha=1.0) {
    const gl = this.gl, L = this.tLoc;
    gl.useProgram(this.texProg);
    this._setAttribs([L.pos, L.uv, L.shade]);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tcubeVBO);
    gl.vertexAttribPointer(L.pos,   3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(L.uv,    2, gl.FLOAT, false, 24, 12);
    gl.vertexAttribPointer(L.shade, 1, gl.FLOAT, false, 24, 20);
    const s = 1 / ATLAS_GRID;
    const ox = (tid % ATLAS_GRID) * s + 0.001, oy = Math.floor(tid / ATLAS_GRID) * s + 0.001;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.uniform1i(L.uAtlas, 0);
    gl.uniformMatrix4fv(L.uMVP, false, mvp);
    gl.uniform2f(L.uUVOff, ox, oy);
    gl.uniform2f(L.uUVScale, s - 0.002, s - 0.002);
    gl.uniform1f(L.uLight, light);
    gl.uniform1f(L.uAlpha, alpha);
    gl.drawArrays(gl.TRIANGLES, 0, 36);
  }

  renderFrame(state, timeSec) {
    const gl = this.gl;
    if (!gl) return;
    this.resize();
    const aspect = this.canvas.width / Math.max(1, this.canvas.height);

    // Day/Night sky cycle (0..1, 0.25=noon, 0.5=sunset, 0.75=midnight, 0.0=sunrise)
    const dn = state.dayTime;
    const sunAngle = dn * Math.PI * 2;
    const sunH = Math.sin(sunAngle); // +1 noon, -1 midnight
    const dayBright = Math.max(0.18, Math.min(1.0, sunH * 1.45 + 0.38));
    const sunsetAmt = Math.max(0, 1 - Math.abs(sunH) * 3.8);

    const skyTop = [
      0.03 + 0.30 * dayBright + 0.16 * sunsetAmt,
      0.04 + 0.58 * dayBright + 0.02 * sunsetAmt,
      0.10 + 0.90 * dayBright - 0.14 * sunsetAmt,
    ];
    let fogCol = [
      0.05 + 0.60 * dayBright + 0.30 * sunsetAmt,
      0.06 + 0.72 * dayBright + 0.08 * sunsetAmt,
      0.14 + 0.86 * dayBright - 0.18 * sunsetAmt,
    ];
    const skyTint = [
      1.0 + sunsetAmt * 0.14,
      0.94 + dayBright * 0.06 - sunsetAmt * 0.10,
      0.88 + dayBright * 0.12 - sunsetAmt * 0.28,
    ];
    if (state.inWater) fogCol = [0.08, 0.28, 0.56];
    if (state.inLava)  fogCol = [0.75, 0.22, 0.05];

    const sunDir = [Math.cos(sunAngle), Math.max(0.05, sunH), 0.22];
    const sLen = Math.hypot(sunDir[0], sunDir[1], sunDir[2]);
    sunDir[0]/=sLen; sunDir[1]/=sLen; sunDir[2]/=sLen;

    gl.clearColor(fogCol[0], fogCol[1], fogCol[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 1. Sky dome gradient
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.skyProg);
    this._setAttribs([this.sLoc.quad]);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyVBO);
    gl.vertexAttribPointer(this.sLoc.quad, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3f(this.sLoc.uTop, state.inWater?0.05:skyTop[0], state.inWater?0.24:skyTop[1], state.inWater?0.52:skyTop[2]);
    gl.uniform3f(this.sLoc.uBot, fogCol[0], fogCol[1], fogCol[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Camera matrices
    const cam = state.cam;
    m4Perspective(this.proj, GFX.fov, aspect, 0.08, 220);
    m4LookCamera(this.view, cam.x, cam.y, cam.z, cam.yaw, cam.pitch);
    this.vp.set(this.proj);
    m4Mul(this.vp, this.vp, this.view);

    // 2. Sun, Moon, Stars & Moving 3D Blocky Clouds
    this.useBoxShader();
    const skyView = m4Identity();
    m4RotX(skyView, -cam.pitch);
    m4RotY(skyView, -cam.yaw);
    const skyVP = m4Identity();
    skyVP.set(this.proj);
    m4Mul(skyVP, skyVP, skyView);

    // Sun cube
    {
      const m = new Float32Array(skyVP);
      const sd = 85;
      m4Translate(m, Math.cos(sunAngle)*sd, Math.sin(sunAngle)*sd, 12);
      m4Scale(m, 9.5, 9.5, 9.5);
      this.drawBox(m, [1.0, 0.96, 0.62], 1.15, 1.0);
    }
    // Moon cube
    {
      const m = new Float32Array(skyVP);
      const sd = 85;
      m4Translate(m, -Math.cos(sunAngle)*sd, -Math.sin(sunAngle)*sd, -12);
      m4Scale(m, 7.0, 7.0, 7.0);
      this.drawBox(m, [0.85, 0.90, 1.0], 1.0, 1.0);
    }
    // Night Stars
    if (dayBright < 0.55) {
      const sa = Math.min(1, (0.55 - dayBright) * 2.5);
      for (let i=0; i<32; i++) {
        const th = tHash(i,1,333) * Math.PI * 2;
        const ph = 0.25 + tHash(i,2,333) * 1.1;
        const sx = Math.cos(th)*Math.cos(ph)*90, sy = Math.sin(ph)*90, sz = Math.sin(th)*Math.cos(ph)*90;
        const m = new Float32Array(skyVP);
        m4Translate(m, sx, sy, sz);
        const tw = 0.45 + 0.3 * Math.sin(timeSec*2.5 + i);
        m4Scale(m, tw, tw, tw);
        this.drawBox(m, [1,1,0.95], 1.0, sa);
      }
    }

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    // 3. Moving 3D Blocky Clouds (high overhead)
    if (GFX.preset !== 'fast' && !state.inWater) {
      const cloudY = CHUNK_H + 14;
      const drift = timeSec * 1.4;
      const baseCx = Math.floor((cam.x + drift) / 16) * 16;
      const baseCz = Math.floor(cam.z / 16) * 16;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const cCol = [0.95 * dayBright + 0.08 + sunsetAmt*0.18, 0.96 * dayBright + 0.07, 0.99 * dayBright + 0.08 - sunsetAmt*0.14];
      for (let dz=-64; dz<=64; dz+=16) {
        for (let dx=-64; dx<=64; dx+=16) {
          const cx = baseCx + dx, cz = baseCz + dz;
          if (tHash(cx/16, cz/16, 888) > 0.44) continue;
          const m = new Float32Array(this.vp);
          m4Translate(m, cx - (drift % 16), cloudY, cz);
          m4Scale(m, 14, 2.2, 10 + (tHash(cx,cz,77)>0.5?6:0));
          this.drawBox(m, cCol, 1.0, 0.72);
        }
      }
      gl.disable(gl.BLEND);
    }

    // 4. Voxel Chunks (Opaque pass)
    const fogEnd = Math.max(40, state.renderDist * CHUNK_W * 0.96);
    const fogStart = state.inWater ? 4 : state.inLava ? 2 : fogEnd * 0.56;
    gl.useProgram(this.voxProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.uniform1i(this.vLoc.uAtlas, 0);
    gl.uniformMatrix4fv(this.vLoc.uVP, false, this.vp);
    gl.uniform1f(this.vLoc.uTime, timeSec);
    gl.uniform1f(this.vLoc.uWaveAmt, GFX.preset === 'ultra' ? 1.0 : GFX.preset === 'high' ? 0.5 : 0.0);
    gl.uniform3f(this.vLoc.uFogCol, fogCol[0], fogCol[1], fogCol[2]);
    gl.uniform1f(this.vLoc.uFogStart, fogStart);
    gl.uniform1f(this.vLoc.uFogEnd, state.inWater ? 26 : fogEnd);
    gl.uniform1f(this.vLoc.uDayBright, dayBright);
    gl.uniform3f(this.vLoc.uSkyTint, skyTint[0], skyTint[1], skyTint[2]);
    gl.uniform3f(this.vLoc.uSunDir, sunDir[0], sunDir[1], sunDir[2]);
    gl.uniform3f(this.vLoc.uCamPos, cam.x, cam.y, cam.z);
    gl.uniform1f(this.vLoc.uAlpha, 1.0);

    for (const ch of state.world.chunks.values()) {
      if (ch.meshes && ch.meshes.opBuf) this.drawVoxBatch(ch.meshes.opBuf, ch.meshes.opCnt);
    }
    // Cutout / foliage / flowers / torches / glass pass (no cull for double-sided cross quads)
    gl.disable(gl.CULL_FACE);
    for (const ch of state.world.chunks.values()) {
      if (ch.meshes && ch.meshes.cuBuf) this.drawVoxBatch(ch.meshes.cuBuf, ch.meshes.cuCnt);
    }

    // 5. Entities (Mobs, Multiplayer Friends, Dropped Items, Particles)
    gl.enable(gl.CULL_FACE);
    this.useBoxShader();
    for (const mob of state.mobs) this.drawMob(mob, dayBright, timeSec);
    for (const peer of state.peers.values()) this.drawRemotePlayer(peer, dayBright, timeSec);
    for (const p of state.particles) {
      const m = new Float32Array(this.vp);
      m4Translate(m, p.x, p.y, p.z);
      m4Scale(m, p.s, p.s, p.s);
      this.drawBox(m, p.c, p.lit ? 1.2 : Math.max(0.35, dayBright), Math.min(1, p.life));
    }
    // 3rd person local player avatar
    if (state.camMode > 0) {
      this.drawRemotePlayer({
        x: state.player.x, y: state.player.y, z: state.player.z,
        yaw: state.player.yaw, pitch: state.player.pitch,
        swing: state.swing, walk: state.walkPhase,
        armor: state.armor, held: state.getHeldItem(), name: ''
      }, dayBright, timeSec);
    }
    // Dropped rotating items
    for (const dr of state.drops) {
      const bob = Math.sin(timeSec * 3.5 + dr.phase) * 0.08;
      const m = new Float32Array(this.vp);
      m4Translate(m, dr.x, dr.y + 0.22 + bob, dr.z);
      m4RotY(m, timeSec * 2.1 + dr.phase);
      m4Scale(m, 0.26, 0.26, 0.26);
      m4Translate(m, -0.5, -0.5, -0.5);
      if (dr.id < 1000 && BLOCK_DEF[dr.id]) {
        this.drawTexCube(m, BLOCK_DEF[dr.id].top, Math.max(0.45, dayBright), 1.0);
      } else {
        this.useBoxShader();
        const colHex = (ITEM_DEF[dr.id]?.color || '#ffdf44');
        this.drawBox(m, hexToRGB01(colHex), Math.max(0.5, dayBright), 1.0);
      }
    }

    // 6. Water Translucent Pass
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.useProgram(this.voxProg);
    gl.uniform1f(this.vLoc.uAlpha, 0.78);
    gl.disable(gl.CULL_FACE);
    for (const ch of state.world.chunks.values()) {
      if (ch.meshes && ch.meshes.waBuf) this.drawVoxBatch(ch.meshes.waBuf, ch.meshes.waCnt);
    }
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);

    // 7. Targeted Block Outline & Progressive Break Crack Overlay (0..9)
    if (state.hit && state.mode === 'play') {
      const h = state.hit;
      // Wireframe outline
      this.useBoxShader();
      this._setAttribs([this.cLoc.pos, this.cLoc.norm]);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVBO);
      gl.vertexAttribPointer(this.cLoc.pos, 3, gl.FLOAT, false, 24, 0);
      gl.vertexAttribPointer(this.cLoc.norm, 3, gl.FLOAT, false, 24, 12);
      const m = new Float32Array(this.vp);
      m4Translate(m, h.x - 0.004, h.y - 0.004, h.z - 0.004);
      m4Scale(m, 1.008, 1.008, 1.008);
      gl.uniformMatrix4fv(this.cLoc.uMVP, false, m);
      gl.uniform3f(this.cLoc.uColor, 0.08, 0.08, 0.08);
      gl.uniform1f(this.cLoc.uLight, 1.0);
      gl.uniform3f(this.cLoc.uTint, 1,1,1);
      gl.uniform1f(this.cLoc.uAlpha, 0.72);
      gl.drawArrays(gl.LINES, 0, 24);

      // Fracture cracks overlay while holding 1.5s!
      if (state.mineProg > 0.02) {
        const stage = Math.min(9, Math.floor(state.mineProg * 10));
        const cm = new Float32Array(this.vp);
        m4Translate(cm, h.x - 0.008, h.y - 0.008, h.z - 0.008);
        m4Scale(cm, 1.016, 1.016, 1.016);
        this.drawTexCube(cm, T.CRACK0 + stage, 1.0, 0.92);
      }
    }
    gl.disable(gl.BLEND);

    // 8. FIRST-PERSON RIGHT ARM (EXACTLY MATCHING IMAGE 1!)
    if (state.camMode === 0 && state.mode === 'play') {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      this.drawFirstPersonArm(aspect, state, dayBright, timeSec);
    }
  }

  drawFirstPersonArm(aspect, state, dayBright, timeSec) {
    const pMat = m4Identity();
    m4Perspective(pMat, 68, aspect, 0.05, 10);
    const held = state.getHeldItem();
    const sw = state.swing; // 0..1 swing animation
    const swSin = Math.sin(sw * Math.PI);
    const bobX = Math.cos(state.walkPhase) * 0.022 * state.moveAmt;
    const bobY = Math.abs(Math.sin(state.walkPhase)) * 0.028 * state.moveAmt;
    const [sl, bl] = state.world.getLight(state.player.x, state.player.y+1.4, state.player.z);
    const armLit = Math.max(0.28, (sl/15)*dayBright, (bl/15)*1.05);

    this.useBoxShader();
    if (!held || !held.id) {
      // Bare arm matching Image 1: warm skin forearm + dark black cuff at bottom-right!
      const m = new Float32Array(pMat);
      m4Translate(m, 0.62 + bobX - swSin*0.24, -0.56 - bobY + swSin*0.18, -0.82 - swSin*0.22);
      m4RotZ(m, 0.34 + swSin*0.42);
      m4RotX(m, -0.62 - swSin*0.85);
      m4RotY(m, -0.22);
      // Forearm skin
      const skin = new Float32Array(m);
      m4Scale(skin, 0.28, 0.28, 0.72);
      this.drawBox(skin, [0.92, 0.78, 0.65], armLit);
      // Black sleeve cuff at base (exact look of Image 1!)
      const cuff = new Float32Array(m);
      m4Translate(cuff, 0, 0, 0.28);
      m4Scale(cuff, 0.30, 0.30, 0.24);
      this.drawBox(cuff, [0.14, 0.14, 0.16], armLit);
    } else if (held.id < 1000 && BLOCK_DEF[held.id] && !BLOCK_DEF[held.id].cross) {
      // Held miniature 3D textured voxel block + arm wrist below
      const bd = BLOCK_DEF[held.id];
      const m = new Float32Array(pMat);
      m4Translate(m, 0.64 + bobX - swSin*0.28, -0.44 - bobY + swSin*0.15, -0.92 - swSin*0.18);
      m4RotY(m, -0.58 - swSin*0.35);
      m4RotX(m, 0.22 - swSin*0.65);
      // wrist
      const wm = new Float32Array(m);
      m4Translate(wm, 0.12, -0.22, 0.20);
      m4Scale(wm, 0.20, 0.22, 0.40);
      this.drawBox(wm, [0.92, 0.78, 0.65], armLit);
      // block
      const bm = new Float32Array(m);
      m4Scale(bm, 0.38, 0.38, 0.38);
      m4Translate(bm, -0.5, -0.5, -0.5);
      this.drawTexCube(bm, bd.front !== undefined ? bd.front : bd.top, armLit, 1.0);
    } else {
      // Held tool / sword / pickaxe / torch / food with arm!
      const it = getMeta(held.id);
      const col = hexToRGB01(it?.color || '#d6b47c');
      const m = new Float32Array(pMat);
      m4Translate(m, 0.62 + bobX - swSin*0.26, -0.46 - bobY + swSin*0.14, -0.84 - swSin*0.22);
      m4RotZ(m, 0.20 + swSin*0.35);
      m4RotX(m, -0.30 - swSin*1.05);
      m4RotY(m, -0.32);
      // Arm
      const am = new Float32Array(m);
      m4Translate(am, 0.08, -0.18, 0.18);
      m4Scale(am, 0.24, 0.24, 0.56);
      this.drawBox(am, [0.92, 0.78, 0.65], armLit);
      // Handle
      const hm = new Float32Array(m);
      m4Translate(hm, 0, 0.14, -0.05);
      m4RotX(hm, 0.45);
      m4Scale(hm, 0.055, 0.46, 0.055);
      this.drawBox(hm, [0.54, 0.36, 0.20], armLit);
      // Tool head / blade
      const hd = new Float32Array(m);
      m4Translate(hd, 0, 0.34, -0.16);
      m4RotX(hd, 0.45);
      if (it && it.kind === 'sword') m4Scale(hd, 0.07, 0.44, 0.11);
      else if (it && it.kind === 'pickaxe') m4Scale(hd, 0.07, 0.10, 0.38);
      else m4Scale(hd, 0.18, 0.18, 0.18);
      this.drawBox(hd, held.id === B.TORCH ? [1.0, 0.85, 0.25] : col, held.id === B.TORCH ? 1.4 : armLit);
    }
  }

  drawLimb(x,y,z, sx,sy,sz, yaw, swing, col, lit, tint=[1,1,1]) {
    const m = new Float32Array(this.vp);
    m4Translate(m, x, y, z);
    m4RotY(m, yaw);
    m4RotX(m, swing);
    m4Translate(m, 0, -sy*0.5, 0);
    m4Scale(m, sx, sy, sz);
    this.drawBox(m, col, lit, 1.0, tint);
  }

  drawMob(mob, dayBright, timeSec) {
    const lit = Math.max(0.28, mob.hostile ? 0.65 * Math.max(0.4, dayBright) : dayBright);
    const tint = mob.hurt > 0 ? [1.8, 0.45, 0.45] : (mob.fuse > 0 && Math.floor(timeSec*14)%2===0 ? [2.0,2.0,2.0] : [1,1,1]);
    const sw = Math.sin(mob.walk) * 0.5 * mob.spdRatio;
    const x = mob.x, y = mob.y, z = mob.z, yaw = mob.yaw;
    const part = (ox,oy,oz, sx,sy,sz, col, rotX=0) => {
      const m = new Float32Array(this.vp);
      m4Translate(m, x, y, z);
      m4RotY(m, yaw);
      m4Translate(m, ox, oy, oz);
      if (rotX) m4RotX(m, rotX);
      m4Scale(m, sx, sy, sz);
      this.drawBox(m, col, lit, 1.0, tint);
    };
    const leg = (ox,oz,lh,lw,col,a) => {
      const m = new Float32Array(this.vp);
      m4Translate(m, x, y, z);
      m4RotY(m, yaw);
      m4Translate(m, ox, lh, oz);
      m4RotX(m, a);
      m4Translate(m, 0, -lh*0.5, 0);
      m4Scale(m, lw, lh, lw);
      this.drawBox(m, col, lit, 1.0, tint);
    };

    if (mob.type === 'pig') {
      part(0,0.62,0, 0.62,0.52,0.92, [0.94,0.62,0.64]);
      part(0,0.74,0.56, 0.48,0.44,0.44, [0.96,0.66,0.68]);
      part(0,0.68,0.80, 0.22,0.16,0.10, [0.90,0.50,0.56]);
      leg(-0.2,0.28,0.36,0.18,[0.92,0.58,0.60],sw); leg(0.2,0.28,0.36,0.18,[0.92,0.58,0.60],-sw);
      leg(-0.2,-0.28,0.36,0.18,[0.92,0.58,0.60],-sw); leg(0.2,-0.28,0.36,0.18,[0.92,0.58,0.60],sw);
    } else if (mob.type === 'cow') {
      part(0,0.86,0, 0.72,0.68,1.05, [0.36,0.25,0.18]);
      part(0.16,0.92,0.1, 0.42,0.36,0.36, [0.9,0.88,0.85]);
      part(0,1.05,0.64, 0.48,0.48,0.44, [0.32,0.22,0.16]);
      leg(-0.24,0.34,0.54,0.20,[0.30,0.20,0.15],sw); leg(0.24,0.34,0.54,0.20,[0.30,0.20,0.15],-sw);
      leg(-0.24,-0.34,0.54,0.20,[0.30,0.20,0.15],-sw); leg(0.24,-0.34,0.54,0.20,[0.30,0.20,0.15],sw);
    } else if (mob.type === 'sheep') {
      part(0,0.80,0, 0.74,0.66,0.96, [0.94,0.94,0.92]);
      part(0,0.96,0.60, 0.42,0.40,0.46, [0.85,0.75,0.68]);
      leg(-0.22,0.3,0.48,0.18,[0.82,0.72,0.65],sw); leg(0.22,0.3,0.48,0.18,[0.82,0.72,0.65],-sw);
      leg(-0.22,-0.3,0.48,0.18,[0.82,0.72,0.65],-sw); leg(0.22,-0.3,0.48,0.18,[0.82,0.72,0.65],sw);
    } else if (mob.type === 'chicken') {
      part(0,0.42,0, 0.36,0.34,0.44, [0.96,0.96,0.94]);
      part(0,0.62,0.22, 0.24,0.26,0.22, [0.96,0.96,0.94]);
      part(0,0.58,0.36, 0.14,0.08,0.12, [0.96,0.78,0.18]);
      leg(-0.09,0,0.24,0.07,[0.96,0.76,0.18],sw); leg(0.09,0,0.24,0.07,[0.96,0.76,0.18],-sw);
    } else if (mob.type === 'zombie') {
      part(0,1.06,0, 0.50,0.72,0.28, [0.16,0.52,0.56]);
      part(0,1.66,0, 0.48,0.48,0.48, [0.34,0.56,0.26]);
      part(-0.38,1.26,0.24, 0.22,0.22,0.62, [0.34,0.56,0.26]);
      part(0.38,1.26,0.24, 0.22,0.22,0.62, [0.34,0.56,0.26]);
      leg(-0.14,0,0.70,0.22,[0.24,0.26,0.54],sw); leg(0.14,0,0.70,0.22,[0.24,0.26,0.54],-sw);
    } else if (mob.type === 'skeleton') {
      part(0,1.06,0, 0.46,0.68,0.22, [0.84,0.84,0.82]);
      part(0,1.64,0, 0.46,0.46,0.46, [0.88,0.88,0.84]);
      part(-0.34,1.24,0.24, 0.12,0.12,0.62, [0.86,0.86,0.82]);
      part(0.34,1.24,0.24, 0.12,0.12,0.62, [0.86,0.86,0.82]);
      leg(-0.14,0,0.72,0.12,[0.82,0.82,0.80],sw); leg(0.14,0,0.72,0.12,[0.82,0.82,0.80],-sw);
    } else if (mob.type === 'creeper') {
      const puff = mob.fuse > 0 ? 1 + mob.fuse * 0.2 : 1;
      part(0,0.92,0, 0.48*puff,0.78*puff,0.28*puff, [0.22,0.72,0.24]);
      part(0,1.52,0, 0.48*puff,0.48*puff,0.48*puff, [0.26,0.78,0.28]);
      part(0,1.52,0.25*puff, 0.12,0.14,0.04, [0.08,0.08,0.08]);
      leg(-0.14,0.14,0.48,0.22,[0.20,0.64,0.22],sw); leg(0.14,0.14,0.48,0.22,[0.20,0.64,0.22],-sw);
      leg(-0.14,-0.14,0.48,0.22,[0.20,0.64,0.22],-sw); leg(0.14,-0.14,0.48,0.22,[0.20,0.64,0.22],sw);
    } else if (mob.type === 'spider') {
      part(0,0.34,0, 0.56,0.34,0.72, [0.16,0.14,0.16]);
      part(0,0.36,0.46, 0.40,0.30,0.34, [0.20,0.16,0.18]);
      part(0,0.40,0.64, 0.28,0.08,0.04, [0.95,0.15,0.15]); // red eyes
      for (const s of [-1,1]) for (const oz of [-0.22,0,0.22]) {
        part(s*0.48, 0.24, oz, 0.42, 0.09, 0.09, [0.12,0.11,0.12], sw*s*0.4);
      }
    }
  }

  drawRemotePlayer(p, dayBright, timeSec) {
    const lit = Math.max(0.35, dayBright);
    const sw = Math.sin(p.walk || 0) * 0.45;
    const armSw = (p.swing || 0) * 1.1;
    const part = (ox,oy,oz, sx,sy,sz, col, rotX=0) => {
      const m = new Float32Array(this.vp);
      m4Translate(m, p.x, p.y, p.z);
      m4RotY(m, p.yaw);
      m4Translate(m, ox, oy, oz);
      if (rotX) m4RotX(m, rotX);
      m4Scale(m, sx, sy, sz);
      this.drawBox(m, col, lit);
    };
    const bodyCol = p.armor?.[1] ? hexToRGB01(getMeta(p.armor[1].id)?.color||'#222') : [0.14,0.14,0.16];
    const legCol  = p.armor?.[2] ? hexToRGB01(getMeta(p.armor[2].id)?.color||'#223') : [0.18,0.22,0.38];
    const helmCol = p.armor?.[0] ? hexToRGB01(getMeta(p.armor[0].id)?.color||'#aaa') : null;
    const skinCol = [0.89, 0.73, 0.59];
    const hairCol = [0.11, 0.10, 0.10];
    const frameCol = [0.08, 0.08, 0.09];
    // Torso, head, arms, legs
    part(0,1.06,0, 0.50,0.72,0.26, bodyCol);
    part(0,1.66,0, 0.48,0.48,0.48, skinCol);
    if (helmCol) {
      part(0,1.76,0, 0.52,0.30,0.52, helmCol);
    } else {
      // Messy black hair + front bangs + sideburns matching photo
      part(0,1.86,0.01, 0.51,0.14,0.51, hairCol);
      part(0,1.70,0.23, 0.50,0.24,0.06, hairCol);       // back hair
      part(-0.24,1.74,0.02, 0.05,0.22,0.46, hairCol);   // left side
      part( 0.24,1.74,0.02, 0.05,0.22,0.46, hairCol);   // right side
      // Textured bangs across forehead
      part(-0.16,1.79,-0.242, 0.16,0.07,0.03, hairCol);
      part( 0.02,1.80,-0.244, 0.18,0.08,0.03, hairCol);
      part( 0.17,1.78,-0.242, 0.14,0.07,0.03, hairCol);
    }
    // Face on front (-Z): eyebrows, black rounded-square glasses, dark eyes, mole, wide toothy smile
    const fz = -0.248;
    // Eyebrows
    part(-0.115,1.735,fz, 0.11,0.024,0.014, [0.13,0.11,0.10]);
    part( 0.115,1.735,fz, 0.11,0.024,0.014, [0.13,0.11,0.10]);
    // Glasses frames (left & right rims + bridge + tiny silver corner dots + side temples)
    part(-0.115,1.705,fz-0.004, 0.155,0.022,0.018, frameCol); // L top
    part(-0.115,1.605,fz-0.004, 0.155,0.020,0.018, frameCol); // L bottom
    part(-0.185,1.655,fz-0.004, 0.020,0.115,0.018, frameCol); // L outer
    part(-0.045,1.655,fz-0.004, 0.020,0.115,0.018, frameCol); // L inner
    part( 0.115,1.705,fz-0.004, 0.155,0.022,0.018, frameCol); // R top
    part( 0.115,1.605,fz-0.004, 0.155,0.020,0.018, frameCol); // R bottom
    part( 0.045,1.655,fz-0.004, 0.020,0.115,0.018, frameCol); // R inner
    part( 0.185,1.655,fz-0.004, 0.020,0.115,0.018, frameCol); // R outer
    part( 0.0,  1.682,fz-0.005, 0.080,0.022,0.018, frameCol); // nose bridge
    part(-0.175,1.703,fz-0.010, 0.022,0.014,0.012, [0.92,0.92,0.95]); // L corner dot
    part( 0.175,1.703,fz-0.010, 0.022,0.014,0.012, [0.92,0.92,0.95]); // R corner dot
    part(-0.246,1.685,-0.12, 0.016,0.020,0.25, frameCol); // L temple
    part( 0.246,1.685,-0.12, 0.016,0.020,0.25, frameCol); // R temple
    // Eyes behind glasses (whites + dark pupils)
    part(-0.115,1.655,fz+0.002, 0.105,0.065,0.012, [0.95,0.95,0.96]);
    part( 0.115,1.655,fz+0.002, 0.105,0.065,0.012, [0.95,0.95,0.96]);
    part(-0.110,1.655,fz-0.002, 0.056,0.052,0.012, [0.12,0.09,0.08]);
    part( 0.110,1.655,fz-0.002, 0.056,0.052,0.012, [0.12,0.09,0.08]);
    // Nose subtle shading
    part(0.0,1.595,fz, 0.055,0.042,0.018, [0.80,0.62,0.48]);
    // Small mole on right cheek
    part(-0.145,1.545,fz-0.002, 0.018,0.018,0.014, [0.22,0.14,0.10]);
    // Wide cheerful toothy smile (lips + bright white teeth)
    part(0.0,1.522,fz-0.002, 0.215,0.072,0.014, [0.76,0.44,0.44]); // lip border
    part(0.0,1.522,fz-0.005, 0.180,0.044,0.014, [0.97,0.96,0.91]); // teeth
    part(0.0,1.522,fz-0.007, 0.175,0.008,0.012, [0.45,0.28,0.26]); // subtle tooth line
    part(-0.36,1.06,0, 0.22,0.68,0.22, skinCol, sw);
    part(0.36,1.06,0, 0.22,0.68,0.22, skinCol, -sw - armSw);
    part(-0.14,0.36,0, 0.22,0.72,0.22, legCol, -sw);
    part(0.14,0.36,0, 0.22,0.72,0.22, legCol, sw);
  }
}

function hexToRGB01(hex) {
  const h = (hex || '#ffffff').replace('#','');
  const n = parseInt(h.length===3 ? h[0]+h[0]+h[1]+h[1]+h[2]+h[2] : h, 16);
  return [((n>>16)&255)/255, ((n>>8)&255)/255, (n&255)/255];
}
