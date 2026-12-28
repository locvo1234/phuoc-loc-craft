// ============================================================
// GLOBAL SETTINGS & STATE
// ============================================================
const GFX = {
  preset: 'ultra', // ultra | high | fast
  renderDist: 5,
  fov: 74,
  sens: 1.0,
  mineMode: 'fixed15', // fixed15 (exact 1.5s) | tool
  showCoords: true,
  showFps: false,
  autoJump: true,
};

const STATE = {
  mode: 'title', // title | play | pause | inv | dead
  worldId: 'world_default',
  worldName: 'Thế giới của Lộc',
  playerName: 'Phước Lộc',
  gamemode: 'survival', // survival | creative
  world: null,
  dayTime: 0.18, // morning!
  camMode: 0, // 0=1st person, 1=3rd back, 2=3rd front
  renderDist: 5,
  inWater: false,
  inLava: false,
  player: {
    x: 2.5, y: 46, z: -2.5,
    vx: 0, vy: 0, vz: 0,
    yaw: -0.65, pitch: -0.05,
    onGround: false, flying: false, sneak: false,
    hp: 20, maxHp: 20, food: 20, air: 20, xp: 0, level: 0,
    fallStart: null, invuln: 0, spawnX: 2.5, spawnY: 46, spawnZ: -2.5,
  },
  cam: { x: 2.5, y: 47.6, z: -2.5, yaw: -0.65, pitch: -0.05 },
  inv: new Array(36).fill(null), // 0..8 hotbar, 9..35 main
  armor: [null, null, null, null], // helmet, chest, legs, boots
  offhand: null,
  selSlot: 0,
  effects: [], // {id, name, left, color, icon}
  hit: null,
  mineProg: 0,
  swing: 0,
  walkPhase: 0,
  moveAmt: 0,
  mobs: [],
  drops: [],
  particles: [],
  peers: new Map(), // peerId -> {name,x,y,z,yaw,pitch,swing,walk,armor,held,lastSeen}
  getHeldItem() { return this.inv[this.selSlot]; },
};

// Give authentic starter survival kit
function giveStarterItems() {
  STATE.inv.fill(null);
  STATE.armor = [null, null, null, null];
  STATE.offhand = { id: B.TORCH, cnt: 16 };
  if (STATE.gamemode === 'creative') {
    const kit = [B.GRASS, B.STONE, B.OAK_PLANKS, B.GLASS, B.CRAFT_TABLE, B.TORCH, B.WATER, B.DIAMOND_BLK, 1080];
    kit.forEach((id,i)=>{ STATE.inv[i] = {id, cnt: id>=1000?1:64, dur:getMeta(id)?.dur||0}; });
    const more = [B.DIRT,B.COBBLESTONE,B.OAK_LOG,B.BIRCH_PLANKS,B.SPRUCE_PLANKS,B.CHERRY_PLANKS,B.BRICK,B.STONE_BRICK,B.GLOWSTONE,
      B.FURNACE,B.CHEST,B.BED,B.TNT,B.BOOKSHELF,B.WOOL_WHITE,B.WOOL_RED,B.WOOL_BLUE,B.WOOL_PINK,
      B.IRON_BLK,B.GOLD_BLK,B.OBSIDIAN,B.SAND,B.SNOW_BLOCK,B.ICE,B.LADDER,1083,1039];
    more.forEach((id,i)=>{ STATE.inv[9+i] = {id, cnt: id>=1000?1:64, dur:getMeta(id)?.dur||0}; });
  } else {
    STATE.inv[0] = { id: 1050, cnt: 1, dur: 60 }; // Cúp gỗ
    STATE.inv[1] = { id: 1053, cnt: 1, dur: 60 }; // Kiếm gỗ
    STATE.inv[2] = { id: B.TORCH, cnt: 12 };
    STATE.inv[3] = { id: 1032, cnt: 6 };        // Bánh mì
    STATE.inv[4] = { id: B.OAK_PLANKS, cnt: 16 };
    STATE.inv[5] = { id: B.CRAFT_TABLE, cnt: 1 };
    STATE.inv[6] = { id: B.COBBLESTONE, cnt: 12 };
    STATE.inv[7] = { id: 1037, cnt: 3 };        // Táo
    STATE.inv[8] = { id: B.DIRT, cnt: 16 };
    // Starter Water Breathing demo badge? No, keep organic — user gets it from potion/spider poison!
  }
}

// ============================================================
// INDEXEDDB WORLD PERSISTENCE
// ============================================================
const DB_NAME = 'PhuocLocCraftDB';
let dbInst = null;
function openDB() {
  return new Promise((resolve) => {
    if (dbInst) return resolve(dbInst);
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('worlds')) db.createObjectStore('worlds', { keyPath: 'id' });
      };
      req.onsuccess = (e) => { dbInst = e.target.result; resolve(dbInst); };
      req.onerror = () => resolve(null);
    } catch(e) { resolve(null); }
  });
}
async function saveWorldToDB(silent=false) {
  const db = await openDB();
  if (!db || !STATE.world) return;
  const deltasObj = {};
  for (const [k, v] of STATE.world.deltas.entries()) deltasObj[k] = v;
  const furnObj = {};
  for (const [k, v] of STATE.world.furnaces.entries()) furnObj[k] = v;
  const chestObj = {};
  for (const [k, v] of STATE.world.chests.entries()) chestObj[k] = v;
  const rec = {
    id: STATE.worldId,
    name: STATE.worldName,
    seed: STATE.world.seed,
    gamemode: STATE.gamemode,
    dayTime: STATE.dayTime,
    player: { ...STATE.player },
    inv: STATE.inv,
    armor: STATE.armor,
    offhand: STATE.offhand,
    selSlot: STATE.selSlot,
    deltas: deltasObj,
    furnaces: furnObj,
    chests: chestObj,
    updatedAt: Date.now()
  };
  try {
    await new Promise((res, rej) => {
      const tx = db.transaction('worlds', 'readwrite');
      tx.objectStore('worlds').put(rec);
      tx.oncomplete = res; tx.onerror = rej;
    });
    if (!silent) addChat('💾 Đã lưu thế giới "' + STATE.worldName + '"!');
  } catch(e) {
    if (!silent) addChat('Không thể lưu (bộ nhớ đầy).');
  }
}
async function listWorldsDB() {
  const db = await openDB();
  if (!db) return [];
  return new Promise((resolve) => {
    const tx = db.transaction('worlds', 'readonly');
    const req = tx.objectStore('worlds').getAll();
    req.onsuccess = () => resolve((req.result||[]).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)));
    req.onerror = () => resolve([]);
  });
}
async function deleteWorldDB(id) {
  const db = await openDB();
  if (!db) return;
  await new Promise((res) => {
    const tx = db.transaction('worlds', 'readwrite');
    tx.objectStore('worlds').delete(id);
    tx.oncomplete = res; tx.onerror = res;
  });
}

// ============================================================
// INPUT: TOUCH D-PAD + 360° SWIPE LOOK + HOLD 1.5s BREAK / TAP PLACE
// ============================================================
const INPUT = { up:false, down:false, left:false, right:false, jump:false, flyDown:false, keys:{} };
let lastJumpTap = 0;
let lastFwdTap = 0;
let dpadWasUp = false;
function toggleCreativeFly() {
  if (STATE.gamemode !== 'creative') return;
  STATE.player.flying = !STATE.player.flying;
  if (STATE.player.flying) {
    STATE.player.onGround = false;
    STATE.player.fallStart = null;
    STATE.player.vy = 0;
  }
  const fdb = document.getElementById('flyDownBtn');
  if (fdb) fdb.style.display = STATE.player.flying ? 'flex' : 'none';
  const jb = document.getElementById('jumpBtn');
  if (jb) jb.classList.toggle('flying', STATE.player.flying);
  addChat(STATE.player.flying ? '✈️ Đã bật chế độ bay' : '🚶 Đã tắt bay');
}

function bindDpad() {
  const dpadEl = document.getElementById('dpad');
  const setFromPoint = (clientX, clientY) => {
    const rect = dpadEl.getBoundingClientRect();
    const cx = rect.left + rect.width/2, cy = rect.top + rect.height/2;
    const dx = (clientX - cx) / (rect.width/2);
    const dy = (clientY - cy) / (rect.height/2);
    const isCenter = Math.abs(dx) < 0.34 && Math.abs(dy) < 0.34;
    if (!isCenter) {
      INPUT.up = dy < -0.28;
      INPUT.down = dy > 0.28;
      INPUT.left = dx < -0.28;
      INPUT.right = dx > 0.28;
    }
    updateDpadUI();
  };
  let dpadTouchId = null;
  dpadEl.addEventListener('touchstart', (e) => {
    SFX.unlock();
    e.preventDefault();
    const t = e.changedTouches[0];
    // Toggle crouch if tapped right on center button
    const sneakRect = document.getElementById('dpSneak').getBoundingClientRect();
    if (t.clientX>=sneakRect.left && t.clientX<=sneakRect.right && t.clientY>=sneakRect.top && t.clientY<=sneakRect.bottom) {
      STATE.player.sneak = !STATE.player.sneak;
      updateDpadUI();
      return;
    }
    dpadTouchId = t.identifier;
    setFromPoint(t.clientX, t.clientY);
    if (INPUT.up && !dpadWasUp) {
      const now = performance.now();
      if (now - lastFwdTap < 340) STATE.player.sprinting = true;
      lastFwdTap = now;
    }
    dpadWasUp = INPUT.up;
  }, { passive:false });
  dpadEl.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === dpadTouchId) setFromPoint(t.clientX, t.clientY);
    }
  }, { passive:false });
  const endDpad = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === dpadTouchId) {
        dpadTouchId = null;
        INPUT.up = INPUT.down = INPUT.left = INPUT.right = false;
        dpadWasUp = false;
        STATE.player.sprinting = false;
        updateDpadUI();
      }
    }
  };
  dpadEl.addEventListener('touchend', endDpad, { passive:false });
  dpadEl.addEventListener('touchcancel', endDpad, { passive:false });

  // Jump button + double tap fly in creative (touch & mouse!)
  const jb = document.getElementById('jumpBtn');
  const handleJumpPress = () => {
    const now = performance.now();
    if (STATE.gamemode === 'creative' && now - lastJumpTap < 340) {
      toggleCreativeFly();
    }
    lastJumpTap = now;
    INPUT.jump = true;
    jb.classList.add('active');
  };
  jb.addEventListener('touchstart', (e) => { SFX.unlock(); e.preventDefault(); handleJumpPress(); }, { passive:false });
  jb.addEventListener('touchend', (e) => { e.preventDefault(); INPUT.jump = false; jb.classList.remove('active'); }, { passive:false });
  jb.addEventListener('touchcancel', () => { INPUT.jump = false; jb.classList.remove('active'); });
  jb.addEventListener('mousedown', (e) => { e.stopPropagation(); SFX.unlock(); handleJumpPress(); });
  window.addEventListener('mouseup', () => { INPUT.jump = false; jb.classList.remove('active'); INPUT.flyDown = false; document.getElementById('flyDownBtn')?.classList.remove('active'); });

  const fdb = document.getElementById('flyDownBtn');
  fdb.addEventListener('touchstart', (e)=>{ e.preventDefault(); INPUT.flyDown=true; fdb.classList.add('active'); }, {passive:false});
  fdb.addEventListener('touchend', (e)=>{ e.preventDefault(); INPUT.flyDown=false; fdb.classList.remove('active'); }, {passive:false});
  fdb.addEventListener('touchcancel', ()=>{ INPUT.flyDown=false; fdb.classList.remove('active'); });
  fdb.addEventListener('mousedown', (e)=>{ e.stopPropagation(); INPUT.flyDown=true; fdb.classList.add('active'); });
  fdb.addEventListener('mouseup', ()=>{ INPUT.flyDown=false; fdb.classList.remove('active'); });
}
function updateDpadUI() {
  const dpUp = document.getElementById('dpUp');
  dpUp.classList.toggle('active', INPUT.up);
  dpUp.classList.toggle('sprinting', !!STATE.player.sprinting && (INPUT.up || INPUT.keys.KeyW || INPUT.keys.ArrowUp));
  document.getElementById('dpDown').classList.toggle('active', INPUT.down);
  document.getElementById('dpLeft').classList.toggle('active', INPUT.left);
  document.getElementById('dpRight').classList.toggle('active', INPUT.right);
  document.getElementById('dpSneak').classList.toggle('active', STATE.player.sneak);
}

