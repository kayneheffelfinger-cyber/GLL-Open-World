// ====================================================================
// js/boot.js — the entry module (Stage 8 of the ES-module refactor).
// The import list below IS the module evaluation order — it mirrors
// the original openworld.html section order exactly (only OSM before
// EARTH: both are self-contained at load). After every module has
// evaluated, the late bindings resolve the forward references the
// original single script handled through closure scope, then the
// night shift settles and the ready log fires. No game logic here.
// ====================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GAME_VERSION, SAVE_KEY, CITIES, DEG_M, DEG_M_K, OLD_LAYOUT, WORLD_CONTS, WORLD_BOUNDS, ECON, R, COL, CUISINES, NAMES, COMMODITIES, ZOOM_MAX, CAM_FAR } from './config.js';
import { _ihash, _mulberry, hashStr, gcKmLL, worldAnchorOf, fmt$, fmt$2, fmtK, latLonToVec3, vec3ToLatLon, coordStr, latLonToWorld, _polyArea, VNUM } from './util.js';
import { STATE } from './state.js';
import { loadGame, saveGame, __late as saveLate } from './save.js';
import { spend, earn, uiBalance } from './systems/economy.js';
import { toast, openModal, closeModal, showTooltip, hideTooltip, veilOn, veilOff } from './ui/dom.js';
import { MARKET } from './systems/market.js';
import { LAND, LANDGEO } from './core.js';
import { OSM } from './world/osm.js';
import { EARTH } from './world/earth.js';
import { __late as worldLate, WORLD, camCtl } from './world/world.js';
import { CITY } from './world/city.js';
import { ACTORS } from './world/actors.js';
import { __late as ecoLate, ECO } from './systems/eco.js';
import { TUT } from './systems/tutorial.js';
import { canvas, renderer, camera, enterWorld } from './render/main.js';
import { __late as nightLate, NIGHT, clickPick, patchClickPick, screenToGround, ray, groundPlane } from './render/night.js';
import { WF } from './world/worldforest.js';   // original file position: after night, before openhouse; nothing else references WF
import { __late as ohLate, OH } from './systems/openhouse.js';
import { __late as propLate, PROP } from './systems/property.js';
import { __late as farmLate, FARM } from './systems/farmland.js';
import { MACH } from './systems/machines.js';
import { LORD } from './systems/landlord.js';
import { __late as mineLate, MINE } from './systems/mining.js';
import { __late as rivLate, RIVALS } from './systems/rivals.js';
import { __late as exchLate, EXCH } from './systems/exchange.js';
import { WORKS } from './systems/works.js';
import { BLD } from './systems/builder.js';
import { FACT } from './systems/factory.js';   // v2.61 FACTORY FLOOR — after builder (rides its live shells); wraps the click/empire/update chains
import { OIL } from './systems/oilrig.js';      // v2.62 DEEP WATER — after factory (outermost in the click chain); wraps the click/hover/mine-panel/empire/update chains
import { FURN } from './systems/furniture.js';
import { PWR } from './systems/power.js';
import { GEN } from './systems/generators.js';   // v2.75 OWN POWER: generators (burners, hydro, wind, solar) + blackouts — after power.js; wraps PWR.isCut/open/bizRow/nightSettle and the click/hover/empire/update chains, so nothing earlier here needs to change
import { CO } from './systems/companies.js';   // v2.77 COMPANIES: real-player companies — inert unless the hosted /api answers api/companies/status; loads after rivals (net worth) and sync (the hosted check)
import { STK } from './systems/companystocks.js';   // v2.77 COMPANIES: company stocks — a tab in the company window + the STOCKS window, same gate
import { BANK } from './systems/banks.js';   // v2.80 BANKS: city banks, cards, ledger, statements — after companies (the company bank transfers) and rivals; wraps spend() via economy.js and the update/empire chains
import { LOAN } from './systems/loans.js';   // v2.82 LOANS: loans, credit score, escalation, dashboard tab — after banks (rides BANK's game-day beat, adds a BANK tab); never touched by the Night Shift
import { SAVEIO } from './systems/saveio.js';   // v2.100 SAVE FILE: EXPORT SAVE / IMPORT SAVE (Help window + boot screen) — validates with the game's own loadGame; hosted imports sync like any save
import { GUIDE } from './systems/guide.js';   // v2.102 BUSINESS ACADEMY: the guide engine — chapter files import it and call GUIDE.register(); needs the starter guide (tutorial) for its priority rule
import { GFX } from './systems/graphics.js';   // v2.66 PICTURE: the graphics settings behind the Help tab's GRAPHICS button
import { TRAFFIC } from './systems/traffic.js';   // v2.68 RUSH HOUR: ambient cars on the real road net — wraps ACTORS.spawnCitizens/reset/updateCitizens, so nothing earlier here needs to change
import './systems/landmarks.js';   // v2.69 REGIONAL CHARACTER: real landmarks at their true spots — wraps CITY.build (drops the plain OSM block under each, adds the landmark meshes), so nothing earlier here needs to change
import './systems/cityvisuals.js';   // v2.105 CITY RENEWAL: Capital Rift-inspired storefronts, balconies and facade detail
import './systems/sky.js';   // v2.95 SKY: drifting clouds + a sun glow on the sky dome — wraps WORLD.update, render/main.js is untouched; the horizon row stays the water blue (no fog)
import './systems/proplod.js';   // v2.97 PROP LOD: small props and trees hide from a high camera (hysteresis) — wraps WORLD.update; city.js parents them to CITY.propGroup / CITY.treeGroup
import './systems/helpbook.js';   // v2.101 HELP BOOK: the sections + search behind HELP (night.js openHelp calls window.HELP.open); reads every number live from each system's rules

