import * as THREE from 'three';
import { QUALITY_PRESETS, getInitialQualityKey, unproj } from './config.js';
import { createValueNoiseTexture } from './shaders/noise.js';
import { createSharedUniforms } from './shaders/lighting.glsl.js';
import { applyTimeOfDay, formatHour } from './world/timeOfDay.js';
import { createMonsoonWeather } from './world/weather.js';
import { createPostProcessor } from './post/postprocess.js';
import { createWorld } from './world.js';
import { createPlayerCharacter } from './player/character.js';
import { createPlayerBicycle } from './player/bicycle.js';
import { createPlayerController } from './player/controller.js';
import { createAddaManager } from './gameplay/adda.js';
import { createCampusMinimap } from './ui/minimap.js';
import { createPlaceBanner } from './ui/placeBanner.js';
import { createTitleScreen } from './ui/titleScreen.js';
import { createCharacterCustomizer } from './ui/customizer.js';
import { createSoundscape } from './audio/soundscape.js';
import { installDebugHandle } from './debug.js';

const canvas = document.getElementById('app-canvas');
const curtain = document.getElementById('loading-curtain');
const barFill = document.getElementById('load-bar-fill');
const statusEl = document.getElementById('load-status');
const slowEl = document.getElementById('load-slow');
const errEl = document.getElementById('load-error');
const ctxLostEl = document.getElementById('context-lost');
const reloadLowBtn = document.getElementById('reload-low-btn');
const hudPlaceEl = document.getElementById('hud-place');
const hudCoordsEl = document.getElementById('hud-coords');
const actionPillEl = document.getElementById('action-pill');
const petToastEl = document.getElementById('pet-toast');
const touchInteractBtn = document.getElementById('touch-interact-btn');
const touchTreatBtn = document.getElementById('touch-treat-btn');
const touchDropBtn = document.getElementById('touch-drop-btn');
const todSlider = document.getElementById('tod-slider');
const todLabel = document.getElementById('tod-label');
const weatherBtn = document.getElementById('weather-btn');

function setProgress(ratio, text) {
  const pct = Math.max(2, Math.min(100, Math.round(ratio * 100)));
  if (barFill) barFill.style.width = `${pct}%`;
  if (text && statusEl) statusEl.textContent = text;
}

function showLoadError(msg) {
  if (errEl) {
    errEl.style.display = 'block';
    errEl.textContent = msg;
  }
  if (statusEl) statusEl.textContent = 'Unable to load campus';
}

reloadLowBtn?.addEventListener('click', () => {
  try {
    localStorage.setItem('ju_quality_preset', 'low');
  } catch {
    // ignore
  }
  location.reload();
});

