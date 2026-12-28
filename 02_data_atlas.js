'use strict';
// ============================================================
// PHUOC LOC CRAFT — CORE CONSTANTS, BLOCKS, ITEMS, RECIPES
// ============================================================
const CHUNK_W = 16;
const CHUNK_H = 88;
const SEA_LEVEL = 38;
const ATLAS_GRID = 32; // 32x32 tiles
const TILE_PX = 16;
const ATLAS_PX = ATLAS_GRID * TILE_PX; // 512x512

// Tile index map (tIdx -> [col, row])
const T = {
  GRASS_TOP:0, GRASS_SIDE:1, DIRT:2, STONE:3, COBBLESTONE:4,
  BEDROCK:5, SAND:6, SANDSTONE_TOP:7, SANDSTONE_SIDE:8, GRAVEL:9,
  CLAY:10, SNOW:11, SNOW_GRASS_SIDE:12, ICE:13, WATER:14, LAVA:15,
  OAK_LOG_TOP:16, OAK_LOG_SIDE:17, OAK_PLANKS:18, OAK_LEAVES:19,
  BIRCH_LOG_TOP:20, BIRCH_LOG_SIDE:21, BIRCH_PLANKS:22, BIRCH_LEAVES:23,
  SPRUCE_LOG_TOP:24, SPRUCE_LOG_SIDE:25, SPRUCE_PLANKS:26, SPRUCE_LEAVES:27,
  CHERRY_LOG_SIDE:28, CHERRY_PLANKS:29, CHERRY_LEAVES:30, MOSS:31,

  COAL_ORE:32, COPPER_ORE:33, IRON_ORE:34, GOLD_ORE:35,
  LAPIS_ORE:36, REDSTONE_ORE:37, DIAMOND_ORE:38, OBSIDIAN:39,
  STONE_BRICK:40, MOSSY_COBBLE:41, BRICK:42, GLASS:43,
  CRAFT_TOP:44, CRAFT_SIDE:45, CRAFT_FRONT:46,
  FURNACE_TOP:47, FURNACE_SIDE:48, FURNACE_FRONT:49, FURNACE_LIT:50,
  CHEST_TOP:51, CHEST_SIDE:52, CHEST_FRONT:53, BOOKSHELF:54,
  TNT_TOP:55, TNT_SIDE:56, TNT_BOT:57, GLOWSTONE:58,
  WOOL_WHITE:59, WOOL_RED:60, WOOL_BLUE:61, WOOL_PINK:62, BED_TOP:63,

  COAL_BLK:64, IRON_BLK:65, GOLD_BLK:66, DIAMOND_BLK:67,
  PUMPKIN_TOP:68, PUMPKIN_SIDE:69, PUMPKIN_FACE:70,
  CACTUS_TOP:71, CACTUS_SIDE:72, SUGARCANE:73,
  TALL_GRASS:74, POPPY:75, DANDELION:76, CORNFLOWER:77,
  MUSH_RED:78, MUSH_BROWN:79, TORCH:80, LADDER:81,
  STALACTITE:82, CHERRY_PETAL:83, DEEPSLATE:84, DEAD_BUSH:85,
  FARMLAND:86, PUMPKIN_LIT:87,

  // Break cracks 0..9 (tiles 96..105)
  CRACK0:96, CRACK1:97, CRACK2:98, CRACK3:99, CRACK4:100,
  CRACK5:101, CRACK6:102, CRACK7:103, CRACK8:104, CRACK9:105,
};

// Block IDs (0 = air)
const B = {
  AIR:0, GRASS:1, DIRT:2, STONE:3, COBBLESTONE:4, BEDROCK:5,
  SAND:6, SANDSTONE:7, GRAVEL:8, CLAY:9, SNOW_BLOCK:10, SNOW_GRASS:11,
  ICE:12, WATER:13, LAVA:14, DEEPSLATE:15,
  OAK_LOG:16, OAK_PLANKS:17, OAK_LEAVES:18,
  BIRCH_LOG:19, BIRCH_PLANKS:20, BIRCH_LEAVES:21,
  SPRUCE_LOG:22, SPRUCE_PLANKS:23, SPRUCE_LEAVES:24,
  CHERRY_LOG:25, CHERRY_PLANKS:26, CHERRY_LEAVES:27,
  COAL_ORE:28, COPPER_ORE:29, IRON_ORE:30, GOLD_ORE:31,
  LAPIS_ORE:32, REDSTONE_ORE:33, DIAMOND_ORE:34, OBSIDIAN:35,
  STONE_BRICK:36, MOSSY_COBBLE:37, BRICK:38, GLASS:39,
  CRAFT_TABLE:40, FURNACE:41, FURNACE_LIT:42, CHEST:43, BOOKSHELF:44,
  TNT:45, GLOWSTONE:46, WOOL_WHITE:47, WOOL_RED:48, WOOL_BLUE:49, WOOL_PINK:50,
  BED:51, COAL_BLK:52, IRON_BLK:53, GOLD_BLK:54, DIAMOND_BLK:55,
  PUMPKIN:56, JACK_LANTERN:57, CACTUS:58, SUGARCANE:59,
  TALL_GRASS:60, POPPY:61, DANDELION:62, CORNFLOWER:63,
  MUSH_RED:64, MUSH_BROWN:65, TORCH:66, LADDER:67, MOSS:68,
  STALACTITE:69, DEAD_BUSH:70, CHERRY_PETAL:71
};

