// ============================================================
// PROCEDURAL WEB AUDIO SYNTHESIZER (ZERO EXTERNAL FILES)
// ============================================================
const SFX = {
  ctx: null, enabled: true,
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(()=>{});
  },
  noise(dur, freq, type='bandpass', vol=0.14, pitchEnd=null) {
    if (!this.enabled || !this.ctx) return;
    try {
      const sr = this.ctx.sampleRate, len = Math.max(1, Math.floor(sr * dur));
      const buf = this.ctx.createBuffer(1, len, sr);
      const d = buf.getChannelData(0);
      for (let i=0;i<len;i++) d[i] = (Math.random()*2 - 1) * Math.pow(1 - i/len, 1.5);
      const src = this.ctx.createBufferSource(); src.buffer = buf;
      const flt = this.ctx.createBiquadFilter(); flt.type = type;
      flt.frequency.setValueAtTime(freq, this.ctx.currentTime);
      if (pitchEnd) flt.frequency.exponentialRampToValueAtTime(Math.max(40, pitchEnd), this.ctx.currentTime + dur);
      flt.Q.value = 1.6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      src.connect(flt); flt.connect(gain); gain.connect(this.ctx.destination);
      src.start();
    } catch(e){}
  },
  tone(freq, endFreq, dur, type='triangle', vol=0.12) {
    if (!this.enabled || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator(); osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain); gain.connect(this.ctx.destination);
      osc.start(t); osc.stop(t + dur);
    } catch(e){}
  },
  step(mat='grass') {
    if (mat === 'stone') this.noise(0.06, 650, 'bandpass', 0.08, 320);
    else if (mat === 'wood') this.noise(0.07, 420, 'bandpass', 0.09, 220);
    else if (mat === 'sand') this.noise(0.08, 1200, 'highpass', 0.06, 700);
    else this.noise(0.06, 520, 'lowpass', 0.07, 260);
  },
  hit() { this.noise(0.055, 820, 'bandpass', 0.09, 380); },
  breakBlock(mat='stone') {
    this.noise(0.16, mat==='wood'?480:mat==='grass'?750:960, 'bandpass', 0.18, 220);
    this.tone(mat==='stone'?180:240, 80, 0.11, 'square', 0.05);
  },
  place() { this.tone(175, 95, 0.08, 'triangle', 0.12); this.noise(0.07, 580, 'lowpass', 0.10, 260); },
  pickup() { this.tone(560, 1080, 0.09, 'sine', 0.08); },
  eat() { this.noise(0.11, 1400, 'bandpass', 0.11, 600); },
  hurt() { this.tone(200, 75, 0.16, 'sawtooth', 0.12); this.noise(0.12, 420, 'lowpass', 0.14); },
  splash() { this.noise(0.24, 900, 'bandpass', 0.13, 350); },
  explode() { this.noise(0.58, 340, 'lowpass', 0.28, 55); this.tone(120, 28, 0.45, 'sawtooth', 0.14); },
  click() { this.tone(680, 460, 0.04, 'square', 0.04); },
  craft() { this.tone(440, 880, 0.12, 'triangle', 0.08); }
};

