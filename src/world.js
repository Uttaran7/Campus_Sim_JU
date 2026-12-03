import * as THREE from 'three';
import { CAMPUS_ID, IS_TOUCH, unproj } from './config.js';
import { createSkyDome } from './world/sky.js';
import { loadCampusPack } from './world/loader.js';
import { buildTerrainAndCover } from './world/terrain.js';
import { buildBuildingChunks } from './world/buildings.js';
import { buildCampusBoundaryWall } from './world/boundary.js';
import { buildCampusProps } from './world/campusProps.js';
import { buildCampusTrees } from './world/trees.js';
import { buildCampusGrass } from './world/grass.js';
import { buildAurobindoBhavan } from './landmarks/aurobindoBhavan.js';
import { buildCentralLibrary } from './landmarks/centralLibrary.js';
import { buildTeqipBuilding } from './landmarks/teqip.js';
import { buildSubarnaJayanti } from './landmarks/subarnaJayanti.js';
import { buildGandhiBhavan } from './landmarks/gandhiBhavan.js';
import { buildBlueEarthWorkshop } from './landmarks/blueEarth.js';
import { buildOatAmphitheatre } from './landmarks/oat.js';
import { buildCampusZones } from './landmarks/campusZones.js';
import { buildFetsuUnionRoom } from './landmarks/fetsuUnionRoom.js';
import { createCampusSnacks } from './gameplay/snacks.js';
import { buildParkedBicycles } from './player/bicycle.js';
import { createFootballMatch } from './world/football.js';
import { buildSeatedCampusCrowd } from './world/npcs.js';
import { createCampusPedestrians } from './world/pedestrians.js';
import { createCampusPets } from './world/pets.js';
import { createSimpleToonMaterial } from './shaders/simpleToon.glsl.js';
import { createCollisionIndex } from './world/collision.js';

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}