// Multi-touch 360° Look + Hold 1.5s Break + Tap Place on Canvas
let lookTouch = null; // {id, startX, startY, lastX, lastY, startT, moved, broke}
function bindCanvasControls() {
  const cv = document.getElementById('gameCanvas');
  cv.addEventListener('touchstart', (e) => {
    SFX.unlock();
    if (STATE.mode !== 'play') return;
    e.preventDefault();
    if (lookTouch === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      lookTouch = { id: t.identifier, startX: t.clientX, startY: t.clientY, lastX: t.clientX, lastY: t.clientY, startT: performance.now(), moved: false, broke: false };
    }
  }, { passive:false });
  cv.addEventListener('touchmove', (e) => {
    if (STATE.mode !== 'play' || !lookTouch) return;
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === lookTouch.id) {
        const dx = t.clientX - lookTouch.lastX;
        const dy = t.clientY - lookTouch.lastY;
        lookTouch.lastX = t.clientX;
        lookTouch.lastY = t.clientY;
        const dist = Math.hypot(t.clientX - lookTouch.startX, t.clientY - lookTouch.startY);
        if (dist > 14) { lookTouch.moved = true; STATE.mineProg = 0; }
        const sens = 0.0052 * GFX.sens;
        STATE.player.yaw -= dx * sens;
        STATE.player.pitch = Math.max(-1.52, Math.min(1.52, STATE.player.pitch - dy * sens));
      }
    }
  }, { passive:false });
  const endLook = (e) => {
    if (!lookTouch) return;
    for (const t of e.changedTouches) {
      if (t.identifier === lookTouch.id) {
        const elapsed = performance.now() - lookTouch.startT;
        if (STATE.mode === 'play' && !lookTouch.moved && !lookTouch.broke && elapsed < 360) {
          handleTapAction();
        }
        lookTouch = null;
        STATE.mineProg = 0;
      }
    }
  };
  cv.addEventListener('touchend', endLook, { passive:false });
  cv.addEventListener('touchcancel', endLook, { passive:false });

  // Desktop Mouse + Keyboard Controls (bonus!)
  let mouseDownL = false, mouseDownT = 0;
  cv.addEventListener('mousedown', (e) => {
    SFX.unlock();
    if (STATE.mode !== 'play') return;
    if (e.button === 0) {
      if (document.pointerLockElement !== cv) { cv.requestPointerLock?.(); }
      mouseDownL = true; mouseDownT = performance.now();
    } else if (e.button === 2) {
      handleTapAction();
    }
  });
  cv.addEventListener('contextmenu', (e)=>e.preventDefault());
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) {
      if (STATE.mode === 'play' && mouseDownL && performance.now() - mouseDownT < 250) {
        // Quick left click hits mob if aiming at mob
        tryAttackMob();
      }
      mouseDownL = false; STATE.mineProg = 0;
    }
  });
  window.addEventListener('mousemove', (e) => {
    if (STATE.mode === 'play' && document.pointerLockElement === cv) {
      const sens = 0.0024 * GFX.sens;
      STATE.player.yaw -= e.movementX * sens;
      STATE.player.pitch = Math.max(-1.52, Math.min(1.52, STATE.player.pitch - e.movementY * sens));
    }
  });
  window.addEventListener('wheel', (e) => {
    if (STATE.mode !== 'play') return;
    STATE.selSlot = (STATE.selSlot + (e.deltaY > 0 ? 1 : 8)) % 9;
    renderHotbar(); showHeldToast();
  });
  window.addEventListener('keydown', (e) => {
    if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) return;
    const k = e.code;
    const isRepeat = e.repeat;
    INPUT.keys[k] = true;
    if (STATE.mode === 'play') {
      if (!isRepeat && k === 'Space' && STATE.gamemode === 'creative') {
        const now = performance.now();
        if (now - lastJumpTap < 340) toggleCreativeFly();
        lastJumpTap = now;
      }
      if (!isRepeat && (k === 'KeyW' || k === 'ArrowUp')) {
        const now = performance.now();
        if (now - lastFwdTap < 340) { STATE.player.sprinting = true; updateDpadUI(); }
        lastFwdTap = now;
      }
      if (k === 'KeyE') toggleInventory();
      if (k === 'KeyT' || k === 'Slash') openChat();
      if (k === 'Escape') togglePause();
      if (k.startsWith('Digit')) {
        const n = parseInt(k.slice(5), 10);
        if (n >= 1 && n <= 9) { STATE.selSlot = n-1; renderHotbar(); showHeldToast(); }
      }
    } else if (STATE.mode === 'inv' && (k === 'KeyE' || k === 'Escape')) {
      closeInventory();
    } else if (STATE.mode === 'pause' && k === 'Escape') {
      resumeGame();
    }
  });
  window.addEventListener('keyup', (e) => {
    INPUT.keys[e.code] = false;
    if (e.code === 'KeyW' || e.code === 'ArrowUp') {
      if (!INPUT.up && !INPUT.keys.KeyW && !INPUT.keys.ArrowUp) {
        STATE.player.sprinting = false;
        updateDpadUI();
      }
    }
  });
  STATE._isMouseMining = () => mouseDownL;
}

// Raycast helper for entity combat
function getLookDir() {
  const cp = Math.cos(STATE.player.pitch), sp = Math.sin(STATE.player.pitch);
  const cy = Math.cos(STATE.player.yaw), sy = Math.sin(STATE.player.yaw);
  return [-sy * cp, sp, -cy * cp];
}
function tryAttackMob() {
  const [dx, dy, dz] = getLookDir();
  const ox = STATE.player.x, oy = STATE.player.y + (STATE.player.sneak?1.35:1.62), oz = STATE.player.z;
  let best = null, bestD = 3.8;
  for (const m of STATE.mobs) {
    const tx = m.x - ox, ty = (m.y + m.h*0.5) - oy, tz = m.z - oz;
    const proj = tx*dx + ty*dy + tz*dz;
    if (proj < 0.2 || proj > bestD) continue;
    const px = ox + dx*proj - m.x, py = oy + dy*proj - (m.y+m.h*0.5), pz = oz + dz*proj - m.z;
    if (Math.hypot(px, py, pz) < Math.max(0.65, m.w*0.85)) { best = m; bestD = proj; }
  }
  if (!best) return false;
  const held = STATE.getHeldItem();
  const dmg = held ? (getMeta(held.id)?.dmg || 1.5) : 1.5;
  best.hp -= dmg;
  best.hurt = 0.25;
  best.vx += dx * 4.5; best.vz += dz * 4.5; best.vy = 4.2;
  STATE.swing = 1.0;
  spawnBurst(best.x, best.y + best.h*0.5, best.z, [0.95,0.2,0.2], 7);
  SFX.hurt();
  damageTool(STATE.selSlot);
  if (best.hp <= 0) {
    for (const dr of (best.drops || [])) spawnDrop(best.x, best.y+0.3, best.z, dr[0], dr[1]);
    addXP(best.hostile ? 8 : 3);
    STATE.mobs = STATE.mobs.filter(x => x !== best);
  }
  return true;
}

function handleTapAction() {
  STATE.swing = 1.0;
  // 1. Check mob hit
  if (tryAttackMob()) return;

  // 2. Check held food / potion
  const held = STATE.getHeldItem();
  if (held && held.id >= 1000) {
    const it = ITEM_DEF[held.id];
    if (it && it.food && (STATE.player.food < 20 || it.effect || STATE.player.hp < STATE.player.maxHp)) {
      STATE.player.food = Math.min(20, STATE.player.food + it.food);
      STATE.player.hp = Math.min(STATE.player.maxHp, STATE.player.hp + Math.ceil(it.food * 0.5));
      if (it.effect) addEffect(it.effect.id, it.effect.name, it.effect.sec, it.effect.color);
      SFX.eat();
      consumeSlot(STATE.selSlot, 1);
      renderHotbar(); renderSurvivalBars();
      return;
    }
    if (held.id === 1132 && STATE.hit) { // Water Bucket
      const px = STATE.hit.x + STATE.hit.nx, py = STATE.hit.y + STATE.hit.ny, pz = STATE.hit.z + STATE.hit.nz;
      setBlockSync(px, py, pz, B.WATER);
      STATE.inv[STATE.selSlot] = { id: 1131, cnt: 1 };
      SFX.splash(); renderHotbar(); return;
    }
  }

  // 3. Interact with block (Crafting Table, Furnace, Chest, Bed, TNT)
  if (!STATE.hit) return;
  const h = STATE.hit;
  const bd = BLOCK_DEF[h.id];
  if (bd && bd.interact && !STATE.player.sneak) {
    if (bd.interact === 'craft') { openInventory('craft3'); return; }
    if (bd.interact === 'furnace') { openFurnace(`${h.x},${h.y},${h.z}`); return; }
    if (bd.interact === 'chest') { openChest(`${h.x},${h.y},${h.z}`); return; }
    if (bd.interact === 'bed') {
      STATE.player.spawnX = h.x + 0.5; STATE.player.spawnY = h.y + 1.2; STATE.player.spawnZ = h.z + 0.5;
      if (STATE.dayTime > 0.48 && STATE.dayTime < 0.96) {
        STATE.dayTime = 0.08;
        STATE.mobs = STATE.mobs.filter(m => !m.hostile);
        addChat('🌅 Chào buổi sáng! Đã đặt điểm hồi sinh tại giường.');
      } else {
        addChat('🛏 Đã đặt điểm hồi sinh! Bạn chỉ ngủ được khi trời tối.');
      }
      return;
    }
    if (bd.interact === 'tnt') {
      triggerExplosion(h.x+0.5, h.y+0.5, h.z+0.5, 3.5);
      return;
    }
  }

  // 4. Bucket scoop water
  if (held && held.id === 1131) {
    const px = h.x + h.nx, py = h.y + h.ny, pz = h.z + h.nz;
    if (STATE.world.getBlock(px,py,pz) === B.WATER) {
      setBlockSync(px,py,pz,B.AIR);
      STATE.inv[STATE.selSlot] = { id: 1132, cnt: 1 };
      SFX.splash(); renderHotbar(); return;
    }
  }

  // 5. Place block
  if (held && isBlock(held.id)) {
    const px = h.x + h.nx, py = h.y + h.ny, pz = h.z + h.nz;
    if (py < 0 || py >= CHUNK_H) return;
    // Prevent placing inside player bounding box
    if (BLOCK_DEF[held.id].solid &&
        px+1 > STATE.player.x-0.3 && px < STATE.player.x+0.3 &&
        py+1 > STATE.player.y && py < STATE.player.y+1.8 &&
        pz+1 > STATE.player.z-0.3 && pz < STATE.player.z+0.3) return;
    setBlockSync(px, py, pz, held.id);
    if (held.id === B.CHEST) STATE.world.chests.set(`${px},${py},${pz}`, new Array(27).fill(null));
    if (held.id === B.FURNACE) STATE.world.furnaces.set(`${px},${py},${pz}`, {in:null,fuel:null,out:null,burn:0,burnMax:0,prog:0});
    if (STATE.gamemode !== 'creative') consumeSlot(STATE.selSlot, 1);
    SFX.place();
    renderHotbar();
  }
}

function setBlockSync(x, y, z, id, fromRemote=false) {
  STATE.world.setBlock(x, y, z, id, true);
  if (!fromRemote) MP.send({ t:'blk', x, y, z, id });
}

function breakBlockAt(h) {
  const bd = BLOCK_DEF[h.id];
  if (!bd || bd.unbreakable) return;
  const x=h.x, y=h.y, z=h.z;
  setBlockSync(x, y, z, B.AIR);
  SFX.breakBlock(bd.step);
  // Particles colored by block
  const col = sampleBlockColor(bd.top);
  spawnBurst(x+0.5, y+0.5, z+0.5, col, 12);
  if (STATE.gamemode !== 'creative') {
    if (bd.drop) spawnDrop(x+0.5, y+0.4, z+0.5, bd.drop, bd.dropCount || 1);
    else if (h.id === B.OAK_LEAVES && Math.random() < 0.14) spawnDrop(x+0.5, y+0.4, z+0.5, 1037, 1); // apple!
    else if (h.id === B.TALL_GRASS && Math.random() < 0.35) spawnDrop(x+0.5, y+0.4, z+0.5, 1030, 1);
    damageTool(STATE.selSlot);
    STATE.player.food = Math.max(0, STATE.player.food - 0.08);
  }
}

function sampleBlockColor(tid) {
  const [ox, oy] = tilePos(tid);
  const d = actx.getImageData(ox+8, oy+8, 1, 1).data;
  return [d[0]/255, d[1]/255, d[2]/255];
}
function spawnBurst(x, y, z, col, cnt=8, lit=false) {
  for (let i=0;i<cnt;i++) {
    STATE.particles.push({
      x: x+(Math.random()-0.5)*0.5, y: y+(Math.random()-0.5)*0.5, z: z+(Math.random()-0.5)*0.5,
      vx:(Math.random()-0.5)*4.2, vy:1.8+Math.random()*3.2, vz:(Math.random()-0.5)*4.2,
      s: 0.08 + Math.random()*0.10, c: col, life: 0.55 + Math.random()*0.4, lit
    });
  }
}
function spawnDrop(x, y, z, id, cnt=1) {
  if (!id || cnt <= 0) return;
  STATE.drops.push({ id, cnt, x, y, z, vy: 2.5, phase: Math.random()*6.28, age: 0 });
}
function triggerExplosion(cx, cy, cz, rad=3.2) {
  SFX.explode();
  spawnBurst(cx, cy, cz, [1.0,0.85,0.25], 24, true);
  spawnBurst(cx, cy, cz, [0.45,0.45,0.45], 20, false);
  const ir = Math.ceil(rad);
  for (let dx=-ir;dx<=ir;dx++) for (let dy=-ir;dy<=ir;dy++) for (let dz=-ir;dz<=ir;dz++) {
    if (dx*dx+dy*dy+dz*dz <= rad*rad) {
      const bx=Math.floor(cx)+dx, by=Math.floor(cy)+dy, bz=Math.floor(cz)+dz;
      const id = STATE.world.getBlock(bx,by,bz);
      if (id && id !== B.BEDROCK && id !== B.OBSIDIAN) {
        if (Math.random() < 0.35 && BLOCK_DEF[id]?.drop) spawnDrop(bx+0.5,by+0.5,bz+0.5,BLOCK_DEF[id].drop,1);
        setBlockSync(bx,by,bz,B.AIR);
      }
    }
  }
  const pd = Math.hypot(STATE.player.x-cx, STATE.player.y+1-cy, STATE.player.z-cz);
  if (pd < rad + 2.2) hurtPlayer(Math.round((rad + 2.2 - pd) * 3.5));
}