// Block metadata: [nameVi, nameEn, topT, sideT, botT, flags]
// flags: solid, transparent, cross (plant), light (0..15), toolType, dropId, hard, interact, frontT
const BLOCK_DEF = {};
function defB(id, nameVi, nameEn, top, side, bot, o={}) {
  BLOCK_DEF[id] = {
    id, nameVi, nameEn, top, side, bot,
    front: o.front !== undefined ? o.front : side,
    solid: o.solid !== undefined ? o.solid : true,
    transparent: !!o.transparent,
    cross: !!o.cross,
    light: o.light || 0,
    liquid: o.liquid || 0, // 1=water, 2=lava
    tool: o.tool || 'hand',
    hard: o.hard !== undefined ? o.hard : 1.0,
    drop: o.drop !== undefined ? o.drop : id,
    dropCount: o.dropCount || 1,
    interact: o.interact || null,
    unbreakable: !!o.unbreakable,
    wind: !!o.wind,
    climb: !!o.climb,
    step: o.step || 'stone',
    cat: o.cat || 'blocks'
  };
}
defB(B.GRASS,'Cỏ','Grass Block',T.GRASS_TOP,T.GRASS_SIDE,T.DIRT,{tool:'shovel',drop:B.DIRT,step:'grass'});
defB(B.DIRT,'Đất','Dirt',T.DIRT,T.DIRT,T.DIRT,{tool:'shovel',step:'grass'});
defB(B.STONE,'Đá','Stone',T.STONE,T.STONE,T.STONE,{tool:'pick',drop:B.COBBLESTONE});
defB(B.DEEPSLATE,'Đá phiến sâu','Deepslate',T.DEEPSLATE,T.DEEPSLATE,T.DEEPSLATE,{tool:'pick',drop:B.COBBLESTONE,hard:1.4});
defB(B.COBBLESTONE,'Đá cuội','Cobblestone',T.COBBLESTONE,T.COBBLESTONE,T.COBBLESTONE,{tool:'pick'});
defB(B.BEDROCK,'Đá nền (Bedrock)','Bedrock',T.BEDROCK,T.BEDROCK,T.BEDROCK,{unbreakable:true});
defB(B.SAND,'Cát','Sand',T.SAND,T.SAND,T.SAND,{tool:'shovel',step:'sand'});
defB(B.SANDSTONE,'Đá cát kết','Sandstone',T.SANDSTONE_TOP,T.SANDSTONE_SIDE,T.SANDSTONE_TOP,{tool:'pick'});
defB(B.GRAVEL,'Sỏi','Gravel',T.GRAVEL,T.GRAVEL,T.GRAVEL,{tool:'shovel',step:'sand'});
defB(B.CLAY,'Đất sét','Clay',T.CLAY,T.CLAY,T.CLAY,{tool:'shovel',step:'sand'});
defB(B.SNOW_BLOCK,'Khối tuyết','Snow Block',T.SNOW,T.SNOW,T.SNOW,{tool:'shovel',step:'sand'});
defB(B.SNOW_GRASS,'Cỏ tuyết','Snowy Grass',T.SNOW,T.SNOW_GRASS_SIDE,T.DIRT,{tool:'shovel',drop:B.DIRT,step:'sand'});
defB(B.ICE,'Băng','Ice',T.ICE,T.ICE,T.ICE,{transparent:true,tool:'pick'});
defB(B.WATER,'Nước','Water',T.WATER,T.WATER,T.WATER,{solid:false,transparent:true,liquid:1,drop:0});
defB(B.LAVA,'Dung nham','Lava',T.LAVA,T.LAVA,T.LAVA,{solid:false,transparent:false,liquid:2,light:15,drop:0});
defB(B.OAK_LOG,'Gỗ sồi','Oak Log',T.OAK_LOG_TOP,T.OAK_LOG_SIDE,T.OAK_LOG_TOP,{tool:'axe',step:'wood'});
defB(B.OAK_PLANKS,'Ván sồi','Oak Planks',T.OAK_PLANKS,T.OAK_PLANKS,T.OAK_PLANKS,{tool:'axe',step:'wood'});
defB(B.OAK_LEAVES,'Lá sồi','Oak Leaves',T.OAK_LEAVES,T.OAK_LEAVES,T.OAK_LEAVES,{transparent:true,wind:true,drop:0,step:'grass'});
defB(B.BIRCH_LOG,'Gỗ bạch dương','Birch Log',T.BIRCH_LOG_TOP,T.BIRCH_LOG_SIDE,T.BIRCH_LOG_TOP,{tool:'axe',step:'wood'});
defB(B.BIRCH_PLANKS,'Ván bạch dương','Birch Planks',T.BIRCH_PLANKS,T.BIRCH_PLANKS,T.BIRCH_PLANKS,{tool:'axe',step:'wood'});
defB(B.BIRCH_LEAVES,'Lá bạch dương','Birch Leaves',T.BIRCH_LEAVES,T.BIRCH_LEAVES,T.BIRCH_LEAVES,{transparent:true,wind:true,drop:0,step:'grass'});
defB(B.SPRUCE_LOG,'Gỗ thông','Spruce Log',T.SPRUCE_LOG_TOP,T.SPRUCE_LOG_SIDE,T.SPRUCE_LOG_TOP,{tool:'axe',step:'wood'});
defB(B.SPRUCE_PLANKS,'Ván thông','Spruce Planks',T.SPRUCE_PLANKS,T.SPRUCE_PLANKS,T.SPRUCE_PLANKS,{tool:'axe',step:'wood'});
defB(B.SPRUCE_LEAVES,'Lá thông','Spruce Leaves',T.SPRUCE_LEAVES,T.SPRUCE_LEAVES,T.SPRUCE_LEAVES,{transparent:true,wind:true,drop:0,step:'grass'});
defB(B.CHERRY_LOG,'Gỗ anh đào','Cherry Log',T.OAK_LOG_TOP,T.CHERRY_LOG_SIDE,T.OAK_LOG_TOP,{tool:'axe',step:'wood'});
defB(B.CHERRY_PLANKS,'Ván anh đào','Cherry Planks',T.CHERRY_PLANKS,T.CHERRY_PLANKS,T.CHERRY_PLANKS,{tool:'axe',step:'wood'});
defB(B.CHERRY_LEAVES,'Hoa anh đào','Cherry Leaves',T.CHERRY_LEAVES,T.CHERRY_LEAVES,T.CHERRY_LEAVES,{transparent:true,wind:true,drop:B.CHERRY_PETAL,step:'grass'});
defB(B.COAL_ORE,'Quặng than','Coal Ore',T.COAL_ORE,T.COAL_ORE,T.COAL_ORE,{tool:'pick',drop:1001,cat:'nature'});
defB(B.COPPER_ORE,'Quặng đồng','Copper Ore',T.COPPER_ORE,T.COPPER_ORE,T.COPPER_ORE,{tool:'pick',drop:1002,cat:'nature'});
defB(B.IRON_ORE,'Quặng sắt','Iron Ore',T.IRON_ORE,T.IRON_ORE,T.IRON_ORE,{tool:'pick',drop:1003,cat:'nature'});
defB(B.GOLD_ORE,'Quặng vàng','Gold Ore',T.GOLD_ORE,T.GOLD_ORE,T.GOLD_ORE,{tool:'pick',drop:1004,cat:'nature'});
defB(B.LAPIS_ORE,'Quặng lưu ly','Lapis Ore',T.LAPIS_ORE,T.LAPIS_ORE,T.LAPIS_ORE,{tool:'pick',drop:1006,dropCount:3,cat:'nature'});
defB(B.REDSTONE_ORE,'Quặng đá đỏ','Redstone Ore',T.REDSTONE_ORE,T.REDSTONE_ORE,T.REDSTONE_ORE,{tool:'pick',drop:1007,dropCount:3,light:4,cat:'nature'});
defB(B.DIAMOND_ORE,'Quặng kim cương','Diamond Ore',T.DIAMOND_ORE,T.DIAMOND_ORE,T.DIAMOND_ORE,{tool:'pick',drop:1005,cat:'nature'});
defB(B.OBSIDIAN,'Hắc diện thạch','Obsidian',T.OBSIDIAN,T.OBSIDIAN,T.OBSIDIAN,{tool:'pick',hard:2.8});
defB(B.STONE_BRICK,'Gạch đá','Stone Bricks',T.STONE_BRICK,T.STONE_BRICK,T.STONE_BRICK,{tool:'pick'});
defB(B.MOSSY_COBBLE,'Đá cuội rêu','Mossy Cobble',T.MOSSY_COBBLE,T.MOSSY_COBBLE,T.MOSSY_COBBLE,{tool:'pick'});
defB(B.BRICK,'Gạch đất nung','Bricks',T.BRICK,T.BRICK,T.BRICK,{tool:'pick'});
defB(B.GLASS,'Kính','Glass',T.GLASS,T.GLASS,T.GLASS,{transparent:true,drop:0});
defB(B.CRAFT_TABLE,'Bàn chế tạo','Crafting Table',T.CRAFT_TOP,T.CRAFT_SIDE,T.OAK_PLANKS,{front:T.CRAFT_FRONT,tool:'axe',interact:'craft',step:'wood'});
defB(B.FURNACE,'Lò nung','Furnace',T.FURNACE_TOP,T.FURNACE_SIDE,T.FURNACE_TOP,{front:T.FURNACE_FRONT,tool:'pick',interact:'furnace'});
defB(B.FURNACE_LIT,'Lò nung (cháy)','Lit Furnace',T.FURNACE_TOP,T.FURNACE_SIDE,T.FURNACE_TOP,{front:T.FURNACE_LIT,light:13,tool:'pick',interact:'furnace',drop:B.FURNACE});
defB(B.CHEST,'Rương','Chest',T.CHEST_TOP,T.CHEST_SIDE,T.CHEST_TOP,{front:T.CHEST_FRONT,tool:'axe',interact:'chest',step:'wood'});
defB(B.BOOKSHELF,'Kệ sách','Bookshelf',T.OAK_PLANKS,T.BOOKSHELF,T.OAK_PLANKS,{tool:'axe',step:'wood'});
defB(B.TNT,'Thuốc nổ TNT','TNT',T.TNT_TOP,T.TNT_SIDE,T.TNT_BOT,{interact:'tnt'});
defB(B.GLOWSTONE,'Đá phát sáng','Glowstone',T.GLOWSTONE,T.GLOWSTONE,T.GLOWSTONE,{light:15});
defB(B.WOOL_WHITE,'Len trắng','White Wool',T.WOOL_WHITE,T.WOOL_WHITE,T.WOOL_WHITE,{step:'grass'});
defB(B.WOOL_RED,'Len đỏ','Red Wool',T.WOOL_RED,T.WOOL_RED,T.WOOL_RED,{step:'grass'});
defB(B.WOOL_BLUE,'Len xanh','Blue Wool',T.WOOL_BLUE,T.WOOL_BLUE,T.WOOL_BLUE,{step:'grass'});
defB(B.WOOL_PINK,'Len hồng','Pink Wool',T.WOOL_PINK,T.WOOL_PINK,T.WOOL_PINK,{step:'grass'});
defB(B.BED,'Giường ngủ','Bed',T.BED_TOP,T.WOOL_RED,T.OAK_PLANKS,{interact:'bed',step:'wood'});
defB(B.COAL_BLK,'Khối than','Coal Block',T.COAL_BLK,T.COAL_BLK,T.COAL_BLK,{tool:'pick'});
defB(B.IRON_BLK,'Khối sắt','Iron Block',T.IRON_BLK,T.IRON_BLK,T.IRON_BLK,{tool:'pick'});
defB(B.GOLD_BLK,'Khối vàng','Gold Block',T.GOLD_BLK,T.GOLD_BLK,T.GOLD_BLK,{tool:'pick'});
defB(B.DIAMOND_BLK,'Khối kim cương','Diamond Block',T.DIAMOND_BLK,T.DIAMOND_BLK,T.DIAMOND_BLK,{tool:'pick'});
defB(B.PUMPKIN,'Bí ngô','Pumpkin',T.PUMPKIN_TOP,T.PUMPKIN_SIDE,T.PUMPKIN_TOP,{front:T.PUMPKIN_FACE,tool:'axe',step:'wood'});
defB(B.JACK_LANTERN,'Đèn bí ngô','Jack o\'Lantern',T.PUMPKIN_TOP,T.PUMPKIN_SIDE,T.PUMPKIN_TOP,{front:T.PUMPKIN_LIT,light:15,tool:'axe',step:'wood'});
defB(B.CACTUS,'Xương rồng','Cactus',T.CACTUS_TOP,T.CACTUS_SIDE,T.CACTUS_TOP,{transparent:true,step:'grass'});
defB(B.SUGARCANE,'Mía','Sugar Cane',T.SUGARCANE,T.SUGARCANE,T.SUGARCANE,{solid:false,transparent:true,cross:true,wind:true,cat:'nature'});
defB(B.TALL_GRASS,'Cỏ cao','Tall Grass',T.TALL_GRASS,T.TALL_GRASS,T.TALL_GRASS,{solid:false,transparent:true,cross:true,wind:true,drop:1030,cat:'nature'});
defB(B.POPPY,'Hoa anh túc','Poppy',T.POPPY,T.POPPY,T.POPPY,{solid:false,transparent:true,cross:true,wind:true,cat:'nature'});
defB(B.DANDELION,'Bồ công anh','Dandelion',T.DANDELION,T.DANDELION,T.DANDELION,{solid:false,transparent:true,cross:true,wind:true,cat:'nature'});
defB(B.CORNFLOWER,'Hoa thanh cúc','Cornflower',T.CORNFLOWER,T.CORNFLOWER,T.CORNFLOWER,{solid:false,transparent:true,cross:true,wind:true,cat:'nature'});
defB(B.MUSH_RED,'Nấm đỏ','Red Mushroom',T.MUSH_RED,T.MUSH_RED,T.MUSH_RED,{solid:false,transparent:true,cross:true,cat:'food'});
defB(B.MUSH_BROWN,'Nấm nâu','Brown Mushroom',T.MUSH_BROWN,T.MUSH_BROWN,T.MUSH_BROWN,{solid:false,transparent:true,cross:true,cat:'food'});
defB(B.TORCH,'Đuốc','Torch',T.TORCH,T.TORCH,T.TORCH,{solid:false,transparent:true,cross:true,light:14,cat:'blocks'});
defB(B.LADDER,'Thang gỗ','Ladder',T.LADDER,T.LADDER,T.LADDER,{solid:false,transparent:true,cross:true,climb:true,cat:'blocks'});
defB(B.MOSS,'Rêu xanh','Moss Block',T.MOSS,T.MOSS,T.MOSS,{step:'grass',cat:'nature'});
defB(B.STALACTITE,'Nhũ đá','Dripstone',T.STALACTITE,T.STALACTITE,T.STALACTITE,{solid:false,transparent:true,cross:true,cat:'nature'});
defB(B.DEAD_BUSH,'Bụi khô','Dead Bush',T.DEAD_BUSH,T.DEAD_BUSH,T.DEAD_BUSH,{solid:false,transparent:true,cross:true,drop:1000,cat:'nature'});
defB(B.CHERRY_PETAL,'Cánh hoa đào','Pink Petals',T.CHERRY_PETAL,T.CHERRY_PETAL,T.CHERRY_PETAL,{solid:false,transparent:true,cross:true,wind:true,cat:'nature'});