// ---- late binding -------------------------------------------------------
// The original single script resolved these forward references through
// closure scope at call time. Bound here, after every module has
// evaluated in file order and before any interaction can run.
saveLate({ ACTORS });
worldLate({ CITY });
ecoLate({ PWR, LORD });
nightLate({ PWR, MINE, BLD, EXCH, RIVALS, MACH, FURN, GFX });
ohLate({ PROP });
propLate({ MACH, LORD, FURN });
farmLate({ LORD });
mineLate({ EXCH });
rivLate({ EXCH, BLD, FURN });
exchLate({ WORKS });

try { CO.init().catch(() => { }); } catch (e) { console.error('[companies]', e); }   // v2.77 COMPANIES: one status request on the hosted site, nothing anywhere else
try { GUIDE.ready(); } catch (e) { console.error('[guide]', e); }   // v2.102: every chapter file has registered by now, so saved progress can be pruned against the real chapter list
try { GFX.apply(); } catch (e) { console.error('[gfx]', e); }   // v2.66 PICTURE: the saved picture applies once the save has loaded (loadGame runs inside render/main.js's module body, before this line)
try { NIGHT.settle(); } catch (e) { console.error('[night]', e); }   // v2.55 NIGHT SHIFT: settle the offline gap — invoked here, at the END of the module, so ECO/MINE/WORKS are all up (the boot screen blocks until the ready log, so no click can beat it)
import('./systems/riftparcels.js').catch(e => console.warn('[riftparcels] not loaded', e));   // v2.103 RIFT PARCELS: gold frame + YOURS tag on owned sidewalk spots — a dynamic import, so a fault in that file can never stop the game booting
import('./systems/atmosphere.js').catch(e => console.warn('[atmosphere] not loaded', e));   // v2.104 ATMOSPHERE: warm horizon haze + warmer light; isolated so failures cannot stop booting
console.log('%cOPEN WORLD v2.107 — OUTER NEIGHBORHOODS & LAND MARKET', 'color:#38BDF8;font-weight:700', 'ready.');