// Inventory helpers
function addToInventory(id, cnt=1, dur=0) {
  const maxS = getMaxStack(id);
  let left = cnt;
  if (maxS > 1) {
    for (let i=0;i<36 && left>0;i++) {
      if (STATE.inv[i] && STATE.inv[i].id === id && STATE.inv[i].cnt < maxS) {
        const take = Math.min(left, maxS - STATE.inv[i].cnt);
        STATE.inv[i].cnt += take; left -= take;
      }
    }
  }
  for (let i=0;i<36 && left>0;i++) {
    if (!STATE.inv[i]) {
      const take = Math.min(left, maxS);
      STATE.inv[i] = { id, cnt: take, dur: dur || getMeta(id)?.dur || 0 };
      left -= take;
    }
  }
  return cnt - left;
}
function countInInv(id, matchPlanks=false) {
  let c = 0;
  for (const s of STATE.inv) {
    if (!s) continue;
    if (s.id === id || (matchPlanks && PLANK_IDS.includes(id) && PLANK_IDS.includes(s.id))) c += s.cnt;
  }
  return c;
}
function consumeFromInv(id, cnt, matchPlanks=false) {
  let left = cnt;
  for (let i=0;i<36 && left>0;i++) {
    const s = STATE.inv[i];
    if (!s) continue;
    if (s.id === id || (matchPlanks && PLANK_IDS.includes(id) && PLANK_IDS.includes(s.id))) {
      const take = Math.min(left, s.cnt);
      s.cnt -= take; left -= take;
      if (s.cnt <= 0) STATE.inv[i] = null;
    }
  }
}
function consumeSlot(idx, cnt=1) {
  const s = STATE.inv[idx];
  if (!s) return;
  s.cnt -= cnt;
  if (s.cnt <= 0) STATE.inv[idx] = null;
}
function damageTool(idx) {
  if (STATE.gamemode === 'creative') return;
  const s = STATE.inv[idx];
  if (!s) return;
  const m = getMeta(s.id);
  if (m && m.dur) {
    s.dur = (s.dur !== undefined ? s.dur : m.dur) - 1;
    if (s.dur <= 0) { STATE.inv[idx] = null; SFX.breakBlock('wood'); }
    renderHotbar();
  }
}
function getArmorPoints() {
  let pts = 0;
  for (const a of STATE.armor) if (a) pts += (getMeta(a.id)?.armorVal || 0);
  if (STATE.offhand && STATE.offhand.id === 1130) pts += 2;
  return Math.min(20, pts);
}
function hurtPlayer(rawDmg) {
  if (STATE.gamemode === 'creative' || STATE.player.invuln > 0 || STATE.mode !== 'play') return;
  const red = 1 - getArmorPoints() * 0.032;
  const dmg = Math.max(1, Math.round(rawDmg * red));
  STATE.player.hp = Math.max(0, STATE.player.hp - dmg);
  STATE.player.invuln = 0.55;
  SFX.hurt();
  const fl = document.getElementById('hurtFlash');
  fl.style.background = 'rgba(210,20,20,0.45)';
  setTimeout(()=>{ fl.style.background = 'rgba(210,20,20,0)'; }, 180);
  renderSurvivalBars();
  if (STATE.player.hp <= 0) {
    STATE.mode = 'dead';
    document.exitPointerLock?.();
    document.getElementById('deathScore').textContent = 'Cấp độ XP: ' + STATE.player.level;
    document.getElementById('deathModal').style.display = 'flex';
  }
}
function addXP(amt) {
  STATE.player.xp += amt;
  while (STATE.player.xp >= 20 + STATE.player.level * 10) {
    STATE.player.xp -= (20 + STATE.player.level * 10);
    STATE.player.level++;
    SFX.pickup();
  }
  renderSurvivalBars();
}
function addEffect(id, name, sec, color) {
  const ex = STATE.effects.find(e => e.id === id);
  if (ex) { ex.left = Math.max(ex.left, sec); return; }
  STATE.effects.push({ id, name, left: sec, color });
  renderEffectsUI();
}

// ============================================================
// MOBS SPAWN & SIMPLE SMART AI
// ============================================================
function spawnMobNear(hostile) {
  const a = Math.random() * Math.PI * 2;
  const d = 14 + Math.random() * 20;
  const mx = Math.floor(STATE.player.x + Math.cos(a)*d);
  const mz = Math.floor(STATE.player.z + Math.sin(a)*d);
  const my = STATE.world.getSurfaceY(mx, mz);
  if (my <= SEA_LEVEL) return;
  const passiveTypes = [
    { type:'pig', hp:10, w:0.8, h:0.9, drops:[[1033,2]] },
    { type:'cow', hp:12, w:0.9, h:1.3, drops:[[1035,2],[1014,1]] },
    { type:'sheep', hp:10, w:0.9, h:1.2, drops:[[B.WOOL_WHITE,2],[1033,1]] },
    { type:'chicken', hp:6, w:0.6, h:0.7, drops:[[1015,2]] },
  ];
  const hostTypes = [
    { type:'zombie', hp:18, w:0.7, h:1.8, dmg:3, drops:[[1037,1]] },
    { type:'skeleton', hp:15, w:0.6, h:1.8, dmg:3, drops:[[1012,2]] },
    { type:'creeper', hp:16, w:0.7, h:1.7, dmg:0, drops:[[1011,2]] },
    { type:'spider', hp:14, w:1.1, h:0.7, dmg:2, poison:true, drops:[[1013,2]] },
  ];
  const pool = hostile ? hostTypes : passiveTypes;
  const spec = pool[Math.floor(Math.random()*pool.length)];
  STATE.mobs.push({
    ...spec, hostile, x:mx+0.5, y:my+0.1, z:mz+0.5,
    vx:0, vy:0, vz:0, yaw:Math.random()*6.28, walk:0, spdRatio:0,
    timer:1+Math.random()*3, hurt:0, fuse:0, atkCd:0
  });
}
function updateMobs(dt) {
  const isNight = Math.sin(STATE.dayTime * Math.PI * 2) < -0.05;
  if (STATE.mobs.length < 18 && Math.random() < dt * 0.7) {
    spawnMobNear(isNight && STATE.gamemode === 'survival' && Math.random() < 0.55);
  }
  const px = STATE.player.x, py = STATE.player.y, pz = STATE.player.z;
  for (let i=STATE.mobs.length-1; i>=0; i--) {
    const m = STATE.mobs[i];
    const dist = Math.hypot(m.x-px, m.z-pz);
    if (dist > 64) { STATE.mobs.splice(i,1); continue; }
    if (m.hurt > 0) m.hurt -= dt;
    if (m.atkCd > 0) m.atkCd -= dt;

    // Daytime sun gently weakens zombies/skeletons outside
    let tx=0, tz=0, spd=0;
    if (m.hostile && STATE.gamemode === 'survival' && dist < 18) {
      m.yaw = Math.atan2(px - m.x, pz - m.z);
      if (m.type === 'creeper' && dist < 2.8) {
        m.fuse += dt;
        if (m.fuse >= 1.45) { triggerExplosion(m.x, m.y+0.8, m.z, 3.0); STATE.mobs.splice(i,1); continue; }
      } else {
        m.fuse = Math.max(0, m.fuse - dt);
        spd = m.type === 'spider' ? 3.1 : 2.1;
        tx = Math.sin(m.yaw)*spd; tz = Math.cos(m.yaw)*spd;
        if (dist < 1.6 && Math.abs(m.y-py)<1.8 && m.atkCd <= 0) {
          hurtPlayer(m.dmg); m.atkCd = 1.1;
          if (m.poison) addEffect('poison','Poison',12,'#55b832');
        }
      }
    } else {
      m.timer -= dt;
      if (m.timer <= 0) { m.timer = 2 + Math.random()*3; m.yaw = Math.random()*6.28; m.moving = Math.random() > 0.35; }
      if (m.moving) { spd = 1.3; tx = Math.sin(m.yaw)*spd; tz = Math.cos(m.yaw)*spd; }
    }
    m.vx += (tx - m.vx) * Math.min(1, dt * 6);
    m.vz += (tz - m.vz) * Math.min(1, dt * 6);
    m.vy -= 22 * dt;
    // Step/hop over 1-block ledge
    const nx = m.x + m.vx * dt, nz = m.z + m.vz * dt;
    const hitF = isSolid(STATE.world.getBlock(nx, m.y+0.3, nz));
    if (hitF && !isSolid(STATE.world.getBlock(nx, m.y+1.3, nz)) && m.onGround) {
      m.vy = 7.6;
    } else if (!hitF) {
      m.x = nx; m.z = nz;
    }
    const ny = m.y + m.vy * dt;
    if (m.vy <= 0 && isSolid(STATE.world.getBlock(m.x, ny, m.z))) {
      m.y = Math.floor(ny) + 1.0; m.vy = 0; m.onGround = true;
    } else { m.y = ny; m.onGround = false; }
    m.spdRatio = Math.min(1, Math.hypot(m.vx, m.vz) / 2.2);
    m.walk += dt * 7 * m.spdRatio;
  }
}

// ============================================================
// UI RENDERING: HUD, HOTBAR, INVENTORY (IMAGE 2), FURNACE, CHEST
// ============================================================
function renderHotbar() {
  const hb = document.getElementById('hotbar');
  hb.innerHTML = '';
  for (let i=0;i<9;i++) {
    const sl = document.createElement('div');
    sl.className = 'hot-slot' + (i === STATE.selSlot ? ' selected' : '');
    const item = STATE.inv[i];
    if (item && item.id) {
      sl.appendChild(getItemIconCanvas(item.id));
      if (item.cnt > 1) {
        const c = document.createElement('div'); c.className='slot-count'; c.textContent=item.cnt; sl.appendChild(c);
      }
      const m = getMeta(item.id);
      if (m && m.dur && item.dur !== undefined && item.dur < m.dur) {
        const pct = Math.max(0, item.dur/m.dur);
        const bar = document.createElement('div'); bar.className='slot-dur';
        const f = document.createElement('div'); f.className='slot-dur-fill';
        f.style.width = (pct*100)+'%';
        f.style.background = pct>0.5?'#38e024':pct>0.25?'#ffd426':'#e82828';
        bar.appendChild(f); sl.appendChild(bar);
      }
    }
    sl.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); SFX.click();
      STATE.selSlot = i; renderHotbar(); showHeldToast();
    });
    hb.appendChild(sl);
  }
  // 10th button '...' (Image 1) to open Inventory!
  const more = document.createElement('div');
  more.className = 'hot-slot';
  more.id = 'invOpenBtn';
  more.textContent = '⋯';
  more.title = 'Mở kho đồ';
  more.addEventListener('pointerdown', (e) => { e.stopPropagation(); SFX.click(); toggleInventory(); });
  hb.appendChild(more);
}
let heldToastT = null;
function showHeldToast() {
  const el = document.getElementById('heldItemName');
  const it = STATE.getHeldItem();
  if (!it) { el.style.opacity = 0; return; }
  el.textContent = getName(it.id);
  el.style.opacity = 1;
  clearTimeout(heldToastT);
  heldToastT = setTimeout(()=>{ el.style.opacity = 0; }, 1700);
}

function makeSvgIcon(type, fill) {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox','0 0 10 10'); s.classList.add('stat-icon');
  const r = (x,y,w,h,c)=>{ const e=document.createElementNS(ns,'rect'); e.setAttribute('x',x);e.setAttribute('y',y);e.setAttribute('width',w);e.setAttribute('height',h);e.setAttribute('fill',c);s.appendChild(e); };
  if (type==='heart') {
    r(1,2,3,4,'#181818'); r(5,2,3,4,'#181818'); r(2,5,5,3,'#181818'); r(4,7,1,2,'#181818');
    if (fill>0) { r(2,3,2,2,'#e52222'); if (fill>=2) r(5,3,2,2,'#e52222'); r(3,5,fill>=2?3:2,2,'#e52222'); r(2,3,1,1,'#ff9898'); }
  } else if (type==='food') {
    r(2,2,5,4,'#181818'); r(6,6,2,2,'#181818');
    if (fill>0) { r(2,2,fill>=2?4:2,3,'#b8682c'); r(3,3,1,1,'#e69b54'); r(6,6,1,1,'#ded8c8'); }
  } else if (type==='armor') {
    r(1,1,8,8,'#222');
    if (fill>0) { r(2,2,fill>=2?6:3,6,'#cbd2dc'); r(3,2,fill>=2?4:2,2,'#eef2f8'); }
  } else if (type==='air') {
    if (fill>0) { r(2,2,6,6,'#1f5f9e'); r(3,3,4,4,'#64c4ff'); r(3,3,2,2,'#dff6ff'); }
  }
  return s;
}
function renderSurvivalBars() {
  const wrap = document.getElementById('survivalBars');
  wrap.style.display = STATE.gamemode === 'creative' ? 'none' : 'flex';
  if (STATE.gamemode === 'creative') return;
  const hb = document.getElementById('heartBar'); hb.innerHTML='';
  const fb = document.getElementById('foodBar'); fb.innerHTML='';
  const ab = document.getElementById('armorBar'); ab.innerHTML='';
  const airb = document.getElementById('airBar'); airb.innerHTML='';
  const arm = getArmorPoints();
  for (let i=0;i<10;i++) {
    hb.appendChild(makeSvgIcon('heart', STATE.player.hp >= (i+1)*2 ? 2 : STATE.player.hp >= i*2+1 ? 1 : 0));
    fb.appendChild(makeSvgIcon('food', STATE.player.food >= (i+1)*2 ? 2 : STATE.player.food >= i*2+1 ? 1 : 0));
    if (arm > 0) ab.appendChild(makeSvgIcon('armor', arm >= (i+1)*2 ? 2 : arm >= i*2+1 ? 1 : 0));
    if (STATE.inWater || STATE.player.air < 20) airb.appendChild(makeSvgIcon('air', STATE.player.air >= (i+1)*2 ? 2 : 0));
  }
  const need = 20 + STATE.player.level * 10;
  document.getElementById('xpFill').style.width = Math.min(100, (STATE.player.xp/need)*100)+'%';
  const xl = document.getElementById('xpLvl');
  xl.style.display = STATE.player.level > 0 ? 'block' : 'none';
  xl.textContent = STATE.player.level;
}