// Non-block Items (>=1000)
const ITEM_DEF = {};
function defI(id, nameVi, nameEn, kind, color, o={}) {
  ITEM_DEF[id] = {
    id, nameVi, nameEn, kind, color,
    maxStack: o.maxStack || (o.dur ? 1 : 64),
    dur: o.dur || 0,
    dmg: o.dmg || 1,
    speed: o.speed || 1,
    tool: o.tool || null,
    armorSlot: o.armorSlot || null, // 0=helmet,1=chest,2=legs,3=boots
    armorVal: o.armorVal || 0,
    food: o.food || 0,
    sat: o.sat || 0,
    fuel: o.fuel || 0,
    effect: o.effect || null,
    cat: o.cat || 'nature',
    accent: o.accent || '#d8b47c'
  };
}
defI(1000,'Gậy gỗ','Stick','stick','#8f6338',{fuel:10,cat:'nature'});
defI(1001,'Than đá','Coal','gem','#262626',{fuel:80,cat:'nature'});
defI(1002,'Đồng thô','Raw Copper','ore','#c97343',{cat:'nature'});
defI(1003,'Sắt thô','Raw Iron','ore','#c4a48b',{cat:'nature'});
defI(1004,'Vàng thô','Raw Gold','ore','#e8b82e',{cat:'nature'});
defI(1005,'Kim cương','Diamond','diamond','#47e6e0',{cat:'nature'});
defI(1006,'Đá lưu ly','Lapis Lazuli','gem','#2d5fd9',{cat:'nature'});
defI(1007,'Đá đỏ','Redstone Dust','dust','#d92323',{cat:'nature'});
defI(1008,'Thỏi đồng','Copper Ingot','ingot','#d67740',{cat:'nature'});
defI(1009,'Thỏi sắt','Iron Ingot','ingot','#d6d8db',{cat:'nature'});
defI(1010,'Thỏi vàng','Gold Ingot','ingot','#f2cf3b',{cat:'nature'});
defI(1011,'Thuốc súng','Gunpowder','dust','#585858',{cat:'nature'});
defI(1012,'Xương','Bone','bone','#e6e2cf',{cat:'nature'});
defI(1013,'Sợi tơ','String','string','#ececec',{cat:'nature'});
defI(1014,'Da thú','Leather','leather','#96582a',{cat:'nature'});
defI(1015,'Lông vũ','Feather','feather','#f0f0f0',{cat:'nature'});

// Foods
defI(1030,'Hạt lúa mì','Wheat Seeds','seed','#6fa83b',{cat:'food'});
defI(1031,'Lúa mì','Wheat','wheat','#e0b83a',{cat:'food'});
defI(1032,'Bánh mì','Bread','bread','#cc8b3b',{food:5,sat:6,cat:'food'});
defI(1033,'Thịt heo sống','Raw Porkchop','meat','#e0948c',{food:3,cat:'food'});
defI(1034,'Thịt heo chín','Cooked Porkchop','meat','#b5643e',{food:8,effect:{id:'regen',name:'Regeneration',sec:4,color:'#ff77b7'},cat:'food'});
defI(1035,'Thịt bò sống','Raw Beef','meat','#c94a4a',{food:3,cat:'food'});
defI(1036,'Bít tết','Steak','meat','#753f28',{food:8,effect:{id:'regen',name:'Regeneration',sec:5,color:'#ff77b7'},cat:'food'});
defI(1037,'Táo đỏ','Apple','apple','#d92929',{food:4,cat:'food'});
defI(1038,'Táo vàng','Golden Apple','apple','#f7cf2c',{food:6,effect:{id:'regen',name:'Regeneration',sec:12,color:'#ff77b7'},cat:'food'});
defI(1039,'Bình thở dưới nước','Water Breathing Potion','potion','#3aa8e8',{food:2,effect:{id:'water_breath',name:'Water Breathing',sec:180,color:'#4fc3f7'},cat:'food'});

// Tools & Weapons
const TOOL_MATS = [
  {prefix:'wood', nameVi:'gỗ', nameEn:'Wooden', col:'#9e713f', dur:60, spd:1.35, dmg:3, base:1050},
  {prefix:'stone', nameVi:'đá', nameEn:'Stone', col:'#8a8a8a', dur:132, spd:1.65, dmg:4, base:1060},
  {prefix:'iron', nameVi:'sắt', nameEn:'Iron', col:'#d6d8db', dur:250, spd:2.1, dmg:6, base:1070},
  {prefix:'diamond', nameVi:'kim cương', nameEn:'Diamond', col:'#43e5df', dur:1561, spd:2.8, dmg:8, base:1080},
];
for (const m of TOOL_MATS) {
  defI(m.base+0, 'Cúp '+m.nameVi, m.nameEn+' Pickaxe', 'pickaxe', m.col, {dur:m.dur,speed:m.spd,dmg:m.dmg-1,tool:'pick',cat:'tools'});
  defI(m.base+1, 'Rìu '+m.nameVi, m.nameEn+' Axe', 'axe', m.col, {dur:m.dur,speed:m.spd,dmg:m.dmg+1,tool:'axe',cat:'tools'});
  defI(m.base+2, 'Xẻng '+m.nameVi, m.nameEn+' Shovel', 'shovel', m.col, {dur:m.dur,speed:m.spd,dmg:m.dmg-2,tool:'shovel',cat:'tools'});
  defI(m.base+3, 'Kiếm '+m.nameVi, m.nameEn+' Sword', 'sword', m.col, {dur:m.dur,speed:1.2,dmg:m.dmg+2,tool:'sword',cat:'tools'});
}

// Armor (Leather, Iron, Diamond)
const ARM_MATS = [
  {nameVi:'da', nameEn:'Leather', col:'#8f5228', vals:[1,3,2,1], dur:80, base:1100},
  {nameVi:'sắt', nameEn:'Iron', col:'#d4d7db', vals:[2,6,5,2], dur:240, base:1110},
  {nameVi:'kim cương', nameEn:'Diamond', col:'#45e6e0', vals:[3,8,6,3], dur:520, base:1120},
];
for (const a of ARM_MATS) {
  defI(a.base+0, 'Mũ '+a.nameVi, a.nameEn+' Helmet', 'helmet', a.col, {dur:a.dur,armorSlot:0,armorVal:a.vals[0],cat:'tools'});
  defI(a.base+1, 'Áo giáp '+a.nameVi, a.nameEn+' Chestplate', 'chestplate', a.col, {dur:a.dur+60,armorSlot:1,armorVal:a.vals[1],cat:'tools'});
  defI(a.base+2, 'Quần giáp '+a.nameVi, a.nameEn+' Leggings', 'leggings', a.col, {dur:a.dur+40,armorSlot:2,armorVal:a.vals[2],cat:'tools'});
  defI(a.base+3, 'Giày '+a.nameVi, a.nameEn+' Boots', 'boots', a.col, {dur:a.dur-10,armorSlot:3,armorVal:a.vals[3],cat:'tools'});
}
defI(1130,'Khiên','Shield','shield','#8c6239',{dur:336,armorVal:2,cat:'tools'});
defI(1131,'Xô trống','Bucket','bucket','#b9bec4',{maxStack:1,cat:'tools'});
defI(1132,'Xô nước','Water Bucket','bucket_water','#3573f0',{maxStack:1,cat:'tools'});

function getMeta(id) {
  if (!id) return null;
  if (id >= 1000) return ITEM_DEF[id] || null;
  return BLOCK_DEF[id] || null;
}
function getName(id) {
  const m = getMeta(id);
  if (!m) return '';
  return LANG === 'en' ? m.nameEn : m.nameVi;
}
function isBlock(id) { return id > 0 && id < 1000 && !!BLOCK_DEF[id]; }
function isSolid(id) { return id > 0 && id < 1000 && BLOCK_DEF[id] && BLOCK_DEF[id].solid; }
function isOpaque(id) {
  if (!id || id >= 1000) return false;
  const d = BLOCK_DEF[id];
  return d && d.solid && !d.transparent && !d.cross;
}
function getMaxStack(id) {
  const m = getMeta(id);
  return m ? (m.maxStack || 64) : 64;
}

