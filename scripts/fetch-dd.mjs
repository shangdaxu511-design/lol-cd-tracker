#!/usr/bin/env node
/* =========================================================
   fetch-dd.mjs — 构建期预置 Data Dragon 全量中文数据（阶段 8 / M2）
   挂在 tauri.conf.json 的 beforeBuildCommand 上，也可单独 `pnpm fetch-dd`。

   产物：
     dist/dd-data.json   可读的数据快照（供检查 / 导入）
     dist/dd-data.js     window.DD_PRESET = {...}，用 <script> 载入，
                         因此 file:// 直接打开也能用，运行期零联网。

   策略：仅手动检查更新（用户点按钮才比对 versions.json）；
        本脚本不参与对局，只在构建时联网。
   失败时不阻断构建：优先保留已有快照，否则写空占位让前端回退内置表。
   ========================================================= */
import { writeFile, mkdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const BASE = 'https://ddragon.leagueoflegends.com';
const LOCALE = 'zh_CN';
const CONC = 8;
const TIMEOUT = 20000;

/* 阶段 9：HUD 名字列只有 96px，官方全称（九尾妖狐 / 魂锁典狱长）会挤占技能格。
   常用英雄改用社区通行的简称；未收录的保留官方全称并交由 CSS 截断。 */
const SHORT_NAMES = {
  Aatrox:'剑魔', Ahri:'阿狸', Akali:'阿卡丽', Alistar:'牛头', Amumu:'阿木木',
  Anivia:'冰鸟', Annie:'安妮', Ashe:'艾希', AurelionSol:'龙王', Azir:'阿兹尔',
  Bard:'巴德', Blitzcrank:'机器人', Brand:'火男', Braum:'布隆', Caitlyn:'女警',
  Camille:'卡蜜尔', Cassiopeia:'蛇女', Chogath:'大虫子', Corki:'飞机',
  Darius:'诺手', Diana:'皎月', DrMundo:'蒙多', Draven:'德莱文', Ekko:'艾克',
  Elise:'蜘蛛', Evelynn:'寡妇', Ezreal:'EZ', Fiddlesticks:'稻草人',
  Fiora:'剑姬', Fizz:'小鱼人', Galio:'加里奥', Gangplank:'船长', Garen:'盖伦',
  Gnar:'纳尔', Gragas:'酒桶', Graves:'男枪', Gwen:'格温', Hecarim:'人马',
  Heimerdinger:'大头', Irelia:'刀妹', Janna:'风女', JarvanIV:'皇子', Jax:'武器',
  Jayce:'杰斯', Jhin:'烬', Jinx:'金克丝', Kaisa:'卡莎', Kalista:'滑板鞋',
  Karma:'卡尔玛', Karthus:'死歌', Kassadin:'卡萨丁', Katarina:'卡特',
  Kayle:'天使', Kayn:'凯隐', Kennen:'凯南', Khazix:'螳螂', Kindred:'千珏',
  Kled:'克烈', KogMaw:'大嘴', Leblanc:'妖姬', LeeSin:'盲僧', Leona:'日女',
  Lissandra:'冰女', Lucian:'卢锡安', Lulu:'璐璐', Lux:'拉克丝',
  Malphite:'石头人', Malzahar:'蚂蚱', Maokai:'大树', MasterYi:'剑圣',
  MissFortune:'女枪', Mordekaiser:'铁男', Morgana:'莫甘娜', Nami:'娜美',
  Nasus:'狗头', Nautilus:'泰坦', Neeko:'妮蔻', Nidalee:'豹女',
  Nocturne:'梦魇', Nunu:'努努', Olaf:'奥拉夫', Orianna:'发条', Ornn:'奥恩',
  Pantheon:'潘森', Poppy:'波比', Pyke:'派克', Qiyana:'奇亚娜', Quinn:'奎因',
  Rakan:'洛', Rammus:'龙龟', RekSai:'挖掘机', Renekton:'鳄鱼',
  Rengar:'狮子狗', Riven:'锐雯', Rumble:'兰博', Ryze:'瑞兹', Samira:'莎弥拉',
  Sejuani:'猪妹', Senna:'赛娜', Sett:'瑟提', Shaco:'小丑', Shen:'慎',
  Shyvana:'龙女', Singed:'炼金', Sion:'赛恩', Sivir:'轮子妈', Skarner:'蝎子',
  Sona:'琴女', Soraka:'奶妈', Swain:'乌鸦', Sylas:'塞拉斯', Syndra:'辛德拉',
  TahmKench:'塔姆', Taliyah:'岩雀', Talon:'男刀', Taric:'宝石', Teemo:'提莫',
  Thresh:'锤石', Tristana:'小炮', Trundle:'巨魔', Tryndamere:'蛮王',
  TwistedFate:'卡牌', Twitch:'老鼠', Udyr:'乌迪尔', Urgot:'厄加特',
  Varus:'韦鲁斯', Vayne:'薇恩', Veigar:'小法', Velkoz:'大眼', Vex:'薇古丝',
  Vi:'蔚', Viego:'佛耶戈', Viktor:'维克托', Vladimir:'吸血鬼',
  Volibear:'狗熊', Warwick:'狼人', Wukong:'猴子', Xayah:'霞', Xerath:'泽拉斯',
  XinZhao:'赵信', Yasuo:'亚索', Yone:'永恩', Yorick:'约里克', Yuumi:'猫咪',
  Zac:'扎克', Zed:'劫', Zeri:'泽丽', Ziggs:'炸弹人', Zilean:'时光',
  Zoe:'佐伊', Zyra:'婕拉'
};

/* 阶段 10：常用充能预设。Data Dragon 的技能 JSON 没有可靠的充能层数信息，
   这份清单人工维护；未收录的技能默认 1 层，版本变动可由自定义 JSON 覆盖。 */
const CHARGE_PRESETS = {
  'Smite': 2,            // 惩戒：2 层充能
  'Teemo:R': 3,          // 提莫 R：种蘑菇，3 层
  'Heimerdinger:Q': 3,   // 黑默丁格 Q：炮台，3 层
  'Ahri:R': 2            // 阿狸 R：2 层（按版本可校正）
};

async function getJSON(url) {
  const r = await fetch(url, {signal: AbortSignal.timeout(TIMEOUT)});
  if (!r.ok) throw new Error('HTTP ' + r.status + ' → ' + url);
  return r.json();
}
async function exists(p) { try { await stat(p); return true; } catch { return false; } }

async function fallback(reason) {
  console.error('[fetch-dd] 拉取失败：' + reason);
  const js = path.join(DIST, 'dd-data.js');
  if (await exists(js)) {
    console.warn('[fetch-dd] 保留已有 dist/dd-data.js，构建继续（数据可能不是最新版本）。');
    return;
  }
  await mkdir(DIST, {recursive: true});
  await writeFile(js, 'window.DD_PRESET = null;\n');
  console.warn('[fetch-dd] 已写入空占位；前端回退内置精简表。联网后重跑 pnpm fetch-dd 即可。');
}

let data;
try {
  const versions = await getJSON(BASE + '/api/versions.json');
  const ver = versions[0];
  console.log('[fetch-dd] Data Dragon 版本 ' + ver);

  const list = await getJSON(`${BASE}/cdn/${ver}/data/${LOCALE}/champion.json`);
  const ids = Object.keys(list.data);
  console.log(`[fetch-dd] 英雄 ${ids.length} 个，并发 ${CONC} 拉取详情…`);

  const champions = {};
  const keys = ['Q', 'W', 'E', 'R'];
  for (let i = 0; i < ids.length; i += CONC) {
    const batch = ids.slice(i, i + CONC);
    const res = await Promise.allSettled(batch.map(async id => {
      const j = await getJSON(`${BASE}/cdn/${ver}/data/${LOCALE}/champion/${id}.json`);
      const d = j.data[id];
      // short：阶段 9 显示名；charges：阶段 10 预留
      const out = {name: d.name, short: SHORT_NAMES[id] || null, charges: {}};
      d.spells.forEach((sp, n) => {
        out[keys[n]] = (sp.cooldown || []).map(x => Number(x) || 0);
      });
      return [id, out];
    }));
    res.forEach(r => { if (r.status === 'fulfilled') champions[r.value[0]] = r.value[1]; });
    console.log(`  ${Object.keys(champions).length}/${ids.length}`);
  }

  const rawSum = await getJSON(`${BASE}/cdn/${ver}/data/${LOCALE}/summoner.json`);
  const summoners = {};
  for (const id in rawSum.data) {
    const d = rawSum.data[id];
    // Data Dragon 的 key 形如 SummonerFlash，归一化为 Flash，
    // 以对齐内置表与阵容配置里 D/F 槽保存的值，避免下拉框出现重复项
    const key = id.replace(/^Summoner/, '');
    const cd = (d.cooldown && d.cooldown.length) ? Number(d.cooldown[0]) : (parseFloat(d.cooldownBurn) || 0);
    if (cd > 0) summoners[key] = {name: d.name, cd: cd, charges: 1, haste: 0};
  }

  data = {
    ver: ver,
    generatedAt: new Date().toISOString(),
    locale: LOCALE,
    source: 'Riot Data Dragon (public static CDN)',
    champions: champions,
    summoners: summoners,
    charges: CHARGE_PRESETS,   // 阶段 10：内置常用充能表，可由自定义 JSON 覆盖
    meta: {
      championCount: Object.keys(champions).length,
      summonerCount: Object.keys(summoners).length,
      chargeCount: Object.keys(CHARGE_PRESETS).length,
      note: '构建期预置，运行期不联网；charges 为内置常用充能表，haste 仅作默认值（实际以控件为准）。'
    }
  };
} catch (e) {
  await fallback(e.message);
  process.exit(0);          // 不阻断构建
}

await mkdir(DIST, {recursive: true});
const json = JSON.stringify(data);
await writeFile(path.join(DIST, 'dd-data.json'), JSON.stringify(data, null, 2));
await writeFile(path.join(DIST, 'dd-data.js'), 'window.DD_PRESET = ' + json + ';\n');
console.log(`[fetch-dd] 完成：${data.meta.championCount} 英雄 / ${data.meta.summonerCount} 召唤师技能`);
console.log(`[fetch-dd] 已生成 dd-data.json 与 dd-data.js（${(json.length / 1024 / 1024).toFixed(2)} MB）`);