function renderEffectsUI() {
  const h = document.getElementById('hudEffects');
  const iv = document.getElementById('invEffectsPanel');
  h.innerHTML = ''; iv.innerHTML = '';
  for (const e of STATE.effects) {
    const mm = Math.floor(e.left / 60), ss = String(Math.floor(e.left % 60)).padStart(2,'0');
    const icon = e.id==='poison'?'🧪':e.id==='water_breath'?'🫧':e.id==='regen'?'❤️':'✨';
    const hp = document.createElement('div'); hp.className='hud-eff-pill';
    hp.style.borderColor = e.color; hp.innerHTML = `${icon} ${mm}:${ss}`;
    h.appendChild(hp);
    const ip = document.createElement('div'); ip.className='inv-eff-box';
    ip.innerHTML = `<span style="font-size:18px">${icon}</span><div><div style="color:${e.color}">${e.name}</div><div class="inv-eff-time">${mm}:${ss}</div></div>`;
    iv.appendChild(ip);
  }
}

// Inventory Interaction State
let INV_UI = {
  subMode: 'craft2', // craft2 | craft3 | furnace | chest
  activeKey: null,
  craftSlots: new Array(9).fill(null),
  craftOut: null,
  picked: null, // {from:'inv'|'armor'|'off'|'craft'|'chest'|'fIn'|'fFuel'|'fOut', idx}
  recCat: 'all',
  craftableOnly: false,
  recQuery: '',
};

function toggleInventory() {
  if (STATE.mode === 'inv') closeInventory();
  else openInventory('craft2');
}
function openInventory(sub='craft2') {
  INV_UI.subMode = sub;
  INV_UI.picked = null;
  STATE.mode = 'inv';
  document.exitPointerLock?.();
  document.getElementById('invOverlay').style.display = 'flex';
  document.getElementById('invTopRow').style.display = (sub==='craft2'||sub==='craft3') ? 'flex' : 'none';
  document.getElementById('furnaceSection').style.display = sub==='furnace' ? 'flex' : 'none';
  document.getElementById('chestSection').style.display = sub==='chest' ? 'flex' : 'none';
  document.getElementById('recipeBookPanel').style.display = (sub==='craft2'||sub==='craft3') ? 'flex' : 'none';
  document.getElementById('invCraftTitle').textContent = sub==='craft3' ? 'Bàn chế tạo 3×3' : 'Chế tạo 2×2';
  document.getElementById('playerNameLbl').textContent = STATE.playerName;
  renderInvAll();
}
function openFurnace(key) {
  INV_UI.activeKey = key;
  if (!STATE.world.furnaces.has(key)) STATE.world.furnaces.set(key, {in:null,fuel:null,out:null,burn:0,burnMax:0,prog:0});
  openInventory('furnace');
}
function openChest(key) {
  INV_UI.activeKey = key;
  if (!STATE.world.chests.has(key)) STATE.world.chests.set(key, new Array(27).fill(null));
  openInventory('chest');
}
function closeInventory() {
  // Return any items left in crafting grid back to inventory
  for (let i=0;i<INV_UI.craftSlots.length;i++) {
    if (INV_UI.craftSlots[i]) { addToInventory(INV_UI.craftSlots[i].id, INV_UI.craftSlots[i].cnt, INV_UI.craftSlots[i].dur); INV_UI.craftSlots[i]=null; }
  }
  INV_UI.picked = null;
  document.getElementById('invOverlay').style.display = 'none';
  document.getElementById('itemTooltip').style.display = 'none';
  STATE.mode = 'play';
  renderHotbar(); renderSurvivalBars();
}

function getSlotRef(loc) {
  if (loc.from==='inv') return STATE.inv[loc.idx];
  if (loc.from==='armor') return STATE.armor[loc.idx];
  if (loc.from==='off') return STATE.offhand;
  if (loc.from==='craft') return INV_UI.craftSlots[loc.idx];
  if (loc.from==='chest') return STATE.world.chests.get(INV_UI.activeKey)?.[loc.idx];
  if (loc.from==='fIn') return STATE.world.furnaces.get(INV_UI.activeKey)?.in;
  if (loc.from==='fFuel') return STATE.world.furnaces.get(INV_UI.activeKey)?.fuel;
  if (loc.from==='fOut') return STATE.world.furnaces.get(INV_UI.activeKey)?.out;
  return null;
}
function setSlotRef(loc, val) {
  if (loc.from==='inv') STATE.inv[loc.idx] = val;
  else if (loc.from==='armor') STATE.armor[loc.idx] = val;
  else if (loc.from==='off') STATE.offhand = val;
  else if (loc.from==='craft') INV_UI.craftSlots[loc.idx] = val;
  else if (loc.from==='chest') { const c=STATE.world.chests.get(INV_UI.activeKey); if(c) c[loc.idx]=val; }
  else if (loc.from==='fIn') { const f=STATE.world.furnaces.get(INV_UI.activeKey); if(f) f.in=val; }
  else if (loc.from==='fFuel') { const f=STATE.world.furnaces.get(INV_UI.activeKey); if(f) f.fuel=val; }
  else if (loc.from==='fOut') { const f=STATE.world.furnaces.get(INV_UI.activeKey); if(f) f.out=val; }
}

function onSlotClick(loc) {
  SFX.click();
  if (loc.from === 'craftOut') {
    if (!INV_UI.craftOut) return;
    const r = INV_UI.craftOut;
    const added = addToInventory(r.out[0], r.out[1]);
    if (added > 0) {
      for (const req of r.req) consumeCraftGrid(req[0], req[1], !!r.altPlanks);
      SFX.craft();
      evalCraftGrid();
      renderInvAll();
    }
    return;
  }
  const cur = getSlotRef(loc);
  if (!INV_UI.picked) {
    if (cur) {
      INV_UI.picked = loc;
      showTooltip(cur);
    }
  } else {
    const pLoc = INV_UI.picked;
    if (pLoc.from === loc.from && pLoc.idx === loc.idx) {
      INV_UI.picked = null;
    } else {
      const pItem = getSlotRef(pLoc);
      // Enforce armor slot restriction
      if (loc.from === 'armor' && pItem) {
        const m = getMeta(pItem.id);
        if (!m || m.armorSlot !== loc.idx) { INV_UI.picked = null; renderInvAll(); return; }
      }
      if (pItem && cur && pItem.id === cur.id && getMaxStack(pItem.id) > 1) {
        const take = Math.min(pItem.cnt, getMaxStack(pItem.id) - cur.cnt);
        cur.cnt += take; pItem.cnt -= take;
        if (pItem.cnt <= 0) setSlotRef(pLoc, null);
      } else {
        setSlotRef(loc, pItem);
        setSlotRef(pLoc, cur);
      }
      INV_UI.picked = null;
      evalCraftGrid();
    }
  }
  renderInvAll();
}

function makeSlotEl(loc, item, extraClass='', placeholder='') {
  const el = document.createElement('div');
  el.className = 'inv-slot ' + extraClass;
  if (INV_UI.picked && INV_UI.picked.from===loc.from && INV_UI.picked.idx===loc.idx) el.classList.add('picked');
  if (!item && placeholder) { el.classList.add('armor-empty'); el.dataset.ph = placeholder; }
  if (item && item.id) {
    el.appendChild(getItemIconCanvas(item.id));
    if (item.cnt > 1) {
      const c = document.createElement('div'); c.className='slot-count'; c.textContent=item.cnt; el.appendChild(c);
    }
    const m = getMeta(item.id);
    if (m && m.dur && item.dur !== undefined && item.dur < m.dur) {
      const pct = Math.max(0, item.dur/m.dur);
      const bar = document.createElement('div'); bar.className='slot-dur';
      const f = document.createElement('div'); f.className='slot-dur-fill';
      f.style.width=(pct*100)+'%'; f.style.background=pct>0.5?'#38e024':pct>0.25?'#ffd426':'#e82828';
      bar.appendChild(f); el.appendChild(bar);
    }
  }
  el.addEventListener('click', (e)=>{ e.stopPropagation(); onSlotClick(loc); });
  return el;
}

function evalCraftGrid() {
  INV_UI.craftOut = null;
  const maxSlots = INV_UI.subMode === 'craft3' ? 9 : 4;
  const counts = {};
  let plankSum = 0;
  for (let i=0;i<maxSlots;i++) {
    const s = INV_UI.craftSlots[i];
    if (!s) continue;
    counts[s.id] = (counts[s.id]||0) + 1;
    if (PLANK_IDS.includes(s.id)) plankSum++;
  }
  for (const r of RECIPES) {
    if (r.needTable && INV_UI.subMode !== 'craft3') continue;
    const ok = r.req.every(([rid, rcnt]) => {
      if (r.altPlanks && PLANK_IDS.includes(rid)) return plankSum >= rcnt;
      return (counts[rid]||0) >= rcnt;
    });
    if (ok) { INV_UI.craftOut = r; break; }
  }
}
function consumeCraftGrid(id, cnt, altPlanks) {
  let left = cnt;
  for (let i=0;i<9 && left>0;i++) {
    const s = INV_UI.craftSlots[i];
    if (!s) continue;
    if (s.id===id || (altPlanks && PLANK_IDS.includes(id) && PLANK_IDS.includes(s.id))) {
      s.cnt -= 1; left--;
      if (s.cnt<=0) INV_UI.craftSlots[i]=null;
    }
  }
}

function showTooltip(item) {
  const tip = document.getElementById('itemTooltip');
  if (!item) { tip.style.display='none'; return; }
  const m = getMeta(item.id);
  tip.innerHTML = `<b style="color:#ffea70">${getName(item.id)}</b>${m?.dmg?`<br>Sát thương: ${m.dmg}`:''}${m?.armorVal?`<br>Giáp: +${m.armorVal}`:''}${m?.food?`<br>Thức ăn: +${m.food}`:''}`;
  tip.style.display = 'block';
  tip.style.left = '12px'; tip.style.top = '12px';
}

function drawAvatarPreview() {
  const cv = document.getElementById('avatarPreview');
  const ctx = cv.getContext('2d');
  ctx.clearRect(0,0,96,136);
  ctx.fillStyle = '#050505'; ctx.fillRect(0,0,96,136);
  // Subtle spotlight floor
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(20, 118, 56, 8);
  const bodyCol = STATE.armor[1] ? getMeta(STATE.armor[1].id)?.color : '#1b1d24';
  const legCol  = STATE.armor[2] ? getMeta(STATE.armor[2].id)?.color : '#283052';
  const bootCol = STATE.armor[3] ? getMeta(STATE.armor[3].id)?.color : '#1e1e22';
  const helmCol = STATE.armor[0] ? getMeta(STATE.armor[0].id)?.color : null;
  // Head
  ctx.fillStyle = '#ebc5a0'; ctx.fillRect(32, 16, 32, 30);
  ctx.fillStyle = '#231a16'; ctx.fillRect(32, 12, 32, 12); // hair
  ctx.fillStyle = '#181818'; ctx.fillRect(38, 28, 6, 5); ctx.fillRect(52, 28, 6, 5);
  ctx.fillStyle = '#9c6f52'; ctx.fillRect(42, 38, 12, 3);
  if (helmCol) {
    ctx.fillStyle = helmCol; ctx.fillRect(30, 11, 36, 15);
    ctx.fillRect(30, 22, 6, 14); ctx.fillRect(60, 22, 6, 14);
  }
  // Body + Arms
  ctx.fillStyle = bodyCol; ctx.fillRect(32, 46, 32, 42);
  ctx.fillStyle = '#38d86b'; ctx.fillRect(42, 60, 12, 12); // emerald emblem
  ctx.fillStyle = '#ebc5a0'; ctx.fillRect(18, 46, 14, 38); ctx.fillRect(64, 46, 14, 38);
  ctx.fillStyle = '#1a1a1d'; ctx.fillRect(18, 46, 14, 14); ctx.fillRect(64, 46, 14, 14); // dark sleeve cuff matching arm!
  // Legs + Boots
  ctx.fillStyle = legCol; ctx.fillRect(32, 88, 15, 34); ctx.fillRect(49, 88, 15, 34);
  ctx.fillStyle = bootCol; ctx.fillRect(32, 110, 15, 12); ctx.fillRect(49, 110, 15, 12);
  // Held item mini icon
  const held = STATE.getHeldItem();
  if (held && held.id) {
    ctx.drawImage(getItemIconCanvas(held.id), 4, 54, 24, 24);
  }
}