// Fuel values for planks/logs/coal
function getFuelTime(id) {
  if (!id) return 0;
  if (id === 1001) return 80;
  if (id === B.COAL_BLK) return 600;
  if (id === 1000) return 10;
  if ([B.OAK_LOG,B.BIRCH_LOG,B.SPRUCE_LOG,B.CHERRY_LOG,B.OAK_PLANKS,B.BIRCH_PLANKS,B.SPRUCE_PLANKS,B.CHERRY_PLANKS,B.CRAFT_TABLE,B.CHEST].includes(id)) return 25;
  return 0;
}

// Smelting recipes (inputId -> outputId)
const SMELTING = {
  [1002]: 1008, // Raw copper -> ingot
  [1003]: 1009, // Raw iron -> ingot
  [1004]: 1010, // Raw gold -> ingot
  [B.IRON_ORE]: 1009,
  [B.GOLD_ORE]: 1010,
  [B.COPPER_ORE]: 1008,
  [B.SAND]: B.GLASS,
  [B.COBBLESTONE]: B.STONE,
  [B.CLAY]: B.BRICK,
  [B.OAK_LOG]: 1001,
  [B.BIRCH_LOG]: 1001,
  [B.SPRUCE_LOG]: 1001,
  [1033]: 1034, // pork
  [1035]: 1036, // beef
};

// Crafting Recipes: { out:[id,count], req:[[id,cnt],...], needTable:bool, cat:'blocks'|'tools'|'food'|'nature', pat?:2d }
const RECIPES = [
  // Basic 2x2
  { out:[B.OAK_PLANKS,4], req:[[B.OAK_LOG,1]], cat:'blocks' },
  { out:[B.BIRCH_PLANKS,4], req:[[B.BIRCH_LOG,1]], cat:'blocks' },
  { out:[B.SPRUCE_PLANKS,4], req:[[B.SPRUCE_LOG,1]], cat:'blocks' },
  { out:[B.CHERRY_PLANKS,4], req:[[B.CHERRY_LOG,1]], cat:'blocks' },
  { out:[1000,4], req:[[B.OAK_PLANKS,2]], cat:'nature', altPlanks:true },
  { out:[B.CRAFT_TABLE,1], req:[[B.OAK_PLANKS,4]], cat:'blocks', altPlanks:true },
  { out:[B.TORCH,4], req:[[1001,1],[1000,1]], cat:'blocks' },
  { out:[B.MOSSY_COBBLE,1], req:[[B.COBBLESTONE,1],[B.MOSS,1]], cat:'blocks' },
  // 3x3 Blocks & Utility
  { out:[B.FURNACE,1], req:[[B.COBBLESTONE,8]], needTable:true, cat:'blocks' },
  { out:[B.CHEST,1], req:[[B.OAK_PLANKS,8]], needTable:true, cat:'blocks', altPlanks:true },
  { out:[B.STONE_BRICK,4], req:[[B.STONE,4]], cat:'blocks' },
  { out:[B.LADDER,3], req:[[1000,7]], needTable:true, cat:'blocks' },
  { out:[B.BOOKSHELF,1], req:[[B.OAK_PLANKS,6],[1014,3]], needTable:true, cat:'blocks', altPlanks:true },
  { out:[B.BED,1], req:[[B.WOOL_WHITE,3],[B.OAK_PLANKS,3]], needTable:true, cat:'blocks', altPlanks:true },
  { out:[B.TNT,1], req:[[1011,5],[B.SAND,4]], needTable:true, cat:'blocks' },
  { out:[B.JACK_LANTERN,1], req:[[B.PUMPKIN,1],[B.TORCH,1]], cat:'blocks' },
  { out:[B.GLOWSTONE,1], req:[[1007,2],[B.GLASS,1]], cat:'blocks' },
  { out:[B.WOOL_RED,1], req:[[B.WOOL_WHITE,1],[B.POPPY,1]], cat:'blocks' },
  { out:[B.WOOL_BLUE,1], req:[[B.WOOL_WHITE,1],[B.CORNFLOWER,1]], cat:'blocks' },
  { out:[B.WOOL_PINK,1], req:[[B.WOOL_WHITE,1],[B.CHERRY_PETAL,1]], cat:'blocks' },
  { out:[B.COAL_BLK,1], req:[[1001,9]], needTable:true, cat:'nature' },
  { out:[B.IRON_BLK,1], req:[[1009,9]], needTable:true, cat:'nature' },
  { out:[B.GOLD_BLK,1], req:[[1010,9]], needTable:true, cat:'nature' },
  { out:[B.DIAMOND_BLK,1], req:[[1005,9]], needTable:true, cat:'nature' },
  { out:[1009,9], req:[[B.IRON_BLK,1]], cat:'nature' },
  { out:[1010,9], req:[[B.GOLD_BLK,1]], cat:'nature' },
  { out:[1005,9], req:[[B.DIAMOND_BLK,1]], cat:'nature' },
  // Food & Potions
  { out:[1032,1], req:[[1031,3]], needTable:true, cat:'food' },
  { out:[1038,1], req:[[1037,1],[1010,8]], needTable:true, cat:'food' },
  { out:[1039,1], req:[[B.GLASS,1],[B.SUGARCANE,2],[1006,1]], cat:'food' },
  // Wooden Tools
  { out:[1050,1], req:[[B.OAK_PLANKS,3],[1000,2]], needTable:true, cat:'tools', altPlanks:true },
  { out:[1051,1], req:[[B.OAK_PLANKS,3],[1000,2]], needTable:true, cat:'tools', altPlanks:true },
  { out:[1052,1], req:[[B.OAK_PLANKS,1],[1000,2]], needTable:true, cat:'tools', altPlanks:true },
  { out:[1053,1], req:[[B.OAK_PLANKS,2],[1000,1]], needTable:true, cat:'tools', altPlanks:true },
  // Stone Tools
  { out:[1060,1], req:[[B.COBBLESTONE,3],[1000,2]], needTable:true, cat:'tools' },
  { out:[1061,1], req:[[B.COBBLESTONE,3],[1000,2]], needTable:true, cat:'tools' },
  { out:[1062,1], req:[[B.COBBLESTONE,1],[1000,2]], needTable:true, cat:'tools' },
  { out:[1063,1], req:[[B.COBBLESTONE,2],[1000,1]], needTable:true, cat:'tools' },
  // Iron Tools
  { out:[1070,1], req:[[1009,3],[1000,2]], needTable:true, cat:'tools' },
  { out:[1071,1], req:[[1009,3],[1000,2]], needTable:true, cat:'tools' },
  { out:[1072,1], req:[[1009,1],[1000,2]], needTable:true, cat:'tools' },
  { out:[1073,1], req:[[1009,2],[1000,1]], needTable:true, cat:'tools' },
  // Diamond Tools
  { out:[1080,1], req:[[1005,3],[1000,2]], needTable:true, cat:'tools' },
  { out:[1081,1], req:[[1005,3],[1000,2]], needTable:true, cat:'tools' },
  { out:[1082,1], req:[[1005,1],[1000,2]], needTable:true, cat:'tools' },
  { out:[1083,1], req:[[1005,2],[1000,1]], needTable:true, cat:'tools' },
  // Shield & Bucket
  { out:[1130,1], req:[[B.OAK_PLANKS,6],[1009,1]], needTable:true, cat:'tools', altPlanks:true },
  { out:[1131,1], req:[[1009,3]], needTable:true, cat:'tools' },
  // Armor Leather / Iron / Diamond
  { out:[1100,1], req:[[1014,5]], needTable:true, cat:'tools' },
  { out:[1101,1], req:[[1014,8]], needTable:true, cat:'tools' },
  { out:[1102,1], req:[[1014,7]], needTable:true, cat:'tools' },
  { out:[1103,1], req:[[1014,4]], needTable:true, cat:'tools' },
  { out:[1110,1], req:[[1009,5]], needTable:true, cat:'tools' },
  { out:[1111,1], req:[[1009,8]], needTable:true, cat:'tools' },
  { out:[1112,1], req:[[1009,7]], needTable:true, cat:'tools' },
  { out:[1113,1], req:[[1009,4]], needTable:true, cat:'tools' },
  { out:[1120,1], req:[[1005,5]], needTable:true, cat:'tools' },
  { out:[1121,1], req:[[1005,8]], needTable:true, cat:'tools' },
  { out:[1122,1], req:[[1005,7]], needTable:true, cat:'tools' },
  { out:[1123,1], req:[[1005,4]], needTable:true, cat:'tools' },
];

const PLANK_IDS = [B.OAK_PLANKS, B.BIRCH_PLANKS, B.SPRUCE_PLANKS, B.CHERRY_PLANKS];

// Language strings
let LANG = 'vi';
const I18N = {
  vi: {
    singleplayer:'Chơi đơn (Singleplayer)', multiplayer:'Chơi chung (LAN)',
    mods:'Mods / Đồ họa', worlds:'Thế giới đã lưu', options:'Tùy chọn...', fullscreen:'Toàn màn hình'
  },
  en: {
    singleplayer:'Singleplayer', multiplayer:'Multiplayer',
    mods:'Mods / Shaders', worlds:'Worlds / Saves', options:'Options...', fullscreen:'Fullscreen'
  }
};
const SPLASHES = [
  'Made in Vinh Long!',
  '11A6 Edition!',
  'Infinite Caves & Biomes!',
  'Android APK Ready!',
  'Chơi chung LAN cực mượt!',
  'Survival & Crafting!',
  'Hold 1.5s to Mine!',
  'Powered by WebGL2!'
];

// ============================================================
// PROCEDURAL 16x16 PIXEL-ART TEXTURE ATLAS (512x512)
// ============================================================
const atlasCanvas = document.createElement('canvas');
atlasCanvas.width = ATLAS_PX;
atlasCanvas.height = ATLAS_PX;
const actx = atlasCanvas.getContext('2d', { willReadFrequently: true });
actx.imageSmoothingEnabled = false;

function tHash(x, y, s=1) {
  let n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}