export async function createWorld({ scene, sharedUniforms, quality, onProgress }) {
  const layers = {
    sky: new THREE.Group(),
    ground: new THREE.Group(),
    buildings: new THREE.Group(),
    landmarks: new THREE.Group(),
    trees: new THREE.Group(),
    grass: new THREE.Group(),
    npcs: new THREE.Group(),
    player: new THREE.Group(),
  };

  for (const [name, group] of Object.entries(layers)) {
    group.name = `layer_${name}`;
    scene.add(group);
  }

  layers.sky.add(createSkyDome(sharedUniforms));

  onProgress(0.05, 'Fetching campus data pack...');
  const pack = await loadCampusPack(CAMPUS_ID, (ratio, label) => {
    onProgress(0.05 + ratio * 0.55, label);
  });

  onProgress(0.64, 'Painting campus ground and paths...');
  await nextFrame();
  const terrain = buildTerrainAndCover(pack, sharedUniforms, IS_TOUCH);
  layers.ground.add(terrain.group);

  const actorToonMat = createSimpleToonMaterial(sharedUniforms, { useEmissive: true });

  onProgress(0.73, 'Building iconic Jadavpur University landmarks...');
  await nextFrame();
  const buildingsResult = await buildBuildingChunks(pack, sharedUniforms, () => {}, nextFrame);
  layers.buildings.add(buildingsResult.genericGroup);
  layers.landmarks.add(buildingsResult.landmarkGroup);

  const auro = buildAurobindoBhavan(sharedUniforms);
  layers.landmarks.add(auro.group);

  const landmarkBldgs = new Map();
  for (const b of pack.world.buildings) {
    if (b.landmarkId) landmarkBldgs.set(b.landmarkId, b);
  }
  if (landmarkBldgs.has('central_library')) {
    layers.landmarks.add(buildCentralLibrary(landmarkBldgs.get('central_library'), sharedUniforms, actorToonMat).group);
  }
  if (landmarkBldgs.has('teqip')) {
    layers.landmarks.add(buildTeqipBuilding(landmarkBldgs.get('teqip'), sharedUniforms, actorToonMat).group);
  }
  if (landmarkBldgs.has('subarna_jayanti')) {
    layers.landmarks.add(buildSubarnaJayanti(landmarkBldgs.get('subarna_jayanti'), sharedUniforms, actorToonMat).group);
  }
  if (landmarkBldgs.has('gandhi_bhavan')) {
    layers.landmarks.add(buildGandhiBhavan(landmarkBldgs.get('gandhi_bhavan'), sharedUniforms, actorToonMat).group);
  }
  if (landmarkBldgs.has('blue_earth_workshop')) {
    layers.landmarks.add(buildBlueEarthWorkshop(landmarkBldgs.get('blue_earth_workshop'), sharedUniforms, actorToonMat).group);
  }

  const oatLandmark = pack.world.landmarks.find((l) => l.id === 'oat');
  const oatCtrl = oatLandmark
    ? buildOatAmphitheatre(oatLandmark, terrain, sharedUniforms, actorToonMat)
    : null;
  if (oatCtrl) {
    layers.landmarks.add(oatCtrl.group);
  }
  layers.landmarks.add(buildCampusZones({ terrain, sharedUniforms, toonMat: actorToonMat }).group);
  const fetsu = buildFetsuUnionRoom({ terrain, sharedUniforms, toonMat: actorToonMat });
  layers.landmarks.add(fetsu.group);
  const snacks = createCampusSnacks({ terrain, sharedUniforms, toonMat: actorToonMat });
  layers.landmarks.add(snacks.group);

  const boundaryWall = buildCampusBoundaryWall(pack, sharedUniforms);
  if (boundaryWall) layers.buildings.add(boundaryWall);

  const propsMesh = buildCampusProps(pack, sharedUniforms, createSimpleToonMaterial);
  if (propsMesh) layers.buildings.add(propsMesh);

  onProgress(0.84, 'Planting tropical campus trees...');
  await nextFrame();
  const treesCtrl = buildCampusTrees(pack, terrain, sharedUniforms, quality.detail);
  layers.trees.add(treesCtrl.group);
  treesCtrl.updateLOD(pack.world.spawn.x, pack.world.spawn.z, true);

  onProgress(0.91, 'Scattering campus lawn grass...');
  await nextFrame();
  const grassMesh = buildCampusGrass(pack, terrain.groundPaint, sharedUniforms, quality.detail);
  if (grassMesh) layers.grass.add(grassMesh);

  onProgress(0.95, 'Adding campus life & football...');
  await nextFrame();
  const parkedBikes = buildParkedBicycles(sharedUniforms, terrain, actorToonMat);
  if (parkedBikes) layers.buildings.add(parkedBikes);

  const football = createFootballMatch({ sharedUniforms, terrain });
  layers.npcs.add(football.group);

  const crowd = buildSeatedCampusCrowd({ terrain, toonMat: actorToonMat });
  layers.npcs.add(crowd.group);

  onProgress(0.98, 'Indexing campus walls & road life...');
  await nextFrame();
  const collision = createCollisionIndex(pack.world.buildings, pack.world.campusBoundary, fetsu.wallPolygons);

  const pedestrians = createCampusPedestrians({ pack, terrain, toonMat: actorToonMat });
  layers.npcs.add(pedestrians.group);

  const pets = createCampusPets({ terrain, collision, toonMat: actorToonMat });
  layers.npcs.add(pets.group);

  // Override spawn to FETSU Union Room entrance facing doorway & adjacent Aurobindo Bhavan
  const fetsuSpawn = { x: -28.5, z: 79.5, yaw: -3.09 };

  const worldMeta = {
    campusId: pack.world.campusId || CAMPUS_ID,
    buildings: pack.world.buildings.length,
    roads: pack.world.roads.length,
    areas: pack.world.areas.length,
    trees: pack.world.trees?.length || 0,
    landmarks: pack.world.landmarks.length,
    seatedCrowd: crowd.count,
    pedestrians: pedestrians.count,
    pets: pets.count,
    vendors: snacks.vendorCount,
    fetsuNpcs: fetsu.npcCount,
    oatAudience: oatCtrl ? oatCtrl.audienceCount + oatCtrl.bandCount : 0,
    aurobindoStats: auro.stats,
    chunks: buildingsResult.chunkCount,
    packBytes: pack.manifest?.totalCompressedBytes || 0,
  };

  function resolvePlaceName(x, z) {
    if (Math.hypot(x + 29.2, z - 92.2) < 12.5) return 'FETSU Union Room';
    if (Math.hypot(x + 113.8, z + 258.5) < 11.5) return 'Milan Da Canteen';
    let best = null;
    let bestScore = Infinity;
    for (const lm of pack.world.landmarks) {
      const dx = x - lm.x;
      const dz = z - lm.z;
      const d = Math.hypot(dx, dz);
      const thresh = Math.max(58, (lm.radius || 30) * 1.15);
      if (d <= thresh && d < bestScore) {
        bestScore = d;
        best = lm.name;
      }
    }
    if (best) return best;

    for (const b of pack.world.buildings) {
      if (!b.name) continue;
      const dx = x - b.cx;
      const dz = z - b.cz;
      if (dx * dx + dz * dz < 35 * 35) return b.name;
    }

    const [lat, lon] = unproj(x, z);
    if (lat >= 22.4955 && lat <= 22.5038 && lon >= 88.3689 && lon <= 88.3737) {
      return 'Jadavpur University Main Campus';
    }
    return 'Jadavpur University · Gate Frontage';
  }

  return {
    layers,
    pack,
    terrain,
    treesCtrl,
    collision,
    football,
    crowd,
    pedestrians,
    pets,
    oatCtrl,
    fetsu,
    snacks,
    actorToonMat,
    worldMeta,
    spawn: fetsuSpawn,
    resolvePlaceName,
  };
}