function renderRecipeBook() {
  const grid = document.getElementById('recipeGrid');
  grid.innerHTML = '';
  const q = INV_UI.recQuery.trim().toLowerCase();
  const hint = document.getElementById('recipeHint');
  for (const r of RECIPES) {
    if (INV_UI.recCat !== 'all') {
      const cat = r.cat || getMeta(r.out[0])?.cat || 'blocks';
      if (cat !== INV_UI.recCat) continue;
    }
    const nm = getName(r.out[0]).toLowerCase();
    if (q && !nm.includes(q)) continue;
    const hasMats = r.req.every(([rid, rcnt]) => countInInv(rid, !!r.altPlanks) >= rcnt);
    const needTblOk = !r.needTable || INV_UI.subMode === 'craft3';
    if (INV_UI.craftableOnly && (!hasMats || !needTblOk)) continue;

    const el = document.createElement('div');
    el.className = 'rec-slot ' + ((hasMats && needTblOk) ? 'can-craft' : 'locked');
    el.appendChild(getItemIconCanvas(r.out[0]));
    if (r.out[1] > 1) {
      const c = document.createElement('div'); c.className='slot-count'; c.textContent=r.out[1]; el.appendChild(c);
    }
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const reqStr = r.req.map(([id,cnt])=>`${cnt}x ${getName(id)}`).join(' + ');
      if (!needTblOk) {
        hint.textContent = `${getName(r.out[0])}: Cần Bàn chế tạo 3×3! (${reqStr})`;
        return;
      }
      if (!hasMats) {
        hint.textContent = `Thiếu nguyên liệu: ${reqStr}`;
        return;
      }
      for (const [id, cnt] of r.req) consumeFromInv(id, cnt, !!r.altPlanks);
      addToInventory(r.out[0], r.out[1]);
      SFX.craft();
      hint.textContent = `✅ Đã chế tạo ${r.out[1]}x ${getName(r.out[0])}!`;
      renderInvAll();
    });
    grid.appendChild(el);
  }
}

function renderInvAll() {
  renderEffectsUI();
  // Armor 4 slots
  const ac = document.getElementById('armorCol'); ac.innerHTML='';
  const phs = ['🪖','🥋','👖','👢'];
  for (let i=0;i<4;i++) ac.appendChild(makeSlotEl({from:'armor',idx:i}, STATE.armor[i], '', phs[i]));
  drawAvatarPreview();
  // Offhand
  const oh = document.getElementById('offhandSlotWrap'); oh.innerHTML='';
  oh.appendChild(makeSlotEl({from:'off',idx:0}, STATE.offhand, '', '🛡'));
  // Crafting grid 2x2 or 3x3
  const cg = document.getElementById('craftGrid'); cg.innerHTML='';
  const is3 = INV_UI.subMode === 'craft3';
  cg.className = is3 ? 'grid-3x3' : '';
  const n = is3 ? 9 : 4;
  for (let i=0;i<n;i++) cg.appendChild(makeSlotEl({from:'craft',idx:i}, INV_UI.craftSlots[i]));
  const co = document.getElementById('craftOutputWrap'); co.innerHTML='';
  co.appendChild(makeSlotEl({from:'craftOut',idx:0}, INV_UI.craftOut ? {id:INV_UI.craftOut.out[0], cnt:INV_UI.craftOut.out[1]} : null));
  // Furnace
  if (INV_UI.subMode === 'furnace') {
    const f = STATE.world.furnaces.get(INV_UI.activeKey) || {in:null,fuel:null,out:null,burn:0,prog:0};
    document.getElementById('fInWrap').innerHTML=''; document.getElementById('fInWrap').appendChild(makeSlotEl({from:'fIn',idx:0}, f.in));
    document.getElementById('fFuelWrap').innerHTML=''; document.getElementById('fFuelWrap').appendChild(makeSlotEl({from:'fFuel',idx:0}, f.fuel));
    document.getElementById('fOutWrap').innerHTML=''; document.getElementById('fOutWrap').appendChild(makeSlotEl({from:'fOut',idx:0}, f.out));
    document.getElementById('furnaceFlame').classList.toggle('lit', f.burn > 0);
    document.getElementById('furnaceBarFill').style.width = Math.min(100, f.prog * 20)+'%';
    document.getElementById('furnacePct').textContent = Math.min(100, Math.round(f.prog * 20))+'%';
  }
  // Chest
  if (INV_UI.subMode === 'chest') {
    const ch = STATE.world.chests.get(INV_UI.activeKey) || [];
    const cgrid = document.getElementById('chestGrid'); cgrid.innerHTML='';
    for (let i=0;i<27;i++) cgrid.appendChild(makeSlotEl({from:'chest',idx:i}, ch[i]));
  }
  // Main 27 + Hotbar 9
  const mg = document.getElementById('invMainGrid'); mg.innerHTML='';
  for (let i=9;i<36;i++) mg.appendChild(makeSlotEl({from:'inv',idx:i}, STATE.inv[i]));
  const hg = document.getElementById('invHotbarGrid'); hg.innerHTML='';
  for (let i=0;i<9;i++) hg.appendChild(makeSlotEl({from:'inv',idx:i}, STATE.inv[i]));
  renderRecipeBook();
}

// ============================================================
// MULTIPLAYER (4 REAL MODES: OFFLINE WEBRTC P2P, PEERJS 4-DIGIT, WS, TAB SYNC)
// ============================================================
const MP = {
  mode: null, // 'rtc' | 'peer' | 'ws' | 'tab'
  pc: null, dc: null,
  peer: null, conns: [],
  ws: null, bc: null,
  id: 'P' + Math.floor(Math.random()*99999),
  syncT: 0,
  setStatus(msg) {
    const el = document.getElementById('mpStatus');
    if (el) el.textContent = 'Trạng thái: ' + msg;
  },
  onMsg(msg) {
    if (!msg || msg.from === this.id) return;
    if (msg.t === 'pos') {
      STATE.peers.set(msg.from, { ...msg, lastSeen: performance.now() });
    } else if (msg.t === 'blk' && STATE.world) {
      setBlockSync(msg.x, msg.y, msg.z, msg.id, true);
    } else if (msg.t === 'chat') {
      addChat(`${msg.name}: ${msg.text}`);
    } else if (msg.t === 'reqWorld') {
      // Send seed & all deltas to newly joined peer!
      const deltas = [];
      for (const [k, v] of STATE.world.deltas.entries()) deltas.push([k, v]);
      this.send({ t:'syncWorld', seed: STATE.world.seed, deltas });
    } else if (msg.t === 'syncWorld' && STATE.world) {
      if (STATE.world.seed !== msg.seed) {
        STATE.world.seed = msg.seed;
        STATE.world.rng = new WorldRNG(msg.seed);
        for (const ch of STATE.world.chunks.values()) renderer.freeChunkMesh(ch);
        STATE.world.chunks.clear();
      }
      for (const [k, v] of (msg.deltas || [])) STATE.world.deltas.set(k, v);
      for (const ch of STATE.world.chunks.values()) ch.dirty = true;
      addChat('🌐 Đã đồng bộ thế giới với chủ phòng!');
    }
  },
  send(obj) {
    obj.from = this.id;
    const raw = JSON.stringify(obj);
    try {
      if (this.dc && this.dc.readyState === 'open') this.dc.send(raw);
      for (const c of this.conns) if (c.open) c.send(obj);
      if (this.ws && this.ws.readyState === 1) this.ws.send(raw);
      if (this.bc) this.bc.postMessage(obj);
    } catch(e){}
  },
  disconnect() {
    try { this.dc?.close(); this.pc?.close(); } catch(e){}
    try { this.peer?.destroy(); } catch(e){}
    try { this.ws?.close(); } catch(e){}
    try { this.bc?.close(); } catch(e){}
    this.pc=null; this.dc=null; this.peer=null; this.conns=[]; this.ws=null; this.bc=null; this.mode=null;
    STATE.peers.clear();
    this.setStatus('Chưa kết nối (Chơi đơn)');
  },
  // Mode 1: Zero-Server Offline Wi-Fi WebRTC SDP Copy/Paste
  async rtcHost() {
    this.disconnect();
    this.pc = new RTCPeerConnection({ iceServers: [] }); // LAN host candidates work offline!
    this.dc = this.pc.createDataChannel('plc');
    this.setupDC(this.dc, true);
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    await this.waitIce();
    const code = btoa(JSON.stringify(this.pc.localDescription));
    document.getElementById('rtcLocalCode').value = code;
    this.mode = 'rtc';
    this.setStatus('Đã tạo Mã Mời! Gửi mã trên cho bạn bè, sau đó dán Mã Trả Lời của họ vào ô dưới.');
  },
  async rtcAccept() {
    const raw = document.getElementById('rtcRemoteCode').value.trim();
    if (!raw) { alert('Hãy dán mã vào ô bên dưới!'); return; }
    let sdp;
    try { sdp = JSON.parse(atob(raw)); } catch(e) { alert('Mã không hợp lệ!'); return; }
    if (sdp.type === 'offer') {
      // Joining as Client
      this.disconnect();
      this.pc = new RTCPeerConnection({ iceServers: [] });
      this.pc.ondatachannel = (ev) => this.setupDC(ev.channel, false);
      await this.pc.setRemoteDescription(sdp);
      const ans = await this.pc.createAnswer();
      await this.pc.setLocalDescription(ans);
      await this.waitIce();
      document.getElementById('rtcLocalCode').value = btoa(JSON.stringify(this.pc.localDescription));
      this.mode = 'rtc';
      this.setStatus('Đã tạo Mã Trả Lời! Sao chép ô trên gửi ngược lại cho Chủ Phòng.');
    } else if (sdp.type === 'answer' && this.pc) {
      await this.pc.setRemoteDescription(sdp);
      this.setStatus('Đang hoàn tất kết nối LAN trực tiếp...');
    }
  },
  setupDC(dc, isHost) {
    this.dc = dc;
    dc.onopen = () => {
      this.setStatus('✅ Đã kết nối LAN P2P! Có thể đóng hộp thoại và chơi chung.');
      addChat('🌐 Bạn bè đã vào thế giới qua Wi-Fi P2P!');
      if (!isHost) this.send({ t:'reqWorld' });
    };
    dc.onmessage = (e) => { try { this.onMsg(JSON.parse(e.data)); } catch(err){} };
    dc.onclose = () => { this.setStatus('Đã mất kết nối P2P.'); };
  },
  waitIce() {
    return new Promise((res) => {
      if (this.pc.iceGatheringState === 'complete') return res();
      const t = setTimeout(res, 1800);
      this.pc.onicegatheringstatechange = () => {
        if (this.pc.iceGatheringState === 'complete') { clearTimeout(t); res(); }
      };
    });
  },
  // Mode 2: Quick 4-digit Room Code via PeerJS (when Wi-Fi has Internet)
  loadPeerJS() {
    return new Promise((res, rej) => {
      if (window.Peer && !window.__PLC_PEERJS_OFFLINE__) return res();
      if (!navigator.onLine) return rej(new Error('offline'));
      let done = false;
      const s = document.createElement('script');
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        try { s.remove(); } catch(_) {}
        rej(new Error('timeout'));
      }, 4500);
      s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
      s.async = true;
      s.onload = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (window.Peer && !window.__PLC_PEERJS_OFFLINE__) res();
        else rej(new Error('unavailable'));
      };
      s.onerror = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        rej(new Error('network'));
      };
      document.head.appendChild(s);
    });
  },
  async peerHost() {
    this.disconnect();
    this.setStatus('Đang tải kết nối phòng 4 số...');
    try { await this.loadPeerJS(); } catch(e) {
      this.setStatus('Không có Internet để tải PeerJS — hãy dùng tab "Wi-Fi/Offline P2P"!');
      return;
    }
    const code = String(1000 + Math.floor(Math.random()*9000));
    this.peer = new Peer('plc-v1-' + code);
    this.peer.on('open', () => {
      document.getElementById('peerRoomDisplay').textContent = code;
      this.setStatus(`✅ Phòng ${code} sẵn sàng! Bạn bè nhập mã ${code} để vào.`);
    });
    this.peer.on('connection', (c) => {
      this.conns.push(c);
      c.on('open', ()=> addChat('🌐 Có người chơi vừa tham gia phòng '+code+'!'));
      c.on('data', (d)=> this.onMsg(d));
    });
    this.peer.on('error', (err)=> this.setStatus('Lỗi PeerJS: '+err.type));
  },
  async peerJoin(code) {
    if (!code) return;
    this.disconnect();
    this.setStatus('Đang vào phòng ' + code + '...');
    try { await this.loadPeerJS(); } catch(e) {
      this.setStatus('Không có Internet — hãy dùng tab "Wi-Fi/Offline P2P"!');
      return;
    }
    this.peer = new Peer();
    this.peer.on('open', () => {
      const c = this.peer.connect('plc-v1-' + code.trim());
      this.conns.push(c);
      c.on('open', () => {
        this.setStatus('✅ Đã vào phòng ' + code + '!');
        addChat('🌐 Đã tham gia phòng '+code+'!');
        this.send({ t:'reqWorld' });
      });
      c.on('data', (d)=> this.onMsg(d));
    });
    this.peer.on('error', (err)=> this.setStatus('Không tìm thấy phòng: '+err.type));
  },
  // Mode 3: Local WebSocket server (node lan-server.js)
  wsConnect(url) {
    this.disconnect();
    try {
      this.ws = new WebSocket(url);
      this.setStatus('Đang kết nối ' + url + '...');
      this.ws.onopen = () => {
        this.setStatus('✅ Đã kết nối LAN WS: ' + url);
        addChat('🌐 Đã kết nối server LAN!');
        this.send({ t:'reqWorld' });
      };
      this.ws.onmessage = (e) => { try { this.onMsg(JSON.parse(e.data)); } catch(err){} };
      this.ws.onerror = () => this.setStatus('Lỗi kết nối WS (kiểm tra IP & lan-server.js).');
    } catch(e) { this.setStatus('URL WebSocket không hợp lệ.'); }
  },
  // Mode 4: Same-device Multi-Tab Sync
  tabSync() {
    this.disconnect();
    if (!('BroadcastChannel' in window)) { this.setStatus('Trình duyệt không hỗ trợ BroadcastChannel.'); return; }
    this.bc = new BroadcastChannel('phuoc_loc_craft_lan');
    this.bc.onmessage = (e) => this.onMsg(e.data);
    this.setStatus('✅ Đang đồng bộ Nhiều Tab trên thiết bị này!');
    addChat('🌐 Đã bật đồng bộ nhiều tab.');
  }
};