function tilePos(id) {
  return [(id % ATLAS_GRID) * TILE_PX, Math.floor(id / ATLAS_GRID) * TILE_PX];
}
function pxRect(tid, x, y, w, h, col) {
  const [ox, oy] = tilePos(tid);
  actx.fillStyle = col;
  actx.fillRect(ox + x, oy + y, w, h);
}
function pxClear(tid) {
  const [ox, oy] = tilePos(tid);
  actx.clearRect(ox, oy, TILE_PX, TILE_PX);
}
function clamp255(v) { return v < 0 ? 0 : (v > 255 ? 255 : v | 0); }
function shadeRGB(rgb, delta) {
  return `rgb(${clamp255(rgb[0]+delta)},${clamp255(rgb[1]+delta)},${clamp255(rgb[2]+delta)})`;
}
function fillNoise(tid, rgb, spread, seed=1) {
  const [ox, oy] = tilePos(tid);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = (tHash(x, y, seed) - 0.5) * 2 * spread;
      actx.fillStyle = shadeRGB(rgb, n);
      actx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}
function fillOre(tid, baseRgb, oreRgb, seed, isDeep=false) {
  fillNoise(tid, baseRgb, 18, seed);
  // subtle cracks
  for (let i=0;i<6;i++){
    const sx=Math.floor(tHash(i,2,seed)*13), sy=Math.floor(tHash(i,5,seed)*15);
    pxRect(tid, sx, sy, 3, 1, shadeRGB(baseRgb, -24));
  }
  const spots = [[3,3],[4,3],[3,4],[9,2],[10,3],[11,3],[5,9],[6,9],[6,10],[11,10],[12,11],[11,11],[3,12],[4,13]];
  for (let i=0;i<spots.length;i++) {
    const [sx,sy] = spots[i];
    const jitter = tHash(sx,sy,seed+7) > 0.3;
    if (jitter) {
      pxRect(tid, sx, sy, 1, 1, shadeRGB(oreRgb, (tHash(i,9,seed)-0.4)*38));
      if (tHash(i,3,seed)>0.65) pxRect(tid, sx, sy, 1, 1, shadeRGB(oreRgb, 55));
    }
  }
}
function fillPlanks(tid, baseRgb, seed) {
  fillNoise(tid, baseRgb, 10, seed);
  for (let y = 0; y < 16; y += 4) {
    pxRect(tid, 0, y, 16, 1, shadeRGB(baseRgb, -28));
    pxRect(tid, 0, y+1, 16, 1, shadeRGB(baseRgb, 10));
    const seam = Math.floor(tHash(y, 3, seed) * 14) + 1;
    pxRect(tid, seam, y, 1, 4, shadeRGB(baseRgb, -26));
  }
  // wood grain
  for (let i=0;i<18;i++){
    const gx=Math.floor(tHash(i,1,seed)*13), gy=Math.floor(tHash(i,4,seed)*16);
    pxRect(tid, gx, gy, 3, 1, shadeRGB(baseRgb, (i%2?8:-11)));
  }
}
function fillLeaves(tid, baseRgb, darkRgb, lightRgb, seed) {
  pxClear(tid);
  for (let y=0;y<16;y++) for (let x=0;x<16;x++) {
    const r = tHash(x,y,seed);
    if (r < 0.14) continue; // crisp alpha holes for authentic leaf canopy!
    if (r < 0.42) pxRect(tid,x,y,1,1,shadeRGB(darkRgb, (r-0.25)*30));
    else if (r > 0.80) pxRect(tid,x,y,1,1,shadeRGB(lightRgb, (r-0.8)*30));
    else pxRect(tid,x,y,1,1,shadeRGB(baseRgb, (r-0.55)*28));
  }
}
function fillLogTop(tid, barkRgb, heartRgb, seed) {
  fillNoise(tid, barkRgb, 14, seed);
  pxRect(tid, 2, 2, 12, 12, shadeRGB(heartRgb, -8));
  for (let y=3;y<13;y++) for (let x=3;x<13;x++) {
    const d = Math.max(Math.abs(x-7.5), Math.abs(y-7.5));
    const ring = (Math.floor(d) % 2 === 0) ? 10 : -12;
    pxRect(tid, x, y, 1, 1, shadeRGB(heartRgb, ring + (tHash(x,y,seed)-0.5)*10));
  }
}
function fillLogSide(tid, rgb, streakRgb, seed) {
  fillNoise(tid, rgb, 12, seed);
  for (let x=0;x<16;x++) {
    if (tHash(x,2,seed)>0.45) {
      for (let y=0;y<16;y++) {
        if (tHash(x,y,seed+3)>0.22) pxRect(tid,x,y,1,1,shadeRGB(streakRgb, (tHash(x,y,seed+9)-0.5)*18));
      }
    }
  }
}
function fillCross(tid, drawFn) {
  pxClear(tid);
  drawFn(tid);
}