// ============================================================
// SEEDED NOISE & INFINITE WORLD GENERATION
// ============================================================
function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i=0;i<s.length;i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
class WorldRNG {
  constructor(seed) {
    this.seed = (typeof seed === 'number' ? seed : hashStr(String(seed || '2026'))) >>> 0;
  }
  hash2(x, z) {
    let n = Math.imul(x|0, 374761393) + Math.imul(z|0, 668265263) + Math.imul(this.seed, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  hash3(x, y, z) {
    let n = Math.imul(x|0, 374761393) + Math.imul(y|0, 668265263) + Math.imul(z|0, 2147483647) + Math.imul(this.seed, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  fade(t) { return t*t*t*(t*(t*6 - 15) + 10); }
  lerp(a, b, t) { return a + (b - a) * t; }
  n2(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = this.fade(x - ix), fz = this.fade(z - iz);
    const a = this.hash2(ix, iz), b = this.hash2(ix+1, iz);
    const c = this.hash2(ix, iz+1), d = this.hash2(ix+1, iz+1);
    return this.lerp(this.lerp(a,b,fx), this.lerp(c,d,fx), fz) * 2 - 1;
  }
  fbm2(x, z, oct=4) {
    let sum=0, amp=0.5, freq=1, norm=0;
    for (let i=0;i<oct;i++) {
      sum += this.n2(x*freq, z*freq) * amp;
      norm += amp; amp *= 0.5; freq *= 2.02;
    }
    return sum / norm;
  }
  n3(x, y, z) {
    const ix=Math.floor(x), iy=Math.floor(y), iz=Math.floor(z);
    const fx=this.fade(x-ix), fy=this.fade(y-iy), fz=this.fade(z-iz);
    const a00=this.hash3(ix,iy,iz), a10=this.hash3(ix+1,iy,iz);
    const a01=this.hash3(ix,iy+1,iz), a11=this.hash3(ix+1,iy+1,iz);
    const b00=this.hash3(ix,iy,iz+1), b10=this.hash3(ix+1,iy,iz+1);
    const b01=this.hash3(ix,iy+1,iz+1), b11=this.hash3(ix+1,iy+1,iz+1);
    const x0=this.lerp(a00,a10,fx), x1=this.lerp(a01,a11,fx);
    const x2=this.lerp(b00,b10,fx), x3=this.lerp(b01,b11,fx);
    return this.lerp(this.lerp(x0,x1,fy), this.lerp(x2,x3,fy), fz) * 2 - 1;
  }
}

// Sparse key helpers
function cKey(cx, cz) { return cx + ',' + cz; }
function bIdx(lx, y, lz) { return (y * CHUNK_W + lz) * CHUNK_W + lx; }

class Chunk {
  constructor(cx, cz) {
    this.cx = cx; this.cz = cz;
    this.key = cKey(cx, cz);
    this.blocks = new Uint8Array(CHUNK_W * CHUNK_H * CHUNK_W);
    this.sky = new Uint8Array(CHUNK_W * CHUNK_H * CHUNK_W); // 0..15
    this.blkLight = new Uint8Array(CHUNK_W * CHUNK_H * CHUNK_W); // 0..15
    this.dirty = true;
    this.generated = false;
    this.meshes = null; // {opaque, cutout, water}
  }
  get(lx, y, lz) {
    if (y < 0 || y >= CHUNK_H || lx < 0 || lx >= CHUNK_W || lz < 0 || lz >= CHUNK_W) return 0;
    return this.blocks[bIdx(lx,y,lz)];
  }
  set(lx, y, lz, id) {
    if (y < 0 || y >= CHUNK_H || lx < 0 || lx >= CHUNK_W || lz < 0 || lz >= CHUNK_W) return;
    this.blocks[bIdx(lx,y,lz)] = id;
    this.dirty = true;
  }
}

class World {
  constructor(seed) {
    this.seed = seed || 2026;
    this.rng = new WorldRNG(this.seed);
    this.chunks = new Map();
    this.deltas = new Map(); // modified blocks: cKey -> { bIdx: blockId }
    this.furnaces = new Map(); // "x,y,z" -> {in:{id,cnt}, fuel:{id,cnt}, out:{id,cnt}, burn:0, burnMax:0, prog:0}
    this.chests = new Map();   // "x,y,z" -> Array(27)
    this.meshQueue = [];
  }
  getBiome(wx, wz) {
    const temp = this.rng.fbm2(wx * 0.004 + 123, wz * 0.004 - 88, 2);
    const hum  = this.rng.fbm2(wx * 0.004 - 311, wz * 0.004 + 217, 2);
    // Keep spawn area pleasant plains/forest
    if (Math.hypot(wx, wz) < 28) return 'plains';
    if (temp > 0.36 && hum < -0.05) return 'desert';
    if (temp < -0.32) return hum > 0.15 ? 'snow' : 'taiga';
    if (hum > 0.42 && temp > 0.0 && temp < 0.3) return 'cherry';
    if (hum > 0.12) return temp > 0.06 ? 'oak' : 'birch';
    return 'plains';
  }
  getHeight(wx, wz, biome) {
    const cont = this.rng.fbm2(wx * 0.007, wz * 0.007, 3);
    const detail = this.rng.fbm2(wx * 0.032 + 40, wz * 0.032 - 19, 3);
    const ridge = 1 - Math.abs(this.rng.n2(wx * 0.011 - 70, wz * 0.011 + 70));
    let h = SEA_LEVEL + 4 + cont * 16 + detail * 6;
    if (biome === 'taiga' || biome === 'snow') h += Math.pow(ridge, 2) * 18;
    if (biome === 'desert') h = SEA_LEVEL + 4 + cont * 7 + detail * 3;
    if (biome === 'plains') h = SEA_LEVEL + 3 + cont * 8 + detail * 2.5;
    if (Math.hypot(wx, wz) < 22) h = SEA_LEVEL + 4 + Math.round(detail * 1.5);
    return Math.max(10, Math.min(CHUNK_H - 18, Math.round(h)));
  }
  generateChunk(cx, cz) {
    const key = cKey(cx, cz);
    let ch = this.chunks.get(key);
    if (ch && ch.generated) return ch;
    ch = new Chunk(cx, cz);
    const rng = this.rng;
    const x0 = cx * CHUNK_W, z0 = cz * CHUNK_W;
    const surfH = new Int16Array(256);
    const biomes = new Array(256);

    for (let lz=0; lz<CHUNK_W; lz++) {
      for (let lx=0; lx<CHUNK_W; lx++) {
        const wx = x0 + lx, wz = z0 + lz;
        const bio = this.getBiome(wx, wz);
        biomes[lz*16+lx] = bio;
        const h = this.getHeight(wx, wz, bio);
        surfH[lz*16+lx] = h;

        for (let y=0; y<CHUNK_H; y++) {
          let bid = B.AIR;
          if (y === 0) bid = B.BEDROCK;
          else if (y <= 2 && rng.hash3(wx,y,wz) > 0.35) bid = B.BEDROCK;
          else if (y <= h) {
            if (y === h) {
              if (h < SEA_LEVEL) bid = bio==='desert'?B.SAND: (rng.hash2(wx,wz)>0.4?B.SAND:B.GRAVEL);
              else if (h >= 66 || bio === 'snow') bid = B.SNOW_GRASS;
              else if (bio === 'desert') bid = B.SAND;
              else bid = B.GRASS;
            } else if (y >= h - 3) {
              if (bio === 'desert') bid = y >= h-2 ? B.SAND : B.SANDSTONE;
              else if (h < SEA_LEVEL - 1) bid = B.SAND;
              else bid = B.DIRT;
            } else {
              bid = y < 18 ? B.DEEPSLATE : B.STONE;
              // Ore veins (deterministic)
              const o = rng.hash3(wx, y, wz);
              const on = rng.n3(wx*0.22, y*0.22, wz*0.22);
              if (y >= 3 && y <= 18 && on > 0.62 && o < 0.042) bid = B.DIAMOND_ORE;
              else if (y >= 4 && y <= 22 && on > 0.56 && o < 0.055) bid = B.REDSTONE_ORE;
              else if (y >= 6 && y <= 30 && on > 0.58 && o < 0.050) bid = B.LAPIS_ORE;
              else if (y >= 4 && y <= 34 && on > 0.54 && o < 0.068) bid = B.GOLD_ORE;
              else if (y >= 6 && y <= 54 && on > 0.45 && o < 0.11) bid = B.IRON_ORE;
              else if (y >= 16 && y <= 60 && on > 0.47 && o < 0.095) bid = B.COPPER_ORE;
              else if (y >= 8 && y <= 70 && on > 0.40 && o < 0.14) bid = B.COAL_ORE;
              else if (y >= 10 && y <= 46 && rng.n3(wx*0.14+30, y*0.14, wz*0.14) > 0.58) bid = B.GRAVEL;
              else if (y >= 18 && y <= 40 && rng.n3(wx*0.16-20, y*0.16, wz*0.16) > 0.64) bid = B.CLAY;
            }
          } else if (y <= SEA_LEVEL) {
            bid = (bio === 'snow' && y === SEA_LEVEL) ? B.ICE : B.WATER;
          }

          // 3D CAVES (Swiss-cheese caverns + winding noodle tunnels + surface entrances!)
          if (y >= 3 && y < h + (y > SEA_LEVEL ? 1 : -1) && bid !== B.BEDROCK && bid !== B.WATER && bid !== B.ICE) {
            const c1 = rng.n3(wx * 0.055, y * 0.075, wz * 0.055);
            const c2 = rng.n3(wx * 0.09 + 55, y * 0.10 - 33, wz * 0.09 + 21);
            const worm = Math.abs(rng.n3(wx * 0.048 - 99, y * 0.065 + 41, wz * 0.048)) < 0.085 &&
                         Math.abs(rng.n3(wx * 0.048 + 41, y * 0.065 - 12, wz * 0.048)) < 0.095;
            const bigCave = (c1 * c1 + c2 * c2) < (y < 24 ? 0.088 : 0.058);
            const protectSpawn = Math.hypot(wx, wz) < 10 && y > h - 6;
            if (!protectSpawn && (bigCave || (worm && y < h - 2))) {
              bid = y <= 9 ? B.LAVA : B.AIR;
            }
          }
          ch.blocks[bIdx(lx, y, lz)] = bid;
        }
      }
    }

    // Add underground cave details: moss, stalactites, glowstone clusters
    for (let lz=1; lz<CHUNK_W-1; lz++) {
      for (let lx=1; lx<CHUNK_W-1; lx++) {
        const wx = x0+lx, wz = z0+lz;
        const h = surfH[lz*16+lx];
        for (let y=10; y<h-4; y++) {
          if (ch.get(lx,y,lz) === B.AIR && isOpaque(ch.get(lx,y+1,lz))) {
            const r = rng.hash3(wx,y,wz);
            if (r < 0.032) ch.blocks[bIdx(lx,y,lz)] = B.STALACTITE;
            else if (r < 0.042 && y < 28) ch.blocks[bIdx(lx,y,lz)] = B.GLOWSTONE;
          }
          if (ch.get(lx,y,lz) === B.STONE && ch.get(lx,y+1,lz) === B.AIR && rng.hash3(wx,y,wz) < 0.06) {
            ch.blocks[bIdx(lx,y,lz)] = B.MOSS;
          }
        }
      }
    }

    // Surface flora: trees, cacti, sugarcane, flowers, tall grass, pumpkins, mushrooms
    for (let lz=2; lz<CHUNK_W-2; lz++) {
      for (let lx=2; lx<CHUNK_W-2; lx++) {
        const wx = x0+lx, wz = z0+lz;
        // Clear spot for spawn & starter cabin
        if (Math.abs(wx - 6) <= 5 && Math.abs(wz - 4) <= 5) continue;
        if (Math.hypot(wx, wz) < 5) continue;
        const bio = biomes[lz*16+lx];
        const h = surfH[lz*16+lx];
        if (h <= SEA_LEVEL || ch.get(lx, h+1, lz) !== B.AIR) continue;
        const ground = ch.get(lx, h, lz);
        const r = rng.hash2(wx * 13 + 3, wz * 17 - 7);

        // Sugarcane near water
        if (h === SEA_LEVEL + 1 && (ground === B.SAND || ground === B.GRASS) && r < 0.09) {
          const sh = 2 + Math.floor(rng.hash2(wx, wz)*2);
          for (let i=1;i<=sh;i++) ch.set(lx,h+i,lz,B.SUGARCANE);
          continue;
        }
        if (bio === 'desert') {
          if (ground === B.SAND && r < 0.015) {
            const chh = 2 + Math.floor(rng.hash2(wx,wz)*2);
            for (let i=1;i<=chh;i++) ch.set(lx,h+i,lz,B.CACTUS);
          } else if (ground === B.SAND && r < 0.04) ch.set(lx,h+1,lz,B.DEAD_BUSH);
          continue;
        }
        if (ground !== B.GRASS && ground !== B.SNOW_GRASS) continue;

        const treeChance = bio==='oak'?0.055 : bio==='birch'?0.048 : bio==='cherry'?0.05 : bio==='taiga'?0.045 : bio==='snow'?0.02 : 0.012;
        if (r < treeChance && lx >= 2 && lx <= 13 && lz >= 2 && lz <= 13 && h + 10 < CHUNK_H) {
          this.stampTree(ch, lx, h+1, lz, bio, rng.hash2(wx+1,wz+2));
        } else if (r < treeChance + 0.14 && bio !== 'snow') {
          ch.set(lx, h+1, lz, bio==='cherry' ? B.CHERRY_PETAL : B.TALL_GRASS);
        } else if (r < treeChance + 0.175 && bio !== 'snow') {
          const fl = rng.hash2(wx+9, wz-4);
          ch.set(lx, h+1, lz, fl < 0.35 ? B.POPPY : fl < 0.7 ? B.DANDELION : B.CORNFLOWER);
        } else if (r < treeChance + 0.184) {
          ch.set(lx, h+1, lz, r%0.002<0.001 ? B.MUSH_RED : B.MUSH_BROWN);
        } else if (r < treeChance + 0.188 && bio === 'plains') {
          ch.set(lx, h+1, lz, B.PUMPKIN);
        }
      }
    }

    // Starter cozy wooden survival house in chunk (0,0) near spawn!
    if (cx === 0 && cz === 0) {
      this.stampStarterCabin(ch, 5, 4);
    }

    // Apply saved/multiplayer deltas on top
    const dMap = this.deltas.get(key);
    if (dMap) {
      for (const idxStr in dMap) {
        ch.blocks[Number(idxStr)] = dMap[idxStr];
      }
    }

    ch.generated = true;
    this.chunks.set(key, ch);
    this.computeLighting(ch);
    return ch;
  }

  stampTree(ch, x, y, z, bio, r) {
    let log = B.OAK_LOG, leaf = B.OAK_LEAVES, th = 4 + Math.floor(r * 2);
    if (bio === 'birch') { log = B.BIRCH_LOG; leaf = B.BIRCH_LEAVES; th = 5 + Math.floor(r*2); }
    else if (bio === 'taiga' || bio === 'snow') { log = B.SPRUCE_LOG; leaf = B.SPRUCE_LEAVES; th = 6 + Math.floor(r*2); }
    else if (bio === 'cherry') { log = B.CHERRY_LOG; leaf = B.CHERRY_LEAVES; th = 5 + Math.floor(r*2); }

    for (let i=0; i<th; i++) ch.set(x, y+i, z, log);
    if (bio === 'taiga' || bio === 'snow') {
      for (let dy=2; dy<=th+1; dy++) {
        const rad = dy === th+1 ? 0 : dy === th ? 1 : (dy % 2 === 0 ? 2 : 1);
        for (let dx=-rad; dx<=rad; dx++) for (let dz=-rad; dz<=rad; dz++) {
          if (Math.abs(dx)===2 && Math.abs(dz)===2) continue;
          if (dx===0 && dz===0 && dy<th) continue;
          if (ch.get(x+dx, y+dy, z+dz) === B.AIR) ch.set(x+dx, y+dy, z+dz, leaf);
        }
      }
    } else {
      for (let dy=th-2; dy<=th+1; dy++) {
        const rad = dy >= th ? 1 : 2;
        for (let dx=-rad; dx<=rad; dx++) for (let dz=-rad; dz<=rad; dz++) {
          if (rad===2 && Math.abs(dx)===2 && Math.abs(dz)===2 && dy===th-1) continue;
          if (dx===0 && dz===0 && dy<th) continue;
          if (ch.get(x+dx, y+dy, z+dz) === B.AIR) ch.set(x+dx, y+dy, z+dz, leaf);
        }
      }
    }
  }

  stampStarterCabin(ch, sx, sz) {
    // Find base height at center (sx+2, sz+2)
    let by = SEA_LEVEL + 4;
    for (let y=CHUNK_H-2; y>10; y--) {
      const b = ch.get(sx+2, y, sz+2);
      if (b === B.GRASS || b === B.DIRT || b === B.SAND) { by = y; break; }
    }
    // Flatten stone/cobble foundation
    for (let x=sx; x<=sx+5; x++) for (let z=sz; z<=sz+5; z++) {
      for (let y=by-3; y<=by; y++) ch.set(x, y, z, y===by ? B.OAK_PLANKS : B.COBBLESTONE);
      for (let y=by+1; y<=by+6; y++) ch.set(x, y, z, B.AIR);
    }
    // Walls
    for (let y=by+1; y<=by+3; y++) {
      for (let x=sx; x<=sx+5; x++) for (let z=sz; z<=sz+5; z++) {
        const edgeX = x===sx || x===sx+5, edgeZ = z===sz || z===sz+5;
        if (!edgeX && !edgeZ) continue;
        if (edgeX && edgeZ) ch.set(x,y,z,B.OAK_LOG);
        else if (y===by+2 && ((x===sx+2 || x===sx+3) && z===sz+5 || (z===sz+2 || z===sz+3) && (x===sx||x===sx+5))) ch.set(x,y,z,B.GLASS);
        else ch.set(x,y,z,B.OAK_PLANKS);
      }
    }
    // Door opening on front (-Z)
    ch.set(sx+2, by+1, sz, B.AIR);
    ch.set(sx+2, by+2, sz, B.AIR);
    // Pitched Spruce Roof
    for (let i=0; i<=3; i++) {
      for (let z=sz-1; z<=sz+6; z++) {
        if (sx+i >= 0 && sx+i < 16 && z>=0 && z<16) ch.set(sx+i, by+4+i, z, B.SPRUCE_PLANKS);
        if (sx+5-i >= 0 && sx+5-i < 16 && z>=0 && z<16) ch.set(sx+5-i, by+4+i, z, B.SPRUCE_PLANKS);
      }
    }
    // Interior Starter Equipment: Crafting Table, Furnace, Chest, Bed, Torches!
    ch.set(sx+1, by+1, sz+4, B.CRAFT_TABLE);
    ch.set(sx+2, by+1, sz+4, B.FURNACE);
    ch.set(sx+3, by+1, sz+4, B.CHEST);
    ch.set(sx+4, by+1, sz+4, B.BED);
    ch.set(sx+1, by+2, sz+1, B.TORCH);
    ch.set(sx+4, by+2, sz+1, B.TORCH);
    ch.set(sx+1, by+2, sz, B.TORCH);
    ch.set(sx+3, by+2, sz, B.TORCH);
    // Starter chest goodies!
    const ck = `${sx+3},${by+1},${sz+4}`;
    const arr = new Array(27).fill(null);
    arr[0] = {id:1050,cnt:1,dur:60}; // wooden pick
    arr[1] = {id:1032,cnt:6};        // bread
    arr[2] = {id:B.TORCH,cnt:16};
    arr[3] = {id:B.OAK_PLANKS,cnt:24};
    arr[4] = {id:1001,cnt:12};       // coal
    arr[5] = {id:1039,cnt:1};        // water breathing potion
    this.chests.set(ck, arr);
  }

  computeLighting(ch) {
    // Fast vertical skylight + 3-pass horizontal/blocklight flood fill
    const sky = ch.sky, blk = ch.blkLight;
    sky.fill(0); blk.fill(0);
    const q = [];
    for (let lz=0; lz<CHUNK_W; lz++) {
      for (let lx=0; lx<CHUNK_W; lx++) {
        let light = 15;
        for (let y=CHUNK_H-1; y>=0; y--) {
          const id = ch.blocks[bIdx(lx,y,lz)];
          const d = BLOCK_DEF[id];
          if (id && d && d.solid && !d.transparent) light = 0;
          else if (id === B.WATER) light = Math.max(0, light - 2);
          else if (d && d.transparent && !d.cross && id !== B.GLASS) light = Math.max(0, light - 1);
          sky[bIdx(lx,y,lz)] = light;
          if (d && d.light > 0) {
            blk[bIdx(lx,y,lz)] = d.light;
            q.push((y<<8)|(lz<<4)|lx);
          }
        }
      }
    }
    // Flood-fill block light (torches, lava, glowstone, lit furnace)
    let head = 0;
    const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
    while (head < q.length && head < 14000) {
      const code = q[head++];
      const x = code & 15, z = (code>>4) & 15, y = code >> 8;
      const lv = blk[bIdx(x,y,z)];
      if (lv <= 1) continue;
      for (let i=0;i<6;i++) {
        const nx=x+dirs[i][0], ny=y+dirs[i][1], nz=z+dirs[i][2];
        if (nx<0||nx>=16||nz<0||nz>=16||ny<0||ny>=CHUNK_H) continue;
        const ni = bIdx(nx,ny,nz);
        if (isOpaque(ch.blocks[ni])) continue;
        if (blk[ni] < lv - 1) {
          blk[ni] = lv - 1;
          q.push((ny<<8)|(nz<<4)|nx);
        }
      }
    }
    // Soft horizontal skylight spread into cave mouths & under overhangs (1 fast pass down-and-side)
    for (let pass=0; pass<2; pass++) {
      for (let y=CHUNK_H-2; y>=2; y--) {
        for (let lz=1; lz<CHUNK_W-1; lz++) {
          for (let lx=1; lx<CHUNK_W-1; lx++) {
            const i = bIdx(lx,y,lz);
            if (isOpaque(ch.blocks[i])) continue;
            let best = sky[i];
            if (sky[i+1]-1>best) best=sky[i+1]-1;
            if (sky[i-1]-1>best) best=sky[i-1]-1;
            if (sky[i+16]-1>best) best=sky[i+16]-1;
            if (sky[i-16]-1>best) best=sky[i-16]-1;
            if (sky[i+256]-1>best) best=sky[i+256]-1;
            if (sky[i-256]-1>best) best=sky[i-256]-1;
            sky[i] = best;
          }
        }
      }
    }
  }

  getBlock(wx, wy, wz) {
    const x = Math.floor(wx), y = Math.floor(wy), z = Math.floor(wz);
    if (y < 0 || y >= CHUNK_H) return 0;
    const cx = Math.floor(x / CHUNK_W), cz = Math.floor(z / CHUNK_W);
    const ch = this.chunks.get(cKey(cx, cz));
    if (!ch) return 0;
    const lx = x - cx * CHUNK_W, lz = z - cz * CHUNK_W;
    return ch.blocks[bIdx(lx, y, lz)];
  }
  getLight(wx, wy, wz) {
    const x = Math.floor(wx), y = Math.floor(wy), z = Math.floor(wz);
    if (y < 0) return [0, 0];
    if (y >= CHUNK_H) return [15, 0];
    const cx = Math.floor(x / CHUNK_W), cz = Math.floor(z / CHUNK_W);
    const ch = this.chunks.get(cKey(cx, cz));
    if (!ch) return [15, 0];
    const i = bIdx(x - cx * CHUNK_W, y, z - cz * CHUNK_W);
    return [ch.sky[i], ch.blkLight[i]];
  }
  setBlock(wx, wy, wz, id, recordDelta=true) {
    const x = Math.floor(wx), y = Math.floor(wy), z = Math.floor(wz);
    if (y < 0 || y >= CHUNK_H) return;
    const cx = Math.floor(x / CHUNK_W), cz = Math.floor(z / CHUNK_W);
    const key = cKey(cx, cz);
    const ch = this.chunks.get(key);
    const lx = x - cx * CHUNK_W, lz = z - cz * CHUNK_W;
    const idx = bIdx(lx, y, lz);
    if (recordDelta) {
      let dm = this.deltas.get(key);
      if (!dm) { dm = {}; this.deltas.set(key, dm); }
      dm[idx] = id;
    }
    if (!ch) return;
    ch.blocks[idx] = id;
    this.computeLighting(ch);
    ch.dirty = true;
    // Mark neighbor chunks dirty if on edge
    if (lx === 0) this.markDirty(cx-1, cz);
    if (lx === 15) this.markDirty(cx+1, cz);
    if (lz === 0) this.markDirty(cx, cz-1);
    if (lz === 15) this.markDirty(cx, cz+1);
  }
  markDirty(cx, cz) {
    const ch = this.chunks.get(cKey(cx, cz));
    if (ch) ch.dirty = true;
  }
  getSurfaceY(wx, wz) {
    const x = Math.floor(wx), z = Math.floor(wz);
    for (let y=CHUNK_H-2; y>=1; y--) {
      const b = this.getBlock(x,y,z);
      if (b && b !== B.WATER && b !== B.AIR && (!BLOCK_DEF[b] || !BLOCK_DEF[b].cross)) return y + 1;
    }
    return SEA_LEVEL + 5;
  }
  // Raycast DDA voxel traversal
  raycast(ox, oy, oz, dx, dy, dz, maxDist=6.2) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const sx = dx > 0 ? 1 : dx < 0 ? -1 : 0;
    const sy = dy > 0 ? 1 : dy < 0 ? -1 : 0;
    const sz = dz > 0 ? 1 : dz < 0 ? -1 : 0;
    const tdx = dx !== 0 ? Math.abs(1 / dx) : 1e9;
    const tdy = dy !== 0 ? Math.abs(1 / dy) : 1e9;
    const tdz = dz !== 0 ? Math.abs(1 / dz) : 1e9;
    let tx = dx > 0 ? (x + 1 - ox) * tdx : (ox - x) * tdx;
    let ty = dy > 0 ? (y + 1 - oy) * tdy : (oy - y) * tdy;
    let tz = dz > 0 ? (z + 1 - oz) * tdz : (oz - z) * tdz;
    let nx=0, ny=0, nz=0, dist=0;
    while (dist <= maxDist) {
      const id = this.getBlock(x, y, z);
      if (id && (!BLOCK_DEF[id] || !BLOCK_DEF[id].liquid)) {
        return { x, y, z, nx, ny, nz, id, dist };
      }
      if (tx < ty) {
        if (tx < tz) { x += sx; dist = tx; tx += tdx; nx = -sx; ny = 0; nz = 0; }
        else         { z += sz; dist = tz; tz += tdz; nx = 0; ny = 0; nz = -sz; }
      } else {
        if (ty < tz) { y += sy; dist = ty; ty += tdy; nx = 0; ny = -sy; nz = 0; }
        else         { z += sz; dist = tz; tz += tdz; nx = 0; ny = 0; nz = -sz; }
      }
    }
    return null;
  }
}

// ============================================================
// CHUNK MESHER (CULLING + TRUE 4-CORNER AO + DUAL LIGHTING)
// Format per vertex (9 floats): x,y,z, u,v, sky,blk, shade, kind(0=solid,1=wind,2=water,3=lava)
// ============================================================
const FACES = [
  { d:[0,1,0],  sh:1.00, t:'top',   v:[[0,1,1],[1,1,1],[1,1,0],[0,1,0]], uv:[[0,1],[1,1],[1,0],[0,0]],
    ao:[[[-1,1,0],[0,1,1],[-1,1,1]],[[1,1,0],[0,1,1],[1,1,1]],[[1,1,0],[0,1,-1],[1,1,-1]],[[-1,1,0],[0,1,-1],[-1,1,-1]]] },
  { d:[0,-1,0], sh:0.56, t:'bot',   v:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]], uv:[[0,1],[1,1],[1,0],[0,0]],
    ao:[[[-1,-1,0],[0,-1,-1],[-1,-1,-1]],[[1,-1,0],[0,-1,-1],[1,-1,-1]],[[1,-1,0],[0,-1,1],[1,-1,1]],[[-1,-1,0],[0,-1,1],[-1,-1,1]]] },
  { d:[0,0,1],  sh:0.86, t:'side',  v:[[0,0,1],[1,0,1],[1,1,1],[0,1,1]], uv:[[0,1],[1,1],[1,0],[0,0]],
    ao:[[[-1,0,1],[0,-1,1],[-1,-1,1]],[[1,0,1],[0,-1,1],[1,-1,1]],[[1,0,1],[0,1,1],[1,1,1]],[[-1,0,1],[0,1,1],[-1,1,1]]] },
  { d:[0,0,-1], sh:0.80, t:'front', v:[[1,0,0],[0,0,0],[0,1,0],[1,1,0]], uv:[[0,1],[1,1],[1,0],[0,0]],
    ao:[[[1,0,-1],[0,-1,-1],[1,-1,-1]],[[-1,0,-1],[0,-1,-1],[-1,-1,-1]],[[-1,0,-1],[0,1,-1],[-1,1,-1]],[[1,0,-1],[0,1,-1],[1,1,-1]]] },
  { d:[1,0,0],  sh:0.74, t:'side',  v:[[1,0,1],[1,0,0],[1,1,0],[1,1,1]], uv:[[0,1],[1,1],[1,0],[0,0]],
    ao:[[[1,-1,0],[1,0,1],[1,-1,1]],[[1,-1,0],[1,0,-1],[1,-1,-1]],[[1,1,0],[1,0,-1],[1,1,-1]],[[1,1,0],[1,0,1],[1,1,1]]] },
  { d:[-1,0,0], sh:0.74, t:'side',  v:[[0,0,0],[0,0,1],[0,1,1],[0,1,0]], uv:[[0,1],[1,1],[1,0],[0,0]],
    ao:[[[-1,-1,0],[-1,0,-1],[-1,-1,-1]],[[-1,-1,0],[-1,0,1],[-1,-1,1]],[[-1,1,0],[-1,0,1],[-1,1,1]],[[-1,1,0],[-1,0,-1],[-1,1,-1]]] },
];

function tileUV(tid) {
  const pad = 0.0012; // prevents bleeding seam on mobile GPUs
  const s = 1 / ATLAS_GRID;
  const u0 = (tid % ATLAS_GRID) * s + pad;
  const v0 = Math.floor(tid / ATLAS_GRID) * s + pad;
  return [u0, v0, u0 + s - pad*2, v0 + s - pad*2];
}

function buildChunkBuffers(world, ch, useAO=true) {
  const op=[], cu=[], wa=[];
  const x0 = ch.cx * CHUNK_W, z0 = ch.cz * CHUNK_W;

  const getB = (lx, y, lz) => {
    if (y < 0 || y >= CHUNK_H) return 0;
    if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16) return ch.blocks[bIdx(lx,y,lz)];
    return world.getBlock(x0 + lx, y, z0 + lz);
  };
  const getL = (lx, y, lz) => {
    if (y < 0) return [0, 0];
    if (y >= CHUNK_H) return [15, 0];
    if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16) {
      const i = bIdx(lx,y,lz);
      return [ch.sky[i], ch.blkLight[i]];
    }
    return world.getLight(x0 + lx, y, z0 + lz);
  };
  const aoFactor = (s1, s2, c) => {
    if (s1 && s2) return 0.44;
    const occ = s1 + s2 + c;
    return occ === 0 ? 1.0 : occ === 1 ? 0.78 : occ === 2 ? 0.58 : 0.44;
  };

  for (let y=0; y<CHUNK_H; y++) {
    for (let lz=0; lz<CHUNK_W; lz++) {
      for (let lx=0; lx<CHUNK_W; lx++) {
        const id = ch.blocks[bIdx(lx,y,lz)];
        if (!id) continue;
        const d = BLOCK_DEF[id];
        if (!d) continue;
        const wx = x0 + lx, wz = z0 + lz;

        // Cross-quad plants, flowers, torch, ladder, stalactite
        if (d.cross) {
          const [u0,v0,u1,v1] = tileUV(d.top);
          const [sl, bl] = getL(lx, y, lz);
          const sn = sl/15, bn = Math.max(bl/15, d.light/15);
          const k = d.wind ? 1.0 : 0.0;
          const quads = [
            [[0.12,0,0.12],[0.88,0,0.88],[0.88,1,0.88],[0.12,1,0.12]],
            [[0.88,0,0.12],[0.12,0,0.88],[0.12,1,0.88],[0.88,1,0.12]],
          ];
          const uvs = [[u0,v1],[u1,v1],[u1,v0],[u0,v0]];
          for (const qv of quads) {
            const verts = [0,1,2, 0,2,3];
            for (const vi of verts) {
              cu.push(wx+qv[vi][0], y+qv[vi][1], wz+qv[vi][2], uvs[vi][0], uvs[vi][1], sn, bn, 0.96, k);
            }
            // double-sided for cutout cross plants
            const vertsB = [0,2,1, 0,3,2];
            for (const vi of vertsB) {
              cu.push(wx+qv[vi][0], y+qv[vi][1], wz+qv[vi][2], uvs[vi][0], uvs[vi][1], sn, bn, 0.96, k);
            }
          }
          continue;
        }

        const isWater = d.liquid === 1;
        const isLava = d.liquid === 2;
        const out = isWater ? wa : (d.transparent ? cu : op);
        const kind = isWater ? 2.0 : isLava ? 3.0 : (d.wind ? 1.0 : 0.0);

        for (let f=0; f<6; f++) {
          const fc = FACES[f];
          const nx = lx + fc.d[0], ny = y + fc.d[1], nz = lz + fc.d[2];
          const nb = getB(nx, ny, nz);
          const nd = BLOCK_DEF[nb];
          if (isWater) {
            if (nb === B.WATER || (nd && nd.solid && !nd.transparent)) continue;
          } else if (isLava) {
            if (nb === B.LAVA || (nd && nd.solid && !nd.transparent)) continue;
          } else if (d.transparent) {
            if (nb === id && id !== B.OAK_LEAVES && id !== B.BIRCH_LEAVES && id !== B.SPRUCE_LEAVES && id !== B.CHERRY_LEAVES) continue;
            if (nd && nd.solid && !nd.transparent) continue;
          } else {
            if (nd && nd.solid && !nd.transparent && !nd.cross) continue;
          }

          const tid = fc.t === 'top' ? d.top : fc.t === 'bot' ? d.bot : fc.t === 'front' ? d.front : d.side;
          const [u0,v0,u1,v1] = tileUV(tid);
          const [sl, bl] = getL(nx, ny, nz);
          const sn = (isLava ? 15 : sl) / 15;
          const bn = Math.max(bl / 15, d.light / 15);
          const topDrop = (isWater && f !== 1 && getB(lx, y+1, lz) !== B.WATER) ? 0.14 : 0;

          const aos = [1,1,1,1];
          if (useAO && !isWater && !isLava && !d.light) {
            for (let vi=0; vi<4; vi++) {
              const c = fc.ao[vi];
              const s1 = isOpaque(getB(lx+c[0][0], y+c[0][1], lz+c[0][2])) ? 1 : 0;
              const s2 = isOpaque(getB(lx+c[1][0], y+c[1][1], lz+c[1][2])) ? 1 : 0;
              const cr = isOpaque(getB(lx+c[2][0], y+c[2][1], lz+c[2][2])) ? 1 : 0;
              aos[vi] = aoFactor(s1, s2, cr);
            }
          }
          // Flip diagonal if needed to avoid AO interpolation anisotropy
          const tris = (aos[0] + aos[2] > aos[1] + aos[3]) ? [0,1,2, 0,2,3] : [1,2,3, 1,3,0];
          for (const vi of tris) {
            const p = fc.v[vi];
            const py = (p[1] === 1) ? y + 1 - topDrop : y;
            const u = fc.uv[vi][0] ? u1 : u0;
            const v = fc.uv[vi][1] ? v1 : v0;
            out.push(wx + p[0], py, wz + p[2], u, v, sn, bn, fc.sh * aos[vi], kind);
          }
        }
      }
    }
  }
  return {
    opaque: new Float32Array(op),
    cutout: new Float32Array(cu),
    water:  new Float32Array(wa)
  };
}