// ============================================================
// CHAT & COMMANDS
// ============================================================
function addChat(text) {
  const log = document.getElementById('chatLog');
  const div = document.createElement('div');
  div.className = 'chat-line';
  div.textContent = text;
  log.appendChild(div);
  while (log.children.length > 6) log.removeChild(log.firstChild);
  setTimeout(()=>{ div.style.opacity = '0'; div.style.transition = 'opacity 0.6s'; setTimeout(()=>div.remove(), 650); }, 6500);
}
function openChat() {
  document.getElementById('chatInputBar').style.display = 'flex';
  document.exitPointerLock?.();
  const inp = document.getElementById('chatInput');
  inp.value = ''; inp.focus();
}
function sendChat() {
  const bar = document.getElementById('chatInputBar');
  const txt = document.getElementById('chatInput').value.trim();
  bar.style.display = 'none';
  if (!txt) return;
  if (txt.startsWith('/')) {
    const parts = txt.slice(1).split(/\s+/);
    const cmd = parts[0].toLowerCase();
    if (cmd === 'time' && parts[1]==='set') {
      STATE.dayTime = parts[2]==='night' ? 0.75 : parts[2]==='sunset' ? 0.50 : 0.20;
      addChat('🕒 Đã đổi thời gian: ' + (parts[2]||'day'));
    } else if (cmd === 'gamemode') {
      STATE.gamemode = (parts[1]==='c'||parts[1]==='creative'||parts[1]==='1') ? 'creative' : 'survival';
      if (STATE.gamemode==='survival') { STATE.player.flying=false; document.getElementById('flyDownBtn').style.display='none'; }
      renderSurvivalBars();
      addChat('🎮 Chế độ chơi: ' + STATE.gamemode);
    } else if (cmd === 'tp' && parts.length >= 4) {
      STATE.player.x = Number(parts[1])||0; STATE.player.y = Number(parts[2])||60; STATE.player.z = Number(parts[3])||0;
      addChat(`✨ Đã dịch chuyển tới ${parts[1]}, ${parts[2]}, ${parts[3]}`);
    } else if (cmd === 'seed') {
      addChat('🌱 Seed thế giới: ' + STATE.world.seed);
    } else if (cmd === 'give' && parts[1]) {
      const q = parts[1].toLowerCase();
      const cnt = Math.min(64, parseInt(parts[2]||'16', 10));
      const allIds = [...Object.keys(BLOCK_DEF), ...Object.keys(ITEM_DEF)].map(Number);
      const found = allIds.find(id => getMeta(id)?.nameEn?.toLowerCase().includes(q) || getMeta(id)?.nameVi?.toLowerCase().includes(q));
      if (found) { addToInventory(found, cnt); renderHotbar(); addChat(`🎁 Nhận ${cnt}x ${getName(found)}`); }
      else addChat('Không tìm thấy vật phẩm: ' + q);
    } else {
      addChat('Lệnh: /time set day|night, /gamemode s|c, /tp x y z, /give <tên> <sl>, /seed');
    }
    return;
  }
  addChat(`${STATE.playerName}: ${txt}`);
  MP.send({ t:'chat', name: STATE.playerName, text: txt });
}

// ============================================================
// MAIN ENGINE LOOP, CHUNK STREAMING & NAMEPLATE OVERLAY
// ============================================================
let renderer = null;
const labelCanvas = document.createElement('canvas');
labelCanvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:11;';
document.body.appendChild(labelCanvas);
const lctx = labelCanvas.getContext('2d');

function drawNameplates() {
  if (labelCanvas.width !== window.innerWidth || labelCanvas.height !== window.innerHeight) {
    labelCanvas.width = window.innerWidth;
    labelCanvas.height = window.innerHeight;
  }
  lctx.clearRect(0, 0, labelCanvas.width, labelCanvas.height);
  if (STATE.mode !== 'play' || STATE.peers.size === 0) return;
  lctx.font = 'bold 12px "Courier New", monospace';
  lctx.textAlign = 'center';
  for (const p of STATE.peers.values()) {
    const pt = projectPoint(renderer.vp, p.x, p.y + 2.25, p.z, labelCanvas.width, labelCanvas.height);
    if (!pt || pt.z > 60) continue;
    const nm = p.name || 'Friend';
    const w = lctx.measureText(nm).width + 10;
    lctx.fillStyle = 'rgba(0,0,0,0.55)';
    lctx.fillRect(pt.x - w/2, pt.y - 14, w, 17);
    lctx.fillStyle = '#ffffaa';
    lctx.fillText(nm, pt.x, pt.y - 1);
  }
}

function streamChunks(px, pz, maxBuild=2) {
  const w = STATE.world;
  if (!w) return;
  const rd = STATE.renderDist;
  const pcx = Math.floor(px / CHUNK_W), pcz = Math.floor(pz / CHUNK_W);

  // Unload chunks far away (keep deltas in RAM & IndexedDB!)
  for (const [k, ch] of w.chunks.entries()) {
    if (Math.abs(ch.cx - pcx) > rd + 1 || Math.abs(ch.cz - pcz) > rd + 1) {
      renderer.freeChunkMesh(ch);
      w.chunks.delete(k);
    }
  }
  // Find nearest missing chunk or dirty chunk
  const todo = [];
  for (let dz=-rd; dz<=rd; dz++) {
    for (let dx=-rd; dx<=rd; dx++) {
      if (dx*dx + dz*dz > rd*rd + 2) continue;
      const cx = pcx + dx, cz = pcz + dz;
      const ch = w.chunks.get(cKey(cx, cz));
      if (!ch || ch.dirty) todo.push({ cx, cz, d: dx*dx+dz*dz, ch });
    }
  }
  todo.sort((a,b) => a.d - b.d);
  let built = 0;
  for (const it of todo) {
    if (built >= maxBuild) break;
    const ch = it.ch || w.generateChunk(it.cx, it.cz);
    if (ch.dirty) {
      const data = buildChunkBuffers(w, ch, GFX.preset !== 'fast');
      renderer.uploadChunkMesh(ch, data);
      built++;
    }
  }
}

function updatePlayer(dt) {
  const p = STATE.player;
  const w = STATE.world;
  if (p.invuln > 0) p.invuln -= dt;

  // Direction input (D-pad + WASD/Arrow fallback)
  const fwdHeld = INPUT.up || INPUT.keys.KeyW || INPUT.keys.ArrowUp;
  let mf = (fwdHeld ? 1 : 0) - (INPUT.down || INPUT.keys.KeyS || INPUT.keys.ArrowDown ? 1 : 0);
  let ms = (INPUT.right || INPUT.keys.KeyD || INPUT.keys.ArrowRight ? 1 : 0) - (INPUT.left || INPUT.keys.KeyA || INPUT.keys.ArrowLeft ? 1 : 0);
  if (!fwdHeld || p.sneak) {
    if (p.sprinting) { p.sprinting = false; updateDpadUI(); }
  }
  const mag = Math.hypot(mf, ms);
  if (mag > 1) { mf /= mag; ms /= mag; }
  const speed = p.flying ? (p.sprinting ? 17.5 : 11.5) : p.sneak ? 2.4 : p.sprinting ? 7.4 : 4.8;
  const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
  const wantVx = (-sy * mf + cy * ms) * speed;
  const wantVz = (-cy * mf - sy * ms) * speed;
  p.vx += (wantVx - p.vx) * Math.min(1, dt * 13);
  p.vz += (wantVz - p.vz) * Math.min(1, dt * 13);

  const footB = w.getBlock(p.x, p.y + 0.1, p.z);
  const headB = w.getBlock(p.x, p.y + (p.sneak?1.35:1.62), p.z);
  const inWater = footB === B.WATER || headB === B.WATER;
  STATE.inWater = headB === B.WATER;
  STATE.inLava  = headB === B.LAVA || footB === B.LAVA;
  const onLadder = footB === B.LADDER || w.getBlock(p.x, p.y + 0.8, p.z) === B.LADDER;

  const jumpHeld = INPUT.jump || INPUT.keys.Space;
  const downHeld = INPUT.flyDown || INPUT.keys.ShiftLeft || INPUT.keys.ShiftRight;

  if (p.flying) {
    p.vy = (jumpHeld ? 8.2 : 0) - (downHeld ? 8.2 : 0);
    if (jumpHeld) p.onGround = false;
  } else if (onLadder) {
    p.vy = jumpHeld ? 4.2 : (mf > 0.2 ? 3.2 : -1.5);
  } else if (inWater) {
    p.vy = jumpHeld ? 3.8 : (p.vy - 5.5 * dt);
    p.vy = Math.max(-3.0, Math.min(4.2, p.vy));
  } else {
    p.vy -= 26.0 * dt;
    if (jumpHeld && p.onGround) { p.vy = 8.4; p.onGround = false; }
  }

  // Axis-separated AABB collision (radius=0.28, height=1.78)
  const rad = 0.28, hh = p.sneak ? 1.48 : 1.78;
  const collides = (x, y, z, footPad=0.05) => {
    for (let dx of [-rad, rad]) for (let dz of [-rad, rad]) for (let dy of [footPad, 0.9, hh - 0.05]) {
      if (isSolid(w.getBlock(x+dx, y+dy, z+dz))) return true;
    }
    return false;
  };
  const nx = p.x + p.vx * dt;
  if (!collides(nx, p.y, p.z)) p.x = nx;
  else {
    // Auto-jump if 1-block step!
    if (GFX.autoJump && p.onGround && !collides(nx, p.y + 1.05, p.z) && !isSolid(w.getBlock(p.x, p.y + 2.0, p.z))) {
      p.vy = 8.1; p.onGround = false;
    } else p.vx = 0;
  }
  const nz = p.z + p.vz * dt;
  if (!collides(p.x, p.y, nz)) p.z = nz;
  else {
    if (GFX.autoJump && p.onGround && !collides(p.x, p.y + 1.05, nz) && !isSolid(w.getBlock(p.x, p.y + 2.0, nz))) {
      p.vy = 8.1; p.onGround = false;
    } else p.vz = 0;
  }
  const ny = p.y + p.vy * dt;
  if (p.vy < 0 && collides(p.x, ny, p.z, 0.0)) {
    if (!p.flying && !inWater && p.fallStart !== null) {
      const fd = p.fallStart - p.y;
      if (fd > 4.2) hurtPlayer(Math.floor(fd - 3));
    }
    p.fallStart = null;
    p.y = Math.floor(ny) + 1.0;
    // Clamp gently to actual block top under feet
    while (collides(p.x, p.y, p.z, 0.001) && p.y < CHUNK_H) p.y += 0.05;
    p.vy = 0; p.onGround = true;
  } else if (p.vy > 0 && (() => {
    for (let dx of [-rad, rad]) for (let dz of [-rad, rad]) for (let dy of [0.9, hh - 0.05]) {
      if (isSolid(w.getBlock(p.x + dx, ny + dy, p.z + dz))) return true;
    }
    return false;
  })()) {
    p.vy = 0;
  } else {
    if (p.vy < -1 && p.fallStart === null && !inWater && !p.flying) p.fallStart = p.y;
    p.y = ny; p.onGround = false;
  }
  if (p.y < -12) { hurtPlayer(20); p.y = w.getSurfaceY(p.x, p.z) + 2; p.vy = 0; }

  // Footstep sound & arm bobbing
  const spd = Math.hypot(p.vx, p.vz);
  STATE.moveAmt = p.onGround ? Math.min(1, spd / 4.2) : 0.15;
  const oldStep = Math.floor(STATE.walkPhase / Math.PI);
  STATE.walkPhase += dt * spd * 1.9;
  if (p.onGround && spd > 0.6 && Math.floor(STATE.walkPhase / Math.PI) !== oldStep) {
    const bBelow = w.getBlock(p.x, p.y - 0.2, p.z);
    SFX.step(BLOCK_DEF[bBelow]?.step || 'grass');
  }

  // Camera position (1st person vs 3rd back vs 3rd front!)
  const eyeY = p.y + (p.sneak ? 1.32 : 1.62);
  const [dx, dy, dz] = getLookDir();
  if (STATE.camMode === 0) {
    STATE.cam.x = p.x; STATE.cam.y = eyeY; STATE.cam.z = p.z;
    STATE.cam.yaw = p.yaw; STATE.cam.pitch = p.pitch;
  } else if (STATE.camMode === 1) {
    STATE.cam.x = p.x - dx*3.6; STATE.cam.y = eyeY - dy*2.4 + 0.5; STATE.cam.z = p.z - dz*3.6;
    STATE.cam.yaw = p.yaw; STATE.cam.pitch = p.pitch;
  } else {
    STATE.cam.x = p.x + dx*3.6; STATE.cam.y = eyeY + dy*2.0 + 0.4; STATE.cam.z = p.z + dz*3.6;
    STATE.cam.yaw = p.yaw + Math.PI; STATE.cam.pitch = -p.pitch;
  }

  // Survival hazards: drowning, lava, hunger, regen
  const hasWB = STATE.effects.some(e => e.id === 'water_breath');
  if (STATE.inWater && !hasWB && STATE.gamemode === 'survival') {
    p.air = Math.max(0, p.air - dt * 2.0);
    if (p.air <= 0) hurtPlayer(2);
  } else p.air = Math.min(20, p.air + dt * 5.0);
  if (STATE.inLava) hurtPlayer(4);
  if (p.food <= 0 && Math.random() < dt * 0.6) hurtPlayer(1);
  if (p.food >= 18 && p.hp < p.maxHp && Math.random() < dt * 0.35) { p.hp++; renderSurvivalBars(); }

  // Underwater / lava screen tint
  const tint = document.getElementById('screenTint');
  tint.style.background = STATE.inWater ? 'rgba(20,85,180,0.34)' : STATE.inLava ? 'rgba(220,65,12,0.42)' : 'rgba(0,0,0,0)';

  // Raycast targeted block from eye
  STATE.hit = w.raycast(p.x, eyeY, p.z, dx, dy, dz, 6.2);

  // HOLD 1.5s TO BREAK (touch or mouse hold!)
  const ringBg = document.getElementById('mineRingBg');
  const ringPr = document.getElementById('mineRingProg');
  const isTouchHold = lookTouch && !lookTouch.moved && !lookTouch.broke && (performance.now() - lookTouch.startT) > 220;
  const isMouseHold = STATE._isMouseMining && STATE._isMouseMining();
  if ((isTouchHold || isMouseHold) && STATE.hit && !BLOCK_DEF[STATE.hit.id]?.unbreakable) {
    let dur = 1.5; // EXACT 1.5s hold default as requested!
    if (GFX.mineMode === 'tool') {
      const held = STATE.getHeldItem();
      const m = held ? getMeta(held.id) : null;
      const bd = BLOCK_DEF[STATE.hit.id];
      if (m && m.tool === bd.tool) dur = Math.max(0.28, (1.5 * (bd.hard||1)) / m.speed);
    }
    if (STATE.gamemode === 'creative') dur = 0.28;
    STATE.mineProg = Math.min(1, STATE.mineProg + dt / dur);
    STATE.swing = (performance.now() % 280) / 280;
    if (Math.random() < dt * 9) { SFX.hit(); spawnBurst(STATE.hit.x+0.5, STATE.hit.y+0.5, STATE.hit.z+0.5, sampleBlockColor(BLOCK_DEF[STATE.hit.id].top), 2); }
    ringBg.style.display = 'block';
    ringPr.setAttribute('stroke-dashoffset', String(106.8 * (1 - STATE.mineProg)));
    if (STATE.mineProg >= 1) {
      breakBlockAt(STATE.hit);
      STATE.mineProg = 0;
      if (lookTouch) lookTouch.broke = true;
    }
  } else {
    STATE.mineProg = Math.max(0, STATE.mineProg - dt * 5);
    ringBg.style.display = 'none';
    ringPr.setAttribute('stroke-dashoffset', '106.8');
  }

  // Update Position HUD (Image 1!)
  if (GFX.showCoords) {
    document.getElementById('posBox').style.display = 'block';
    document.getElementById('posBox').textContent = `Position: ${Math.floor(p.x)}, ${Math.floor(p.y)}, ${Math.floor(p.z)}`;
  } else document.getElementById('posBox').style.display = 'none';
}