function buildTextureAtlas() {
  // Grass & Dirt
  fillNoise(T.GRASS_TOP, [102, 168, 62], 22, 1);
  for (let i=0;i<22;i++){
    pxRect(T.GRASS_TOP, Math.floor(tHash(i,1,2)*15), Math.floor(tHash(i,2,2)*15), 1, 2, 'rgb(82,142,46)');
  }
  fillNoise(T.DIRT, [132, 92, 58], 18, 3);
  for (let i=0;i<14;i++) pxRect(T.DIRT, Math.floor(tHash(i,5,3)*14), Math.floor(tHash(i,8,3)*14), 2, 1, 'rgb(104,72,44)');

  fillNoise(T.GRASS_SIDE, [132, 92, 58], 18, 3);
  for (let x=0;x<16;x++) {
    const h = 3 + Math.floor(tHash(x, 0, 12) * 3);
    for (let y=0;y<h;y++) {
      const shade = (y===h-1) ? -22 : (tHash(x,y,4)-0.5)*24;
      pxRect(T.GRASS_SIDE, x, y, 1, 1, shadeRGB([102,168,62], shade));
    }
  }
  // Snow grass side
  fillNoise(T.SNOW_GRASS_SIDE, [132, 92, 58], 16, 3);
  for (let x=0;x<16;x++) {
    const h = 3 + Math.floor(tHash(x, 0, 19) * 3);
    for (let y=0;y<h;y++) pxRect(T.SNOW_GRASS_SIDE, x, y, 1, 1, shadeRGB([236,242,248], (tHash(x,y,6)-0.5)*16));
  }
  // Stone & Cobble & Bedrock
  fillNoise(T.STONE, [132, 134, 136], 18, 5);
  for (let i=0;i<10;i++){
    const sx=Math.floor(tHash(i,2,5)*12), sy=Math.floor(tHash(i,7,5)*15);
    pxRect(T.STONE, sx, sy, 4, 1, shadeRGB([132,134,136], -24));
  }
  fillNoise(T.DEEPSLATE, [80, 82, 88], 16, 52);
  for (let y=0;y<16;y+=2) pxRect(T.DEEPSLATE,0,y,16,1,shadeRGB([80,82,88], y%4===0?-14:8));

  fillNoise(T.COBBLESTONE, [118, 118, 118], 24, 7);
  const cobbleLines = [[0,0,16,1],[0,4,16,1],[0,9,16,1],[0,13,16,1],[5,0,1,4],[11,0,1,4],[3,4,1,5],[9,4,1,5],[14,4,1,5],[6,9,1,4],[12,9,1,4]];
  for (const [x,y,w,h] of cobbleLines) pxRect(T.COBBLESTONE,x,y,w,h,'rgb(68,68,68)');
  fillNoise(T.MOSSY_COBBLE, [114, 118, 110], 22, 7);
  for (const [x,y,w,h] of cobbleLines) pxRect(T.MOSSY_COBBLE,x,y,w,h,'rgb(64,110,56)');
  for (let i=0;i<18;i++) pxRect(T.MOSSY_COBBLE, Math.floor(tHash(i,3,8)*15), Math.floor(tHash(i,9,8)*15), 2, 1, 'rgb(74,138,56)');

  fillNoise(T.BEDROCK, [54, 54, 56], 36, 99);
  for (let i=0;i<22;i++) pxRect(T.BEDROCK, Math.floor(tHash(i,2,15)*14), Math.floor(tHash(i,5,15)*14), 2, 2, 'rgb(22,22,24)');

  // Sand, Sandstone, Gravel, Clay, Snow, Ice
  fillNoise(T.SAND, [224, 208, 152], 14, 9);
  fillNoise(T.SANDSTONE_TOP, [218, 198, 140], 12, 11);
  pxRect(T.SANDSTONE_TOP, 0,0,16,1,'rgb(186,164,112)');
  fillNoise(T.SANDSTONE_SIDE, [218, 198, 140], 10, 12);
  pxRect(T.SANDSTONE_SIDE,0,0,16,3,'rgb(206,184,126)');
  pxRect(T.SANDSTONE_SIDE,0,3,16,1,'rgb(174,152,98)');
  pxRect(T.SANDSTONE_SIDE,0,11,16,1,'rgb(182,160,104)');
  fillNoise(T.GRAVEL, [132, 128, 124], 32, 13);
  fillNoise(T.CLAY, [160, 166, 178], 12, 14);
  fillNoise(T.SNOW, [242, 246, 252], 9, 15);
  fillNoise(T.MOSS, [94, 146, 54], 24, 39);
  fillNoise(T.ICE, [146, 198, 248], 12, 16);
  pxRect(T.ICE,2,2,4,1,'rgba(255,255,255,0.65)');
  pxRect(T.ICE,9,10,5,1,'rgba(255,255,255,0.5)');
  pxRect(T.ICE,3,12,3,1,'rgba(255,255,255,0.45)');

  // Water & Lava
  fillNoise(T.WATER, [48, 122, 218], 18, 17);
  for (let i=0;i<6;i++) pxRect(T.WATER, Math.floor(tHash(i,4,17)*11), i*3, 5, 1, 'rgba(130,200,255,0.55)');
  fillNoise(T.LAVA, [235, 98, 18], 35, 18);
  for (let i=0;i<16;i++) pxRect(T.LAVA, Math.floor(tHash(i,1,18)*13), Math.floor(tHash(i,2,18)*14), 3, 2, i%2?'rgb(255,205,60)':'rgb(185,42,10)');

  // Woods & Leaves
  fillLogTop(T.OAK_LOG_TOP, [104,78,48], [176,142,92], 21);
  fillLogSide(T.OAK_LOG_SIDE, [106,80,48], [76,56,34], 22);
  fillPlanks(T.OAK_PLANKS, [176,140,86], 23);
  fillLeaves(T.OAK_LEAVES, [66,138,44], [38,94,26], [104,172,62], 24);

  fillLogTop(T.BIRCH_LOG_TOP, [220,218,208], [198,176,128], 25);
  fillLogSide(T.BIRCH_LOG_SIDE, [228,226,216], [208,204,196], 26);
  for (let i=0;i<10;i++) pxRect(T.BIRCH_LOG_SIDE, Math.floor(tHash(i,3,26)*13), Math.floor(tHash(i,7,26)*15), 2+Math.floor(tHash(i,1,26)*3), 1, 'rgb(52,50,48)');
  fillPlanks(T.BIRCH_PLANKS, [202,182,126], 27);
  fillLeaves(T.BIRCH_LEAVES, [96,154,56], [62,110,36], [138,186,78], 28);

  fillLogTop(T.SPRUCE_LOG_TOP, [74,52,32], [130,96,62], 29);
  fillLogSide(T.SPRUCE_LOG_SIDE, [72,50,32], [50,34,20], 30);
  fillPlanks(T.SPRUCE_PLANKS, [120,86,52], 31);
  fillLeaves(T.SPRUCE_LEAVES, [48,96,62], [30,68,42], [72,122,82], 32);

  fillLogSide(T.CHERRY_LOG_SIDE, [72,44,48], [46,26,30], 33);
  fillPlanks(T.CHERRY_PLANKS, [226,174,176], 34);
  fillLeaves(T.CHERRY_LEAVES, [242,162,192], [208,118,154], [255,204,224], 35);

  // Ores
  fillOre(T.COAL_ORE, [128,130,132], [28,28,30], 41);
  fillOre(T.COPPER_ORE, [128,130,132], [208,120,72], 42);
  fillOre(T.IRON_ORE, [128,130,132], [210,174,142], 43);
  fillOre(T.GOLD_ORE, [128,130,132], [244,204,48], 44);
  fillOre(T.LAPIS_ORE, [128,130,132], [44,94,214], 45);
  fillOre(T.REDSTONE_ORE, [128,130,132], [218,32,32], 46);
  fillOre(T.DIAMOND_ORE, [128,130,132], [68,236,226], 47);
  fillNoise(T.OBSIDIAN, [26,18,38], 18, 48);
  for (let i=0;i<10;i++) pxRect(T.OBSIDIAN, Math.floor(tHash(i,2,48)*14), Math.floor(tHash(i,5,48)*14), 2, 2, 'rgb(62,40,94)');

  // Bricks & Glass
  fillNoise(T.STONE_BRICK, [130,130,132], 14, 51);
  pxRect(T.STONE_BRICK,0,7,16,1,'rgb(78,78,80)');
  pxRect(T.STONE_BRICK,0,15,16,1,'rgb(78,78,80)');
  pxRect(T.STONE_BRICK,7,0,1,8,'rgb(78,78,80)');
  pxRect(T.STONE_BRICK,15,8,1,8,'rgb(78,78,80)');
  pxRect(T.STONE_BRICK,0,0,16,1,'rgb(160,160,162)');

  fillNoise(T.BRICK, [154, 82, 64], 16, 53);
  for (let y=0;y<16;y+=4){
    pxRect(T.BRICK,0,y+3,16,1,'rgb(186,178,166)');
    const off = (y%8===0)?3:7;
    pxRect(T.BRICK,off,y,1,4,'rgb(186,178,166)');
    pxRect(T.BRICK,(off+8)%16,y,1,4,'rgb(186,178,166)');
  }
  pxClear(T.GLASS);
  pxRect(T.GLASS,0,0,16,1,'rgba(220,242,255,0.9)');
  pxRect(T.GLASS,0,15,16,1,'rgba(200,230,250,0.9)');
  pxRect(T.GLASS,0,0,1,16,'rgba(220,242,255,0.9)');
  pxRect(T.GLASS,15,0,1,16,'rgba(200,230,250,0.9)');
  pxRect(T.GLASS,2,2,3,1,'rgba(255,255,255,0.8)');
  pxRect(T.GLASS,2,3,1,2,'rgba(255,255,255,0.8)');
  pxRect(T.GLASS,11,11,2,1,'rgba(255,255,255,0.65)');
  pxRect(T.GLASS,1,1,14,14,'rgba(195,232,255,0.16)');

  // Crafting Table
  fillPlanks(T.CRAFT_TOP, [186,136,80], 61);
  pxRect(T.CRAFT_TOP,0,0,16,16,'rgba(164,108,56,0.28)');
  pxRect(T.CRAFT_TOP,0,0,16,2,'rgb(104,68,34)');
  pxRect(T.CRAFT_TOP,0,14,16,2,'rgb(104,68,34)');
  pxRect(T.CRAFT_TOP,0,0,2,16,'rgb(104,68,34)');
  pxRect(T.CRAFT_TOP,14,0,2,16,'rgb(104,68,34)');
  pxRect(T.CRAFT_TOP,5,2,1,12,'rgb(82,52,26)');
  pxRect(T.CRAFT_TOP,10,2,1,12,'rgb(82,52,26)');
  pxRect(T.CRAFT_TOP,2,5,12,1,'rgb(82,52,26)');
  pxRect(T.CRAFT_TOP,2,10,12,1,'rgb(82,52,26)');

  fillPlanks(T.CRAFT_SIDE, [154,104,58], 62);
  pxRect(T.CRAFT_SIDE,0,0,16,3,'rgb(122,82,42)');
  pxRect(T.CRAFT_SIDE,3,5,3,6,'rgb(68,68,72)'); // saw/tool
  pxRect(T.CRAFT_SIDE,9,5,4,2,'rgb(176,176,184)');
  pxRect(T.CRAFT_SIDE,10,7,2,6,'rgb(96,62,32)');

  fillPlanks(T.CRAFT_FRONT, [154,104,58], 63);
  pxRect(T.CRAFT_FRONT,0,0,16,3,'rgb(122,82,42)');
  pxRect(T.CRAFT_FRONT,4,5,2,8,'rgb(112,72,38)');
  pxRect(T.CRAFT_FRONT,3,5,4,2,'rgb(180,180,188)');
  pxRect(T.CRAFT_FRONT,10,5,3,7,'rgb(78,78,82)');
  pxRect(T.CRAFT_FRONT,10,11,3,1,'rgb(190,190,198)');

  // Furnace
  fillNoise(T.FURNACE_TOP, [120,120,122], 14, 65);
  pxRect(T.FURNACE_TOP,0,0,16,1,'rgb(82,82,82)');
  fillNoise(T.FURNACE_SIDE, [118,118,120], 14, 66);
  pxRect(T.FURNACE_SIDE,0,13,16,3,'rgb(90,90,92)');
  fillNoise(T.FURNACE_FRONT, [120,120,122], 14, 67);
  pxRect(T.FURNACE_FRONT,3,3,10,4,'rgb(44,44,44)');
  pxRect(T.FURNACE_FRONT,4,10,8,5,'rgb(34,34,34)');
  fillNoise(T.FURNACE_LIT, [120,120,122], 14, 67);
  pxRect(T.FURNACE_LIT,3,3,10,4,'rgb(44,44,44)');
  pxRect(T.FURNACE_LIT,4,10,8,5,'rgb(255,148,28)');
  pxRect(T.FURNACE_LIT,5,11,6,3,'rgb(255,226,90)');

  // Chest
  fillPlanks(T.CHEST_TOP, [168,118,52], 68);
  pxRect(T.CHEST_TOP,0,0,16,1,'rgb(82,54,22)');
  pxRect(T.CHEST_TOP,0,15,16,1,'rgb(82,54,22)');
  pxRect(T.CHEST_TOP,0,0,1,16,'rgb(82,54,22)');
  pxRect(T.CHEST_TOP,15,0,1,16,'rgb(82,54,22)');
  fillPlanks(T.CHEST_SIDE, [158,108,44], 69);
  pxRect(T.CHEST_SIDE,0,5,16,1,'rgb(68,44,18)');
  fillPlanks(T.CHEST_FRONT, [162,112,48], 70);
  pxRect(T.CHEST_FRONT,0,5,16,1,'rgb(68,44,18)');
  pxRect(T.CHEST_FRONT,6,4,4,4,'rgb(214,218,224)');
  pxRect(T.CHEST_FRONT,7,5,2,2,'rgb(138,142,150)');

  // Bookshelf
  fillPlanks(T.BOOKSHELF, [166,128,74], 71);
  pxRect(T.BOOKSHELF,0,0,16,2,'rgb(122,88,46)');
  pxRect(T.BOOKSHELF,0,7,16,2,'rgb(122,88,46)');
  pxRect(T.BOOKSHELF,0,14,16,2,'rgb(122,88,46)');
  const bCols = ['#b52b2b','#2b5eb5','#389438','#d4a832','#7e3ba8','#2d8c8a'];
  for (let i=0;i<6;i++) {
    pxRect(T.BOOKSHELF,1+i*2.4|0,2,2,5,bCols[i]);
    pxRect(T.BOOKSHELF,1+i*2.4|0,9,2,5,bCols[(i+2)%6]);
  }

  // TNT & Glowstone
  fillNoise(T.TNT_TOP, [202,52,44], 16, 72);
  pxRect(T.TNT_TOP,4,4,8,8,'rgb(120,120,120)');
  fillNoise(T.TNT_BOT, [196,48,40], 14, 73);
  fillNoise(T.TNT_SIDE, [204,50,42], 14, 74);
  pxRect(T.TNT_SIDE,0,5,16,6,'rgb(238,234,224)');
  pxRect(T.TNT_SIDE,1,6,3,1,'#111'); pxRect(T.TNT_SIDE,2,7,1,3,'#111');
  pxRect(T.TNT_SIDE,6,6,1,4,'#111'); pxRect(T.TNT_SIDE,7,7,1,1,'#111'); pxRect(T.TNT_SIDE,8,8,1,1,'#111'); pxRect(T.TNT_SIDE,9,6,1,4,'#111');
  pxRect(T.TNT_SIDE,12,6,3,1,'#111'); pxRect(T.TNT_SIDE,13,7,1,3,'#111');

  fillNoise(T.GLOWSTONE, [224,180,88], 42, 75);
  for (let i=0;i<18;i++) pxRect(T.GLOWSTONE, Math.floor(tHash(i,3,75)*14), Math.floor(tHash(i,7,75)*14), 2, 2, i%2?'rgb(255,244,184)':'rgb(152,102,42)');

  // Wools & Bed & Metal Blocks
  fillNoise(T.WOOL_WHITE, [232,232,232], 14, 76);
  fillNoise(T.WOOL_RED, [186,42,42], 16, 77);
  fillNoise(T.WOOL_BLUE, [46,84,188], 16, 78);
  fillNoise(T.WOOL_PINK, [242,148,178], 16, 79);
  fillNoise(T.BED_TOP, [186,42,42], 12, 80);
  pxRect(T.BED_TOP,0,0,16,5,'rgb(238,238,238)');
  pxRect(T.BED_TOP,0,5,16,1,'rgb(140,28,28)');

  fillNoise(T.COAL_BLK, [28,28,32], 10, 81);
  fillNoise(T.IRON_BLK, [212,216,222], 10, 82);
  pxRect(T.IRON_BLK,0,0,16,1,'#fff'); pxRect(T.IRON_BLK,0,15,16,1,'#888');
  fillNoise(T.GOLD_BLK, [246,204,48], 14, 83);
  pxRect(T.GOLD_BLK,0,0,16,1,'#fff2a6'); pxRect(T.GOLD_BLK,0,15,16,1,'#ad7b0e');
  fillNoise(T.DIAMOND_BLK, [76,232,226], 16, 84);
  pxRect(T.DIAMOND_BLK,0,0,16,1,'#c6fffd'); pxRect(T.DIAMOND_BLK,0,15,16,1,'#1e9c9a');

  // Pumpkin
  fillNoise(T.PUMPKIN_TOP, [214,132,32], 14, 85);
  pxRect(T.PUMPKIN_TOP,7,7,2,2,'rgb(112,86,42)');
  fillNoise(T.PUMPKIN_SIDE, [220,136,34], 14, 86);
  for (let x=2;x<16;x+=4) pxRect(T.PUMPKIN_SIDE,x,0,1,16,'rgb(174,98,20)');
  fillNoise(T.PUMPKIN_FACE, [220,136,34], 12, 86);
  pxRect(T.PUMPKIN_FACE,3,4,3,3,'#2b1a06'); pxRect(T.PUMPKIN_FACE,10,4,3,3,'#2b1a06');
  pxRect(T.PUMPKIN_FACE,3,10,10,2,'#2b1a06'); pxRect(T.PUMPKIN_FACE,5,9,2,1,'#2b1a06');
  fillNoise(T.PUMPKIN_LIT, [220,136,34], 12, 86);
  pxRect(T.PUMPKIN_LIT,3,4,3,3,'#ffe955'); pxRect(T.PUMPKIN_LIT,10,4,3,3,'#ffe955');
  pxRect(T.PUMPKIN_LIT,3,10,10,2,'#ffe955');

  // Cactus
  fillNoise(T.CACTUS_TOP, [86,144,58], 16, 88);
  fillNoise(T.CACTUS_SIDE, [78,136,52], 14, 89);
  for (let x=2;x<16;x+=4) pxRect(T.CACTUS_SIDE,x,0,1,16,'rgb(52,98,34)');
  for (let y=2;y<16;y+=4) for (let x=1;x<16;x+=4) pxRect(T.CACTUS_SIDE,x,y,1,1,'#1d2419');

  // Cross plants / Torch / Ladder / Stalactite
  fillCross(T.SUGARCANE, (t)=>{
    for (const x of [3,7,11]) { pxRect(t,x,0,2,16,'rgb(138,188,82)'); pxRect(t,x+1,2,1,14,'rgb(104,154,58)'); }
    pxRect(t,2,4,12,1,'rgb(112,168,62)'); pxRect(t,2,10,12,1,'rgb(122,178,72)');
  });
  fillCross(T.TALL_GRASS, (t)=>{
    const cols = ['#4a8c2d','#62ad3a','#3f7826'];
    for (let x=2;x<14;x+=2) {
      const h = 6 + Math.floor(tHash(x,1,91)*8);
      pxRect(t,x,16-h,1,h,cols[x%3]);
    }
  });
  fillCross(T.POPPY, (t)=>{
    pxRect(t,7,8,2,8,'#3d7a2c'); pxRect(t,6,11,1,3,'#3d7a2c'); pxRect(t,9,10,1,3,'#3d7a2c');
    pxRect(t,5,4,6,4,'#d92626'); pxRect(t,6,3,4,6,'#f03a3a'); pxRect(t,7,5,2,2,'#301818');
  });
  fillCross(T.DANDELION, (t)=>{
    pxRect(t,7,9,2,7,'#498c31'); pxRect(t,6,12,1,2,'#498c31');
    pxRect(t,5,5,6,4,'#f5d42c'); pxRect(t,6,4,4,5,'#ffe85a');
  });
  fillCross(T.CORNFLOWER, (t)=>{
    pxRect(t,7,8,2,8,'#428730');
    pxRect(t,5,4,6,4,'#3869e0'); pxRect(t,6,3,4,5,'#6492ff'); pxRect(t,7,5,2,2,'#1e3a8a');
  });
  fillCross(T.MUSH_RED, (t)=>{
    pxRect(t,7,11,2,5,'#e0d4be');
    pxRect(t,4,7,8,4,'#cf2d2d'); pxRect(t,5,6,6,1,'#cf2d2d');
    pxRect(t,5,8,1,1,'#fff'); pxRect(t,9,7,1,1,'#fff'); pxRect(t,7,9,1,1,'#fff');
  });
  fillCross(T.MUSH_BROWN, (t)=>{
    pxRect(t,7,11,2,5,'#e0d4be');
    pxRect(t,4,8,8,3,'#8f6440'); pxRect(t,5,7,6,1,'#a6774e');
  });
  fillCross(T.TORCH, (t)=>{
    pxRect(t,7,6,2,10,'#8c6239'); pxRect(t,7,8,2,2,'#6e4a28');
    pxRect(t,7,3,2,3,'#ff8c1a'); pxRect(t,7,2,2,2,'#ffea55');
    pxRect(t,6,4,1,1,'rgba(255,180,50,0.6)'); pxRect(t,9,4,1,1,'rgba(255,180,50,0.6)');
  });
  fillCross(T.LADDER, (t)=>{
    pxRect(t,2,0,2,16,'#9e733e'); pxRect(t,12,0,2,16,'#9e733e');
    for (let y=2;y<16;y+=4) pxRect(t,2,y,12,2,'#b8884c');
  });
  fillCross(T.STALACTITE, (t)=>{
    pxRect(t,5,0,6,5,'#948272'); pxRect(t,6,5,4,5,'#a69280'); pxRect(t,7,10,2,6,'#b8a492');
  });
  fillCross(T.DEAD_BUSH, (t)=>{
    pxRect(t,7,10,2,6,'#7d5a36'); pxRect(t,5,7,2,4,'#7d5a36'); pxRect(t,9,6,2,5,'#7d5a36');
    pxRect(t,4,5,1,3,'#966e44'); pxRect(t,11,4,1,3,'#966e44');
  });
  fillCross(T.CHERRY_PETAL, (t)=>{
    const pts=[[3,12],[6,13],[10,12],[12,14],[4,9],[9,10],[7,15]];
    for (const [x,y] of pts){ pxRect(t,x,y,2,1,'#f7a4c4'); pxRect(t,x+1,y+1,1,1,'#ffc6dc'); }
  });

  // Crack overlay tiles 0..9 (transparent black fracture lines!)
  for (let s=0; s<10; s++) {
    const tid = T.CRACK0 + s;
    pxClear(tid);
    const branches = 2 + s * 2;
    for (let b=0; b<branches; b++) {
      let cx = 7 + (tHash(b, s, 200)-0.5)*4;
      let cy = 7 + (tHash(b, s, 201)-0.5)*4;
      const ang = tHash(b, s, 202) * Math.PI * 2;
      const len = 2 + s * 0.9;
      for (let k=0; k<len; k++) {
        cx += Math.cos(ang + (tHash(k,b,s)-0.5)*0.6);
        cy += Math.sin(ang + (tHash(k,b,s)-0.5)*0.6);
        const ix = Math.floor(cx), iy = Math.floor(cy);
        if (ix>=0 && ix<16 && iy>=0 && iy<16) {
          pxRect(tid, ix, iy, 1, 1, `rgba(10,10,10,${0.48 + s*0.045})`);
        }
      }
    }
  }
}
buildTextureAtlas();