async function boot() {
  const glCheck = canvas.getContext('webgl2', {
    antialias: true,
    powerPreference: 'high-performance',
  });
  if (!glCheck) {
    showLoadError('WebGL 2 is required to explore Jadavpur University in 3D, but this browser or GPU does not support it.');
    return;
  }

  const qualityKey = getInitialQualityKey();
  const quality = QUALITY_PRESETS[qualityKey];
  const usePost = qualityKey !== 'low';

  const renderer = new THREE.WebGLRenderer({
    canvas,
    context: glCheck,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = usePost ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const post = createPostProcessor(renderer);
  post.setEnabled(usePost);

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    ctxLostEl?.classList.add('visible');
  });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 4800);

  function applyViewportSize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, quality.dpr);
    const rawPixels = w * h * dpr * dpr;
    if (rawPixels > quality.maxPixels) {
      dpr *= Math.sqrt(quality.maxPixels / rawPixels);
    }
    const finalDpr = Math.max(0.75, dpr);
    renderer.setPixelRatio(finalDpr);
    renderer.setSize(w, h, false);
    post.setSize(w * finalDpr, h * finalDpr);

    const aspect = w / h;
    camera.fov = aspect < 0.85 ? 72 : 55;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }

  applyViewportSize();
  window.addEventListener('resize', applyViewportSize);

  const noiseTex = createValueNoiseTexture(512);
  const sharedUniforms = createSharedUniforms(noiseTex);
  let currentHour = 16.0;
  applyTimeOfDay(currentHour, sharedUniforms);

  const sunLight = new THREE.DirectionalLight(0xffffff, 1.0);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
  const SHADOW_SPAN = 125;
  sunLight.shadow.camera.left = -SHADOW_SPAN;
  sunLight.shadow.camera.right = SHADOW_SPAN;
  sunLight.shadow.camera.top = SHADOW_SPAN;
  sunLight.shadow.camera.bottom = -SHADOW_SPAN;
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 620;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.08;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const slowTimer = setTimeout(() => {
    if (slowEl) slowEl.style.display = 'block';
  }, 12000);

  let world;
  try {
    world = await createWorld({
      scene,
      sharedUniforms,
      quality,
      onProgress: setProgress,
    });
  } catch (err) {
    clearTimeout(slowTimer);
    console.error(err);
    showLoadError(`Failed to build campus: ${err?.message || err}`);
    return;
  }

  clearTimeout(slowTimer);

  const playerState = {
    x: world.spawn.x,
    z: world.spawn.z,
    y: world.terrain.sampleHeight(world.spawn.x, world.spawn.z),
    flyY: null,
    yaw: world.spawn.yaw,
    pitch: 0.24,
  };

  // Player character, bicycle, audio, adda circles & UI
  const character = createPlayerCharacter(sharedUniforms);
  world.layers.player.add(character.root);

  const bicycle = createPlayerBicycle(sharedUniforms, world.actorToonMat);
  bicycle.root.visible = false;
  world.layers.player.add(bicycle.root);

  const soundscape = createSoundscape();
  const placeBanner = createPlaceBanner();
  const weather = createMonsoonWeather({
    sharedUniforms,
    onThunder: () => soundscape.playThunder(),
  });
  scene.add(weather.group);

  let lastRainApplied = 0;
  function syncWeatherUI() {
    if (!weatherBtn) return;
    const on = weather.isMonsoon();
    weatherBtn.textContent = on ? 'Monsoon' : 'Sunny';
    weatherBtn.classList.toggle('monsoon', on);
  }
  function toggleWeather(instant = false) {
    const on = weather.setMonsoon(!weather.isMonsoon(), instant);
    syncWeatherUI();
    lastRainApplied = weather.getRainLevel();
    applyTimeOfDay(currentHour, sharedUniforms, lastRainApplied);
    soundscape.setRainLevel(lastRainApplied);
    showPetToast(on ? 'Kalbaishakhi storm rolling across JU!' : 'Storm clearing back to warm Kolkata sun');
    return on;
  }
  weatherBtn?.addEventListener('click', () => toggleWeather(false));

  let controller = null;
  let minimap = null;

  const customizer = createCharacterCustomizer({
    character,
    onOpen: () => {
      controller?.setPreviewMode(true);
    },
    onClose: () => {
      controller?.setPreviewMode(false);
      updateHudAndPrompt(true);
    },
  });

  const titleScreen = createTitleScreen({
    onStart: () => {
      controller?.setTitleOrbitMode(false);
      updateHudAndPrompt(true);
      placeBanner.show('Aurobindo Bhavan');
    },
    onOpenCustomizer: (restoreCb) => {
      customizer.open(() => {
        if (titleScreen.isActive()) {
          restoreCb?.();
        }
      });
    },
  });

  const adda = createAddaManager({
    terrain: world.terrain,
    sharedUniforms,
    toonMat: world.actorToonMat,
    onLighter: () => soundscape.playLighter(),
    onOpen: (spot) => {
      controller?.enterAdda(spot);
      updateHudAndPrompt(true);
    },
    onClose: () => {
      controller?.exitAdda();
      updateHudAndPrompt(true);
    },
  });
  world.layers.npcs.add(adda.mesh);

  minimap = createCampusMinimap(world.pack.world, {
    onOpenChange: (open) => {
      if (open && document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      }
      controller?.releaseAllKeys();
    },
  });

  let petToastTimer = null;
  function showPetToast(msg) {
    if (!petToastEl || !msg) return;
    petToastEl.textContent = msg;
    petToastEl.classList.add('visible');
    if (petToastTimer) clearTimeout(petToastTimer);
    petToastTimer = setTimeout(() => {
      petToastEl.classList.remove('visible');
    }, 3000);
  }

  function handlePetInteract() {
    const pet = world.pets.findNearestPet(playerState.x, playerState.z, 3.8);
    if (!pet) return false;
    const msg = world.pets.petAnimal(pet);
    if (pet.kind === 'dog') soundscape.playDogBark(false);
    else soundscape.playCatMeow(false);
    showPetToast(msg);
    updateHudAndPrompt(true);
    return { pet: pet.name, msg };
  }

  function handlePetTreat() {
    if (controller.isRiding() || adda.isOpen()) return false;
    const pet = world.pets.findNearestPet(playerState.x, playerState.z, 3.8);
    if (!pet) return false;
    const msg = world.pets.giveTreat(pet);
    if (pet.kind === 'dog') soundscape.playDogBark(true);
    else soundscape.playCatMeow(true);
    showPetToast(msg);
    updateHudAndPrompt(true);
    return { pet: pet.name, msg };
  }

  function handleOatStageInteract() {
    if (!world.oatCtrl) return null;
    const dist = Math.hypot(playerState.x - world.oatCtrl.stagePos.x, playerState.z - world.oatCtrl.stagePos.z);
    if (dist >= 9.5) return null;
    const active = world.oatCtrl.setConcertActive(!world.oatCtrl.isConcertActive());
    showPetToast(active ? 'OAT Acoustic Jam is live on stage!' : 'OAT stage spotlights dimmed');
    updateHudAndPrompt(true);
    return { active };
  }

  let heldCharges = 0;

  function handleSnackOrder(kind = 'cha') {
    const spot = world.snacks.findNearestCounter(playerState.x, playerState.z, 4.2);
    if (!spot) return false;
    const res = kind === 'cha' ? world.snacks.serveCha(spot) : world.snacks.serveSnack(spot);
    character.setHeldItem(res.item);
    heldCharges = 3;
    if (res.item === 'cha') soundscape.playTeaPour();
    else soundscape.playSnackCrunch();
    showPetToast(res.msg);
    updateHudAndPrompt(true);
    return res;
  }

  function handleDropHeld() {
    if (controller.isRiding() || adda.isOpen()) return false;
    const prev = character.getHeldItem();
    if (!prev) return false;
    character.setHeldItem(null);
    heldCharges = 0;
    const msg = prev === 'cha'
      ? 'Tossed the empty Matir Bhar into the dustbin.'
      : prev === 'roll'
        ? 'Tossed the Egg Roll paper wrap into the dustbin.'
        : 'Tossed the Singara newspaper wrap into the dustbin.';
    showPetToast(msg);
    updateHudAndPrompt(true);
    return { dropped: prev, msg };
  }

  function handleSipHeld() {
    if (controller.isRiding() || adda.isOpen()) return false;
    const held = character.getHeldItem();
    if (!held) return false;
    character.triggerSip();
    heldCharges = Math.max(0, heldCharges - 1);
    if (held === 'cha') soundscape.playTeaPour();
    else soundscape.playSnackCrunch();
    if (heldCharges <= 0) {
      character.setHeldItem(null);
      const doneMsg = held === 'cha'
        ? 'Finished your hot Matir Bhar Lebu Cha! Tossed the bhar.'
        : held === 'roll'
          ? 'Finished the crispy Kolkata Egg Roll!'
          : 'Finished the warm Singaras!';
      showPetToast(doneMsg);
    } else {
      const sipMsg = held === 'cha'
        ? `Sipping hot Lebu Cha... (${heldCharges} left · Q to toss)`
        : held === 'roll'
          ? `Taking a bite of Kolkata Egg Roll... (${heldCharges} left · Q to toss)`
          : `Munching warm crisp Singara... (${heldCharges} left · Q to toss)`;
      showPetToast(sipMsg);
    }
    updateHudAndPrompt(true);
    return { item: held, remaining: heldCharges };
  }

  controller = createPlayerController({
    canvas,
    camera,
    world,
    character,
    bicycle,
    playerState,
    isUiBlocking: () => titleScreen.isActive() || customizer.isOpen() || adda.isOpen() || minimap.isFullMapOpen(),
    onInteract: () => {
      if (adda.isOpen()) {
        adda.close();
        return;
      }
      if (!controller.isRiding()) {
        const spot = adda.findNearestSpot(playerState.x, playerState.z, 4.9);
        if (spot) {
          adda.open(spot);
          return;
        }
        if (handleOatStageInteract()) {
          return;
        }
        if (handleSnackOrder('cha')) {
          return;
        }
        if (handlePetInteract()) {
          return;
        }
      }
      controller.toggleBike();
      updateHudAndPrompt(true);
    },
    onTreat: () => {
      if (controller.isRiding() || adda.isOpen()) return;
      if (handleSnackOrder('snack')) return;
      if (handlePetTreat()) return;
      handleSipHeld();
    },
    onDropHeld: () => handleDropHeld(),
    onBell: () => soundscape.ringBell(),
    onToggleMap: () => minimap.toggleFullMap(),
    onToggleCustomizer: () => {
      if (customizer.isOpen()) customizer.close();
      else customizer.open();
    },
    onToggleWeather: () => toggleWeather(false),
    onStepSound: (sprint) => soundscape.playStep(sprint),
  });

  if (titleScreen.isActive()) {
    controller.setTitleOrbitMode(true);
  }

  const UP = new THREE.Vector3(0, 1, 0);
  const lightMatrix = new THREE.Matrix4();
  const invLightMatrix = new THREE.Matrix4();
  const lightPos = new THREE.Vector3();
  const focusPos = new THREE.Vector3();
  let lastSnapX = Infinity;
  let lastSnapZ = Infinity;
  let frameCounter = 0;

  function updateSunShadow(force = false) {
    const dir = sharedUniforms.uSunDir.value;
    const forwardX = -Math.sin(playerState.yaw);
    const forwardZ = -Math.cos(playerState.yaw);
    focusPos.set(
      playerState.x + forwardX * 42,
      0,
      playerState.z + forwardZ * 42
    );

    const texelSize = (SHADOW_SPAN * 2) / quality.shadowSize;
    lightPos.copy(focusPos).addScaledVector(dir, 260);
    sunLight.position.copy(lightPos);
    sunLight.target.position.copy(focusPos);
    sunLight.updateMatrixWorld();
    sunLight.target.updateMatrixWorld();

    lightMatrix.lookAt(lightPos, focusPos, UP);
    invLightMatrix.copy(lightMatrix).invert();
    focusPos.applyMatrix4(invLightMatrix);
    focusPos.x = Math.round(focusPos.x / texelSize) * texelSize;
    focusPos.y = Math.round(focusPos.y / texelSize) * texelSize;
    focusPos.applyMatrix4(lightMatrix);

    sunLight.target.position.copy(focusPos);
    sunLight.position.copy(focusPos).addScaledVector(dir, 260);
    sunLight.target.updateMatrixWorld();
    sunLight.updateMatrixWorld();

    const moved = Math.hypot(focusPos.x - lastSnapX, focusPos.z - lastSnapZ);
    if (force || moved >= texelSize * 0.9 || frameCounter < 2) {
      lastSnapX = focusPos.x;
      lastSnapZ = focusPos.z;
      renderer.shadowMap.needsUpdate = true;
    }
  }

  function setHour(h) {
    currentHour = Number(h);
    lastRainApplied = weather.getRainLevel();
    applyTimeOfDay(currentHour, sharedUniforms, lastRainApplied);
    if (todSlider) todSlider.value = String(currentHour);
    if (todLabel) todLabel.textContent = formatHour(currentHour);
    updateSunShadow(true);
  }

  todSlider?.addEventListener('input', () => {
    setHour(todSlider.value);
  });
  setHour(currentHour);

  let hudTimer = 0;

  function updateHudAndPrompt(forcePlace = false) {
    const place = world.resolvePlaceName(playerState.x, playerState.z);
    if (hudPlaceEl) hudPlaceEl.textContent = place;
    if (!forcePlace) placeBanner.check(place);
    if (hudCoordsEl) {
      const [lat, lon] = unproj(playerState.x, playerState.z);
      hudCoordsEl.textContent = `x: ${playerState.x.toFixed(1)}m · z: ${playerState.z.toFixed(1)}m · ${lat.toFixed(5)}°N, ${lon.toFixed(5)}°E`;
    }
    if (actionPillEl) {
      const onFoot = !controller.isRiding() && !adda.isOpen();
      const nearAdda = onFoot ? adda.findNearestSpot(playerState.x, playerState.z, 4.9) : null;
      const nearOatStage = onFoot && !nearAdda && world.oatCtrl
        && Math.hypot(playerState.x - world.oatCtrl.stagePos.x, playerState.z - world.oatCtrl.stagePos.z) < 9.5;
      const nearSnack = onFoot && !nearAdda && !nearOatStage
        ? world.snacks.findNearestCounter(playerState.x, playerState.z, 4.2)
        : null;
      const nearPet = onFoot && !nearAdda && !nearOatStage && !nearSnack
        ? world.pets.findNearestPet(playerState.x, playerState.z, 3.8)
        : null;
      const held = character.getHeldItem();

      if (adda.isOpen()) {
        actionPillEl.textContent = '1 / 2 / 3 · Reply · Esc / E · Leave Adda';
        actionPillEl.classList.add('adda-ready');
        actionPillEl.classList.remove('pet-ready');
        if (touchInteractBtn) touchInteractBtn.textContent = 'Leave';
        if (touchTreatBtn) touchTreatBtn.style.display = 'none';
      } else if (nearAdda) {
        actionPillEl.textContent = `E · Join Adda & Smoke (${nearAdda.name})`;
        actionPillEl.classList.add('adda-ready');
        actionPillEl.classList.remove('pet-ready');
        if (touchInteractBtn) touchInteractBtn.textContent = 'Join Adda';
        if (touchTreatBtn) touchTreatBtn.style.display = 'none';
      } else if (nearOatStage) {
        const active = world.oatCtrl.isConcertActive();
        actionPillEl.textContent = active
          ? 'E · Stop OAT Stage Jam · V Monsoon · M Map'
          : 'E · Start Acoustic Stage Jam · V Monsoon · M Map';
        actionPillEl.classList.add('adda-ready');
        actionPillEl.classList.remove('pet-ready');
        if (touchInteractBtn) touchInteractBtn.textContent = active ? 'Stop Jam' : 'OAT Jam';
        if (touchTreatBtn) touchTreatBtn.style.display = 'none';
      } else if (nearSnack) {
        actionPillEl.textContent = `E · Matir Bhar Cha  ·  F · ${nearSnack.snackLabel} (${nearSnack.name})`;
        actionPillEl.classList.remove('adda-ready');
        actionPillEl.classList.add('pet-ready');
        if (touchInteractBtn) touchInteractBtn.textContent = 'Cha';
        if (touchTreatBtn) {
          touchTreatBtn.textContent = nearSnack.snackKind === 'roll' ? 'Egg Roll' : 'Singara';
          touchTreatBtn.style.display = 'inline-block';
        }
      } else if (nearPet) {
        const treatName = nearPet.kind === 'dog' ? 'Parle-G Biscuit' : 'Fish Treat';
        actionPillEl.textContent = `E · Pet ${nearPet.name}  ·  F · Give ${treatName}`;
        actionPillEl.classList.remove('adda-ready');
        actionPillEl.classList.add('pet-ready');
        if (touchInteractBtn) touchInteractBtn.textContent = `Pet ${nearPet.name}`;
        if (touchTreatBtn) {
          touchTreatBtn.textContent = nearPet.kind === 'dog' ? 'Biscuit' : 'Treat';
          touchTreatBtn.style.display = 'inline-block';
        }
      } else if (controller.isRiding()) {
        actionPillEl.textContent = 'Space / B · Ring Bell · E · Park Bicycle · M Map';
        actionPillEl.classList.remove('adda-ready', 'pet-ready');
        if (touchInteractBtn) touchInteractBtn.textContent = 'Park Bike';
        if (touchTreatBtn) touchTreatBtn.style.display = 'none';
      } else if (held) {
        const sipLabel = held === 'cha' ? 'Sip Cha' : held === 'roll' ? 'Eat Roll' : 'Eat Singara';
        actionPillEl.textContent = `F · ${sipLabel} (${heldCharges} left) · Q · Toss · E · Ride Bike`;
        actionPillEl.classList.remove('adda-ready', 'pet-ready');
        if (touchInteractBtn) touchInteractBtn.textContent = 'Ride Bike';
        if (touchTreatBtn) {
          touchTreatBtn.textContent = sipLabel;
          touchTreatBtn.style.display = 'inline-block';
        }
      } else {
        actionPillEl.textContent = 'E · Ride Bicycle · V Monsoon · C Avatar · M Map';
        actionPillEl.classList.remove('adda-ready', 'pet-ready');
        if (touchInteractBtn) touchInteractBtn.textContent = 'Ride Bike';
        if (touchTreatBtn) touchTreatBtn.style.display = 'none';
      }
      if (touchDropBtn) {
        touchDropBtn.style.display = onFoot && !!held ? 'inline-block' : 'none';
      }
    }
  }

  function renderFrame(dt = 0) {
    frameCounter++;
    sharedUniforms.uTime.value += dt;
    controller.update(dt);
    weather.update(dt, camera.position);
    const rainLvl = weather.getRainLevel();
    if (Math.abs(rainLvl - lastRainApplied) > 0.004) {
      lastRainApplied = rainLvl;
      applyTimeOfDay(currentHour, sharedUniforms, rainLvl);
    }
    world.oatCtrl?.update(dt);
    world.snacks.update(dt, playerState.x, playerState.z);
    world.football.update(dt);
    world.crowd.update(dt);
    world.pedestrians.update(dt, playerState.x, playerState.z);
    soundscape.setCrowdLevel(world.pedestrians.getCrowdLevel());
    world.pets.update(dt, playerState.x, playerState.z);
    soundscape.setRainLevel(rainLvl);
    const distToOat = world.oatCtrl
      ? Math.hypot(playerState.x - world.oatCtrl.stagePos.x, playerState.z - world.oatCtrl.stagePos.z)
      : 999;
    soundscape.setOatJam(world.oatCtrl?.isConcertActive(), distToOat);
    soundscape.update(dt, playerState.x, playerState.z, sharedUniforms.uNight.value > 0.45);

    sharedUniforms.uCamPos.value.copy(camera.position);
    world.layers.sky.position.copy(camera.position);
    world.treesCtrl.updateLOD(playerState.x, playerState.z);

    if (frameCounter % quality.shadowRefresh === 0 || frameCounter <= 2) {
      updateSunShadow(frameCounter <= 2);
    }

    post.render(scene, camera);

    const camHeadingYaw = Math.atan2(
      -(playerState.x - camera.position.x),
      -(playerState.z - camera.position.z)
    );
    minimap.update(playerState.x, playerState.z, camHeadingYaw);

    hudTimer += dt;
    if (hudTimer >= 0.25 || dt === 0) {
      hudTimer = 0;
      updateHudAndPrompt(dt === 0);
    }
  }

  installDebugHandle({
    renderer,
    scene,
    camera,
    layers: world.layers,
    playerState,
    renderFrame,
    updateSunShadow: () => updateSunShadow(true),
    getWorldMeta: () => world.worldMeta,
    getSceneStats: () => post.getSceneStats(),
    setHour: (h) => {
      setHour(h);
      renderFrame(0);
      return currentHour;
    },
    onResize: (w, h) => post.setSize(w, h),
    onTeleport: () => {
      if (titleScreen.isActive()) titleScreen.startGame();
      if (customizer.isOpen()) customizer.close();
      controller.syncAfterTeleport();
      updateHudAndPrompt(true);
    },
    extraApi: {
      startGame: () => {
        const started = titleScreen.startGame();
        renderFrame(0);
        return started;
      },
      openCustomizer: () => {
        if (titleScreen.isActive()) titleScreen.setTemporarilyHidden(true);
        customizer.open(() => {
          if (titleScreen.isActive()) titleScreen.setTemporarilyHidden(false);
        });
        renderFrame(0);
        return customizer.isOpen();
      },
      closeCustomizer: () => {
        customizer.close();
        renderFrame(0);
        return customizer.isOpen();
      },
      setAvatar: (cfg) => {
        const res = customizer.applyConfig(cfg);
        renderFrame(0);
        return res;
      },
      toggleBike: () => {
        const res = controller.toggleBike();
        renderFrame(0);
        return res;
      },
      ringBell: () => {
        soundscape.ringBell();
        return true;
      },
      joinNearestAdda: () => {
        const s = adda.findNearestSpot(playerState.x, playerState.z, 25) || adda.spots[0];
        adda.open(s);
        renderFrame(0);
        return adda.getState();
      },
      selectAddaChoice: (idx) => {
        const ok = adda.selectChoice(idx);
        renderFrame(0);
        return { ok, state: adda.getState() };
      },
      leaveAdda: () => {
        adda.close();
        renderFrame(0);
        return adda.getState();
      },
      toggleFullMap: () => {
        const open = minimap.toggleFullMap();
        renderFrame(0);
        return open;
      },
      petNearest: () => {
        const res = handlePetInteract();
        renderFrame(0);
        return res;
      },
      treatNearest: () => {
        const res = handlePetTreat();
        renderFrame(0);
        return res;
      },
      getPets: () => world.pets.getAnimals(),
      toggleWeather: () => {
        const on = toggleWeather(false);
        renderFrame(0);
        return on;
      },
      setMonsoon: (on) => {
        weather.setMonsoon(on, true);
        syncWeatherUI();
        lastRainApplied = weather.getRainLevel();
        applyTimeOfDay(currentHour, sharedUniforms, lastRainApplied);
        soundscape.setRainLevel(lastRainApplied);
        showPetToast(on ? 'Kalbaishakhi storm rolling across JU!' : 'Storm clearing back to warm Kolkata sun');
        updateHudAndPrompt(true);
        renderFrame(0);
        return weather.isMonsoon();
      },
      getCha: (spotIdx = 0) => {
        const s = world.snacks.spots[spotIdx] || world.snacks.spots[0];
        const res = world.snacks.serveCha(s);
        character.setHeldItem(res.item);
        heldCharges = 3;
        showPetToast(res.msg);
        updateHudAndPrompt(true);
        renderFrame(0);
        return res;
      },
      getSnack: (spotIdx = 0) => {
        const s = world.snacks.spots[spotIdx] || world.snacks.spots[0];
        const res = world.snacks.serveSnack(s);
        character.setHeldItem(res.item);
        heldCharges = 3;
        showPetToast(res.msg);
        updateHudAndPrompt(true);
        renderFrame(0);
        return res;
      },
      sipHeld: () => {
        const res = handleSipHeld();
        renderFrame(0);
        return res;
      },
      dropHeld: () => {
        const res = handleDropHeld();
        renderFrame(0);
        return res;
      },
      toggleOatConcert: () => {
        if (!world.oatCtrl) return false;
        const active = world.oatCtrl.setConcertActive(!world.oatCtrl.isConcertActive());
        showPetToast(active ? 'OAT Acoustic Jam is live on stage!' : 'OAT stage spotlights dimmed');
        updateHudAndPrompt(true);
        renderFrame(0);
        return active;
      },
      getState: () => ({
        titleActive: titleScreen.isActive(),
        customizerOpen: customizer.isOpen(),
        mode: controller.getSpeedMode(),
        riding: controller.isRiding(),
        heldItem: character.getHeldItem(),
        heldCharges,
        crowdLevel: +(soundscape.getCrowdLevel?.() || 0).toFixed(2),
        oatConcert: world.oatCtrl ? world.oatCtrl.isConcertActive() : false,
        monsoon: weather.isMonsoon(),
        rainLevel: +weather.getRainLevel().toFixed(2),
        adda: adda.getState(),
        fullMap: minimap.isFullMapOpen(),
        place: hudPlaceEl?.textContent || '',
        actionPill: actionPillEl?.textContent || '',
      }),
    },
  });

  renderFrame(0);
  setProgress(1.0, 'Ready');
  curtain?.classList.add('hidden');

  let prevTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - prevTime) / 1000));
    prevTime = now;
    renderFrame(dt);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

boot();