function updateDropsParticlesEffects(dt) {
  // Dropped items gravity & magnetic pickup
  for (let i=STATE.drops.length-1; i>=0; i--) {
    const d = STATE.drops[i];
    d.age += dt;
    d.vy -= 18 * dt;
    const ny = d.y + d.vy * dt;
    if (isSolid(STATE.world.getBlock(d.x, ny, d.z))) { d.y = Math.floor(ny)+1.02; d.vy = 0; }
    else d.y = ny;
    const dx = STATE.player.x - d.x, dy = (STATE.player.y+0.9) - d.y, dz = STATE.player.z - d.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 2.2) { d.x += dx*dt*6; d.y += dy*dt*6; d.z += dz*dt*6; }
    if (dist < 0.85 || d.age > 120) {
      if (dist < 0.85) {
        const added = addToInventory(d.id, d.cnt);
        if (added > 0) { SFX.pickup(); renderHotbar(); }
      }
      STATE.drops.splice(i, 1);
    }
  }
  // Particles
  for (let i=STATE.particles.length-1; i>=0; i--) {
    const pt = STATE.particles[i];
    pt.vy -= 14 * dt; pt.x += pt.vx*dt; pt.y += pt.vy*dt; pt.z += pt.vz*dt; pt.life -= dt;
    if (pt.life <= 0) STATE.particles.splice(i, 1);
  }
  // Ambient torch/lava embers near player (Ultra/High)
  if (GFX.preset !== 'fast' && STATE.particles.length < 70 && Math.random() < dt * 8) {
    const rx = Math.floor(STATE.player.x + (Math.random()-0.5)*14);
    const ry = Math.floor(STATE.player.y + (Math.random()-0.5)*8);
    const rz = Math.floor(STATE.player.z + (Math.random()-0.5)*14);
    const rb = STATE.world.getBlock(rx, ry, rz);
    if (rb === B.TORCH) {
      STATE.particles.push({x:rx+0.5,y:ry+0.78,z:rz+0.5,vx:(Math.random()-0.5)*0.2,vy:0.9,vz:(Math.random()-0.5)*0.2,s:0.06,c:[1.0,0.68,0.18],life:0.55,lit:true});
    } else if (rb === B.LAVA) {
      STATE.particles.push({x:rx+Math.random(),y:ry+1.0,z:rz+Math.random(),vx:(Math.random()-0.5)*0.6,vy:1.6,vz:(Math.random()-0.5)*0.6,s:0.08,c:[1.0,0.42,0.1],life:0.65,lit:true});
    }
  }
  // Active status effects
  let effChanged = false;
  for (let i=STATE.effects.length-1; i>=0; i--) {
    const e = STATE.effects[i];
    const oldS = Math.floor(e.left);
    e.left -= dt;
    if (e.id === 'regen' && Math.floor(e.left)!==oldS && STATE.player.hp < STATE.player.maxHp) { STATE.player.hp++; renderSurvivalBars(); }
    if (e.id === 'poison' && Math.floor(e.left)!==oldS && Math.floor(e.left)%2===0 && STATE.player.hp > 1) hurtPlayer(1);
    if (e.left <= 0) { STATE.effects.splice(i,1); effChanged = true; }
    else if (Math.floor(e.left)!==oldS) effChanged = true;
  }
  if (effChanged) renderEffectsUI();

  // Furnace ticks + live lit furnace light block swap!
  for (const [k, f] of STATE.world.furnaces.entries()) {
    const wasLit = f.burn > 0;
    const outId = f.in ? SMELTING[f.in.id] : null;
    if (f.burn > 0) f.burn = Math.max(0, f.burn - dt * 10);
    if (outId && f.burn <= 0 && f.fuel && getFuelTime(f.fuel.id) > 0) {
      f.burn = getFuelTime(f.fuel.id); f.burnMax = f.burn;
      f.fuel.cnt--; if (f.fuel.cnt<=0) f.fuel=null;
    }
    const isLit = f.burn > 0;
    if (wasLit !== isLit) {
      const [fx,fy,fz] = k.split(',').map(Number);
      const curB = STATE.world.getBlock(fx,fy,fz);
      if (curB === B.FURNACE || curB === B.FURNACE_LIT) {
        STATE.world.setBlock(fx,fy,fz, isLit ? B.FURNACE_LIT : B.FURNACE, true);
      }
    }
    if (outId && f.burn > 0 && (!f.out || (f.out.id===outId && f.out.cnt<64))) {
      f.prog += dt;
      if (f.prog >= 5.0) {
        f.prog = 0;
        f.in.cnt--; if (f.in.cnt<=0) f.in=null;
        if (f.out) f.out.cnt++; else f.out = { id: outId, cnt: 1 };
        if (STATE.mode==='inv' && INV_UI.subMode==='furnace' && INV_UI.activeKey===k) renderInvAll();
      }
    } else f.prog = 0;
  }
}

let lastFrame = performance.now(), fpsCnt = 0, fpsAcc = 0, saveAcc = 0;
function gameLoop(now) {
  requestAnimationFrame(gameLoop);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
  lastFrame = now;
  const timeSec = now / 1000;

  // Title screen animated rotating panoramic 3D world (Image 3!)
  if (STATE.mode === 'title') {
    STATE.dayTime = 0.22;
    const ang = timeSec * 0.085;
    STATE.cam.x = Math.cos(ang) * 18 + 6;
    STATE.cam.z = Math.sin(ang) * 18 + 4;
    STATE.cam.y = SEA_LEVEL + 16;
    STATE.cam.yaw = Math.PI * 0.5 - ang;
    STATE.cam.pitch = -0.26;
    streamChunks(STATE.cam.x, STATE.cam.z, 2);
    renderer.renderFrame(STATE, timeSec);
    return;
  }

  if (STATE.mode === 'play') {
    STATE.dayTime = (STATE.dayTime + dt / 720) % 1.0; // ~12 min day cycle
    if (STATE.swing > 0) STATE.swing = Math.max(0, STATE.swing - dt * 4.2);
    updatePlayer(dt);
    updateMobs(dt);
    updateDropsParticlesEffects(dt);
    streamChunks(STATE.player.x, STATE.player.z, GFX.preset === 'fast' ? 1 : 2);

    // Multiplayer heartbeat
    MP.syncT += dt;
    if (MP.syncT > 0.08) {
      MP.syncT = 0;
      MP.send({
        t:'pos', name:STATE.playerName,
        x:STATE.player.x, y:STATE.player.y, z:STATE.player.z,
        yaw:STATE.player.yaw, pitch:STATE.player.pitch,
        swing:STATE.swing, walk:STATE.walkPhase,
        armor:STATE.armor
      });
    }
    // Prune stale peers
    for (const [id, p] of STATE.peers.entries()) if (now - p.lastSeen > 8000) STATE.peers.delete(id);

    // Periodic autosave every 25s
    saveAcc += dt;
    if (saveAcc > 25) { saveAcc = 0; saveWorldToDB(true); }
  }

  renderer.renderFrame(STATE, timeSec);
  drawNameplates();

  fpsCnt++; fpsAcc += dt;
  if (fpsAcc >= 0.5) {
    if (GFX.showFps) {
      const f = document.getElementById('fpsText'); f.style.display='block';
      f.textContent = Math.round(fpsCnt / fpsAcc) + ' FPS';
    } else document.getElementById('fpsText').style.display='none';
    fpsCnt = 0; fpsAcc = 0;
  }
}

// ============================================================
// WORLD LAUNCH, MODALS & INITIALIZATION
// ============================================================
async function enterWorld(cfg) {
  document.getElementById('titleScreen').style.display = 'none';
  document.getElementById('singleplayerModal').style.display = 'none';
  document.getElementById('worldsModal').style.display = 'none';
  const loadEl = document.getElementById('loadingOverlay');
  const bar = document.getElementById('loadingBarInner');
  loadEl.style.display = 'flex';
  bar.style.width = '12%';

  // Free previous world meshes
  if (STATE.world) for (const ch of STATE.world.chunks.values()) renderer.freeChunkMesh(ch);

  STATE.worldId = cfg.id || ('w_' + Date.now());
  STATE.worldName = cfg.name || 'Thế giới của Lộc';
  STATE.gamemode = cfg.gamemode || 'survival';
  STATE.playerName = document.getElementById('playerNameInput').value.trim() || 'Phước Lộc';
  STATE.world = new World(cfg.seed || (Math.floor(Math.random()*999999) + 1));
  STATE.mobs = []; STATE.drops = []; STATE.particles = []; STATE.effects = [];
  STATE.renderDist = GFX.renderDist;

  if (cfg.deltas) {
    for (const k in cfg.deltas) STATE.world.deltas.set(k, cfg.deltas[k]);
  }
  if (cfg.furnaces) for (const k in cfg.furnaces) STATE.world.furnaces.set(k, cfg.furnaces[k]);
  if (cfg.chests) for (const k in cfg.chests) STATE.world.chests.set(k, cfg.chests[k]);

  // Generate spawn chunks smoothly with progress bar
  const coords = [];
  for (let dz=-2;dz<=2;dz++) for (let dx=-2;dx<=2;dx++) coords.push([dx,dz]);
  for (let i=0;i<coords.length;i++) {
    const [cx, cz] = coords[i];
    const ch = STATE.world.generateChunk(cx, cz);
    renderer.uploadChunkMesh(ch, buildChunkBuffers(STATE.world, ch, GFX.preset !== 'fast'));
    bar.style.width = Math.round(15 + (i/coords.length)*80) + '%';
    if (i % 4 === 0) await new Promise(r => setTimeout(r, 8));
  }

  if (cfg.player) {
    Object.assign(STATE.player, cfg.player);
    STATE.inv = cfg.inv || STATE.inv;
    STATE.armor = cfg.armor || [null,null,null,null];
    STATE.offhand = cfg.offhand || null;
    STATE.dayTime = cfg.dayTime ?? 0.20;
  } else {
    const sy = STATE.world.getSurfaceY(2, -1);
    STATE.player = {
      x: 2.5, y: sy + 0.5, z: -1.5, vx:0, vy:0, vz:0,
      yaw: Math.atan2(-(7.5-2.5), -(6.5-(-1.5))), pitch: -0.06, onGround:false, flying:false, sneak:false,
      hp:20, maxHp:20, food:20, air:20, xp:0, level:0, fallStart:null, invuln:0,
      spawnX:2.5, spawnY:sy+0.5, spawnZ:-1.5
    };
    STATE.dayTime = 0.20;
    giveStarterItems();
  }
  for (let i=0;i<4;i++) spawnMobNear(false);

  bar.style.width = '100%';
  setTimeout(()=>{
    loadEl.style.display = 'none';
    document.getElementById('hud').style.display = 'block';
    document.getElementById('crosshairWrap').style.display = 'block';
    STATE.mode = 'play';
    renderHotbar(); renderSurvivalBars(); renderEffectsUI();
    addChat('🎮 Chào mừng đến với Phuoc Loc Craft!');
    addChat('💡 Mẹo: Vuốt tay xoay 360° • Đè 1.5s để đập • Chạm để đặt/mở bàn • Nút "⋯" mở kho đồ!');
  }, 160);
}