// Item icon cache (sharp 32x32 canvas icons for Hotbar / Inventory / Recipe Book)
const iconCache = {};
function drawIsoBlockIcon(ctx, def) {
  // Isometric 3-face cube from actual procedural atlas!
  const top = tilePos(def.top), side = tilePos(def.front !== undefined ? def.front : def.side);
  ctx.imageSmoothingEnabled = false;
  // Left face (front)
  ctx.save();
  ctx.setTransform(1, 0.5, 0, 1.0, 2, 7.5);
  ctx.drawImage(atlasCanvas, side[0], side[1], 16, 16, 0, 0, 14, 15);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(0, 0, 14, 15);
  ctx.restore();
  // Right face (side)
  const sp = tilePos(def.side);
  ctx.save();
  ctx.setTransform(1, -0.5, 0, 1.0, 16, 14.5);
  ctx.drawImage(atlasCanvas, sp[0], sp[1], 16, 16, 0, 0, 14, 15);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.fillRect(0, 0, 14, 15);
  ctx.restore();
  // Top face
  ctx.save();
  ctx.setTransform(1, 0.5, -1, 0.5, 16, 0.5);
  ctx.drawImage(atlasCanvas, top[0], top[1], 16, 16, 0, 0, 14, 14);
  ctx.restore();
}
function drawItemIcon(ctx, id) {
  ctx.clearRect(0,0,32,32);
  ctx.imageSmoothingEnabled = false;
  if (!id) return;
  if (id < 1000) {
    const def = BLOCK_DEF[id];
    if (!def) return;
    if (def.cross || def.liquid) {
      const [ox,oy] = tilePos(def.top);
      ctx.drawImage(atlasCanvas, ox, oy, 16, 16, 2, 2, 28, 28);
    } else {
      drawIsoBlockIcon(ctx, def);
    }
    return;
  }
  const it = ITEM_DEF[id];
  if (!it) return;
  const c = it.color, wood = '#8f6338';
  const r = (x,y,w,h,col)=>{ ctx.fillStyle=col; ctx.fillRect(x,y,w,h); };
  switch (it.kind) {
    case 'stick': r(14,4,4,24,c); r(12,6,2,2,'#6e4a28'); break;
    case 'pickaxe':
      for (let i=0;i<6;i++) r(6+i*3, 24-i*3, 4, 4, wood);
      r(8,4,16,4,c); r(20,8,4,10,c); r(6,6,4,4,c); r(24,14,3,4,c);
      r(10,4,10,2,'rgba(255,255,255,0.45)');
      break;
    case 'axe':
      for (let i=0;i<6;i++) r(6+i*3, 24-i*3, 4, 4, wood);
      r(12,4,12,10,c); r(10,6,6,10,c); r(16,12,6,4,c);
      break;
    case 'shovel':
      for (let i=0;i<5;i++) r(6+i*3, 24-i*3, 4, 4, wood);
      r(18,4,10,10,c); r(20,2,6,4,c);
      break;
    case 'sword':
      r(4,24,4,4,wood); r(8,20,4,4,wood);
      r(6,16,10,4,'#5c4324'); r(10,14,4,10,'#5c4324');
      for (let i=0;i<5;i++) r(12+i*3, 16-i*3, 5, 5, c);
      r(24,2,5,5,c);
      break;
    case 'helmet': r(6,8,20,16,c); r(10,16,12,8,'#111'); r(8,6,16,4,c); break;
    case 'chestplate': r(4,4,24,24,c); r(12,4,8,6,'#111'); r(4,12,4,16,'#111'); r(24,12,4,16,'#111'); break;
    case 'leggings': r(6,4,20,24,c); r(14,12,4,16,'#111'); break;
    case 'boots': r(4,12,10,16,c); r(18,12,10,16,c); break;
    case 'shield': r(6,4,20,20,c); r(6,24,16,4,c); r(6,4,20,4,'#b8bec4'); r(6,4,4,20,'#b8bec4'); r(22,4,4,20,'#b8bec4'); r(14,10,4,8,'#d0d4da'); break;
    case 'diamond': r(12,4,8,24,c); r(6,10,20,12,c); r(10,8,6,6,'#d8ffff'); break;
    case 'ingot': r(4,14,24,10,c); r(8,10,16,6,c); r(8,10,12,2,'rgba(255,255,255,0.5)'); break;
    case 'ore': r(8,8,16,16,c); r(6,14,20,8,c); r(12,10,4,4,'rgba(255,255,255,0.35)'); break;
    case 'gem': r(10,6,12,20,c); r(6,10,20,12,c); r(10,10,4,4,'rgba(255,255,255,0.35)'); break;
    case 'dust': r(10,14,12,12,c); r(6,18,20,6,c); r(14,8,4,4,c); r(20,12,3,3,c); break;
    case 'bone': r(8,14,16,4,c); r(4,12,6,8,c); r(22,12,6,8,c); break;
    case 'string': r(8,6,16,4,c); r(6,10,4,10,c); r(10,18,14,4,c); r(20,10,4,8,c); break;
    case 'leather': r(6,6,20,18,c); r(10,22,12,6,c); break;
    case 'feather': r(8,22,6,6,'#d8d8d8'); r(12,14,10,10,c); r(16,6,10,10,c); break;
    case 'seed': r(8,16,4,6,c); r(14,12,4,6,c); r(20,18,4,6,c); break;
    case 'wheat': for (let i=0;i<5;i++) r(6+i*4, 22-i*3, 4, 8, c); break;
    case 'bread': r(4,12,24,12,c); r(6,8,20,6,'#e0a452'); r(10,12,4,2,'#8f5418'); r(18,12,4,2,'#8f5418'); break;
    case 'meat': r(6,8,20,16,c); r(10,12,10,8,'#f2d6d0'); r(8,6,14,4,'#a84a42'); break;
    case 'apple': r(14,4,4,6,'#5c3e1e'); r(18,4,4,4,'#53a634'); r(6,10,20,16,c); r(8,8,16,20,c); r(10,12,4,4,'rgba(255,255,255,0.4)'); break;
    case 'potion': r(12,4,8,4,'#b08858'); r(10,8,12,6,'#d4e4f2'); r(6,14,20,14,'#d4e4f2'); r(8,16,16,10,c); break;
    case 'bucket': r(6,8,20,18,c); r(8,10,16,4,'#444'); r(8,24,16,2,'#777'); break;
    case 'bucket_water': r(6,8,20,18,'#b9bec4'); r(8,10,16,6,c); r(8,24,16,2,'#777'); break;
  }
}
function getItemIconCanvas(id) {
  if (!iconCache[id]) {
    const cv = document.createElement('canvas');
    cv.width = 32; cv.height = 32;
    drawItemIcon(cv.getContext('2d'), id);
    iconCache[id] = cv;
  }
  const clone = document.createElement('canvas');
  clone.width = 32; clone.height = 32;
  clone.getContext('2d').drawImage(iconCache[id], 0, 0);
  return clone;
}

// Render 3D-extruded Minecraft stone Logo "PHUOC LOC CRAFT" on Title Screen (Image 3)
function drawTitleLogo() {
  const cv = document.getElementById('logoCanvas');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0,0,cv.width,cv.height);
  const text = 'PHUOC LOC CRAFT';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 84px "Courier New", Impact, monospace';

  // 3D deep stone extrusion layers
  for (let d=18; d>=1; d--) {
    const sh = Math.floor(24 + (18 - d) * 3.5);
    ctx.fillStyle = `rgb(${sh},${sh},${sh+4})`;
    ctx.fillText(text, cv.width/2, cv.height/2 + d * 1.15);
  }
  // Thick black outer outline
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#141414';
  ctx.strokeText(text, cv.width/2, cv.height/2);

  // Stone-cracked texture pattern fill
  const patCv = document.createElement('canvas');
  patCv.width = 128; patCv.height = 128;
  const pctx = patCv.getContext('2d');
  const grad = pctx.createLinearGradient(0,0,0,128);
  grad.addColorStop(0,'#e8e8e8');
  grad.addColorStop(0.45,'#c2c2c2');
  grad.addColorStop(0.55,'#989898');
  grad.addColorStop(1,'#7d7d7d');
  pctx.fillStyle = grad;
  pctx.fillRect(0,0,128,128);
  for (let y=0;y<128;y+=4) for (let x=0;x<128;x+=4){
    const n = tHash(x,y,77);
    if (n > 0.72) { pctx.fillStyle='rgba(255,255,255,0.18)'; pctx.fillRect(x,y,4,4); }
    else if (n < 0.22) { pctx.fillStyle='rgba(20,20,20,0.22)'; pctx.fillRect(x,y,4,4); }
  }
  // iconic stone cracks
  pctx.fillStyle='rgba(22,22,24,0.65)';
  pctx.fillRect(16,18,4,22); pctx.fillRect(20,34,12,4); pctx.fillRect(28,38,4,14);
  pctx.fillRect(78,10,4,18); pctx.fillRect(70,28,12,4);
  pctx.fillRect(102,48,4,20); pctx.fillRect(94,64,10,4);
  const pat = ctx.createPattern(patCv, 'repeat');
  ctx.fillStyle = pat;
  ctx.fillText(text, cv.width/2, cv.height/2);

  // Subtle creeper pixel eyes carved inside the 'O' region around center-right
  ctx.fillStyle = '#181818';
  ctx.fillRect(390, 62, 10, 10);
  ctx.fillRect(408, 62, 10, 10);
  ctx.fillRect(399, 72, 10, 14);
  ctx.fillRect(394, 78, 5, 12);
  ctx.fillRect(409, 78, 5, 12);
}