function toggleFullscreen() {
  const doc = document;
  const el = doc.documentElement;
  try {
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
      screen.orientation?.lock?.('landscape').catch(()=>{});
    } else {
      (doc.exitFullscreen || doc.webkitExitFullscreen)?.call(doc);
    }
  } catch(e){}
}
function resumeGame() {
  document.getElementById('pauseModal').style.display = 'none';
  STATE.mode = 'play';
}
function applyLanguage() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const k = el.dataset.i18n;
    if (I18N[LANG][k]) el.textContent = I18N[LANG][k];
  });
}

function bindUI() {
  // Title Screen Buttons
  document.getElementById('btnSingleplayer').onclick = () => {
    SFX.unlock(); SFX.click();
    document.getElementById('singleplayerModal').style.display = 'flex';
  };
  document.getElementById('btnCancelSP').onclick = () => { document.getElementById('singleplayerModal').style.display='none'; };
  document.getElementById('btnConfirmCreateWorld').onclick = () => {
    STATE.playerName = document.getElementById('playerNameInput').value.trim() || 'Phước Lộc';
    SFX.click();
    GFX.preset = document.getElementById('newWorldGfx').value;
    const rawSeed = document.getElementById('newWorldSeed').value.trim();
    enterWorld({
      name: document.getElementById('newWorldName').value.trim() || 'Thế giới mới',
      gamemode: document.getElementById('newWorldMode').value,
      seed: rawSeed ? (isNaN(Number(rawSeed)) ? hashStr(rawSeed) : Number(rawSeed)) : Math.floor(Math.random()*999999)+1
    });
  };
  document.getElementById('btnMultiplayer').onclick = () => { SFX.click(); document.getElementById('mpModal').style.display='flex'; };
  document.getElementById('btnCloseMp').onclick = () => { document.getElementById('mpModal').style.display='none'; };
  document.getElementById('btnMods').onclick = () => { SFX.click(); document.getElementById('optionsModal').style.display='flex'; };
  document.getElementById('btnOptions').onclick = () => { SFX.click(); document.getElementById('optionsModal').style.display='flex'; };
  document.getElementById('btnQuit').onclick = () => { SFX.click(); toggleFullscreen(); };
  document.getElementById('fsBtnHud').onclick = () => { SFX.click(); toggleFullscreen(); };
  document.getElementById('btnForceLandscape').onclick = () => { toggleFullscreen(); };
  document.getElementById('btnLang').onclick = () => { SFX.click(); LANG = LANG==='vi'?'en':'vi'; applyLanguage(); };

  // Saved Worlds List
  const openWorlds = async () => {
    SFX.click();
    const list = await listWorldsDB();
    const box = document.getElementById('worldsList'); box.innerHTML = '';
    if (!list.length) box.innerHTML = '<div style="font-size:12px;color:#aaa;text-align:center;padding:12px">Chưa có thế giới nào được lưu.</div>';
    for (const w of list) {
      const row = document.createElement('div'); row.className='world-item';
      row.innerHTML = `<div><b style="color:#ffe86b">${w.name}</b><br><span style="color:#aaa;font-size:10px">${w.gamemode} • Seed: ${w.seed}</span></div>`;
      const btns = document.createElement('div'); btns.style.cssText='display:flex;gap:4px';
      const play = document.createElement('button'); play.className='mc-btn mc-green'; play.style.cssText='flex:0 0 56px;height:28px;font-size:11px'; play.textContent='Vào';
      play.onclick = () => enterWorld(w);
      const del = document.createElement('button'); del.className='mc-btn mc-red'; del.style.cssText='flex:0 0 32px;height:28px;font-size:11px'; del.textContent='🗑';
      del.onclick = async () => { await deleteWorldDB(w.id); openWorlds(); };
      btns.appendChild(play); btns.appendChild(del); row.appendChild(btns); box.appendChild(row);
    }
    document.getElementById('worldsModal').style.display='flex';
  };
  document.getElementById('btnWorlds').onclick = openWorlds;
  document.getElementById('btnNewWorldFromList').onclick = () => {
    document.getElementById('worldsModal').style.display='none';
    document.getElementById('singleplayerModal').style.display='flex';
  };
  document.getElementById('btnCloseWorlds').onclick = () => { document.getElementById('worldsModal').style.display='none'; };

  // HUD top-center buttons (Image 1)
  document.getElementById('btnCamToggle').onclick = () => {
    SFX.click();
    STATE.camMode = (STATE.camMode + 1) % 3;
    addChat('🎥 Góc nhìn: ' + ['Thứ nhất (Tay phải)', 'Thứ ba (Sau lưng)', 'Thứ ba (Trước mặt)'][STATE.camMode]);
  };
  document.getElementById('btnChatOpen').onclick = () => { SFX.click(); openChat(); };
  document.getElementById('btnPauseOpen').onclick = () => {
    SFX.click(); STATE.mode='pause'; document.exitPointerLock?.();
    document.getElementById('pauseModal').style.display='flex';
  };
  document.getElementById('chatSendBtn').onclick = sendChat;
  document.getElementById('chatCancelBtn').onclick = () => { document.getElementById('chatInputBar').style.display='none'; };
  document.getElementById('chatInput').addEventListener('keydown', (e)=>{ if(e.key==='Enter') sendChat(); if(e.key==='Escape') document.getElementById('chatInputBar').style.display='none'; });

  // Pause menu
  document.getElementById('btnResume').onclick = resumeGame;
  document.getElementById('btnPauseSave').onclick = () => saveWorldToDB(false);
  document.getElementById('btnPauseMp').onclick = () => { document.getElementById('mpModal').style.display='flex'; };
  document.getElementById('btnPauseOpts').onclick = () => { document.getElementById('optionsModal').style.display='flex'; };
  document.getElementById('btnPauseGamemode').onclick = () => {
    STATE.gamemode = STATE.gamemode==='survival'?'creative':'survival';
    if (STATE.gamemode==='survival') { STATE.player.flying=false; document.getElementById('flyDownBtn').style.display='none'; }
    renderSurvivalBars(); addChat('🎮 Đã chuyển sang: '+STATE.gamemode); resumeGame();
  };
  document.getElementById('btnPauseQuit').onclick = async () => {
    await saveWorldToDB(true);
    document.getElementById('pauseModal').style.display='none';
    document.getElementById('hud').style.display='none';
    document.getElementById('crosshairWrap').style.display='none';
    document.getElementById('titleScreen').style.display='flex';
    STATE.mode = 'title';
  };

  // Death screen
  document.getElementById('btnRespawn').onclick = () => {
    STATE.player.hp = STATE.player.maxHp; STATE.player.food = 20; STATE.player.air = 20;
    STATE.player.x = STATE.player.spawnX; STATE.player.y = STATE.player.spawnY; STATE.player.z = STATE.player.spawnZ;
    STATE.player.vy = 0; STATE.player.fallStart = null;
    document.getElementById('deathModal').style.display='none';
    STATE.mode='play'; renderSurvivalBars();
  };
  document.getElementById('btnDeathTitle').onclick = () => {
    document.getElementById('deathModal').style.display='none';
    document.getElementById('hud').style.display='none';
    document.getElementById('crosshairWrap').style.display='none';
    document.getElementById('titleScreen').style.display='flex';
    STATE.mode='title';
  };

  // Inventory controls
  document.getElementById('invCloseX').onclick = closeInventory;
  document.getElementById('invOverlay').addEventListener('click', (e)=>{ if(e.target.id==='invOverlay') closeInventory(); });
  document.getElementById('furnaceCloseX').onclick = closeInventory;
  document.getElementById('chestCloseX').onclick = closeInventory;
  document.getElementById('btnQuickTrash').onclick = () => {
    if (INV_UI.picked) { setSlotRef(INV_UI.picked, null); INV_UI.picked = null; renderInvAll(); }
  };
  document.getElementById('recipeSearch').addEventListener('input', (e)=>{ INV_UI.recQuery=e.target.value; renderRecipeBook(); });
  document.getElementById('craftableToggle').onclick = (e) => {
    INV_UI.craftableOnly = !INV_UI.craftableOnly;
    e.target.classList.toggle('off', !INV_UI.craftableOnly);
    renderRecipeBook();
  };
  document.querySelectorAll('.rec-tab').forEach(btn => {
    btn.onclick = () => {
      SFX.click();
      document.querySelectorAll('.rec-tab').forEach(x=>x.classList.remove('active'));
      btn.classList.add('active');
      INV_UI.recCat = btn.dataset.cat;
      renderRecipeBook();
    };
  });

  // Options bindings
  const syncOpts = () => {
    document.getElementById('optRdVal').textContent = GFX.renderDist;
    document.getElementById('optFovVal').textContent = GFX.fov + '°';
    document.getElementById('optSensVal').textContent = GFX.sens.toFixed(1) + 'x';
  };
  document.getElementById('optRd').oninput = (e)=>{ GFX.renderDist=Number(e.target.value); STATE.renderDist=GFX.renderDist; syncOpts(); };
  document.getElementById('optFov').oninput = (e)=>{ GFX.fov=Number(e.target.value); syncOpts(); };
  document.getElementById('optSens').oninput = (e)=>{ GFX.sens=Number(e.target.value); syncOpts(); };
  document.getElementById('btnCloseOptions').onclick = () => {
    GFX.preset = document.getElementById('optGfx').value;
    GFX.mineMode = document.getElementById('optMineMode').value;
    GFX.showCoords = document.getElementById('optCoords').checked;
    GFX.showFps = document.getElementById('optFps').checked;
    SFX.enabled = document.getElementById('optSound').checked;
    GFX.autoJump = document.getElementById('optAutoJump').checked;
    if (STATE.world) for (const ch of STATE.world.chunks.values()) ch.dirty = true;
    document.getElementById('optionsModal').style.display='none';
    SFX.click();
  };

  // Multiplayer Tabs & Actions
  document.querySelectorAll('.mp-tab').forEach(tb => {
    tb.onclick = () => {
      document.querySelectorAll('.mp-tab').forEach(x=>x.classList.remove('active'));
      document.querySelectorAll('.mp-pane').forEach(x=>x.classList.remove('active'));
      tb.classList.add('active');
      document.getElementById(tb.dataset.pane).classList.add('active');
    };
  });
  document.getElementById('mpNameInput').oninput = (e)=>{ STATE.playerName = e.target.value || 'Phước Lộc'; document.getElementById('playerNameInput').value = STATE.playerName; };
  document.getElementById('btnRtcHost').onclick = () => MP.rtcHost();
  document.getElementById('btnRtcCopy').onclick = () => {
    const v = document.getElementById('rtcLocalCode').value;
    if (v) navigator.clipboard?.writeText(v).then(()=>addChat('📋 Đã sao chép mã P2P!')).catch(()=>alert('Đã hiển thị mã ở ô trên, hãy chọn hết để copy!'));
  };
  document.getElementById('btnRtcAccept').onclick = () => MP.rtcAccept();
  document.getElementById('btnPeerHost').onclick = () => MP.peerHost();
  document.getElementById('btnPeerJoin').onclick = () => MP.peerJoin(document.getElementById('peerJoinInput').value);
  document.getElementById('btnWsConnect').onclick = () => MP.wsConnect(document.getElementById('wsUrlInput').value);
  document.getElementById('btnTabSync').onclick = () => MP.tabSync();
  document.getElementById('btnMpDisconnect').onclick = () => MP.disconnect();
}

// Boot engine + scenic live title background!
window.addEventListener('DOMContentLoaded', () => {
  drawTitleLogo();
  document.getElementById('splashText').textContent = SPLASHES[Math.floor(Math.random()*SPLASHES.length)];
  renderer = new GLRenderer(document.getElementById('gameCanvas'));
  STATE.world = new World(2026);
  // Pre-generate central scenic chunks for live blurred Image 3 title background!
  for (let dz=-2;dz<=2;dz++) for (let dx=-2;dx<=2;dx++) {
    const ch = STATE.world.generateChunk(dx, dz);
    renderer.uploadChunkMesh(ch, buildChunkBuffers(STATE.world, ch, true));
  }
  bindDpad();
  bindCanvasControls();
  bindUI();
  applyLanguage();
  window.addEventListener('resize', () => renderer.resize());
  requestAnimationFrame(gameLoop);
});
