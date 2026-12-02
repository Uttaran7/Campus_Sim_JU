import * as THREE from 'three';
import { IS_TOUCH } from '../config.js';

function shortestAngleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function lerpAngle(a, b, t) {
  return a + shortestAngleDiff(a, b) * t;
}

export function createPlayerController({
  canvas,
  camera,
  world,
  character,
  bicycle,
  playerState,
  onInteract,
  onTreat,
  onDropHeld,
  onBell,
  onToggleMap,
  onToggleCustomizer,
  onToggleWeather,
  onStepSound,
  isUiBlocking,
}) {
  const keys = new Set();

  // Orbit camera parameters (behind character along +camYaw direction)
  const camState = {
    orbitYaw: playerState.yaw,
    orbitPitch: 0.24,
    dist: 3.9,
    actualDist: 3.9,
    fov: 54,
  };

  let riding = false;
  let sittingAdda = false;
  let titleOrbitMode = false;
  let previewMode = false;
  let titlePhase = 0;
  let addaSpot = null;
  let stepPhase = 0;
  let wheelPhase = 0;
  let puffPhase = 0;
  let bikeSpeed = 0;
  let steerAngle = 0;
  let leanAngle = 0;
  let footVx = 0;
  let footVz = 0;
  let smoothTurnLean = 0;
  let headTurnLook = 0;
  let stepAccum = 0;

  // Desktop look state
  let dragging = false;
  let lastPointerX = 0;
  let lastPointerY = 0;

  // Touch state
  const touchMove = { x: 0, y: 0, active: false, id: -1, ox: 0, oy: 0 };
  const touchLook = { id: -1, lx: 0, ly: 0 };

  const stickZone = document.getElementById('touch-stick-zone');
  const stickKnob = document.getElementById('touch-stick-knob');
  const touchSprintBtn = document.getElementById('touch-sprint-btn');
  const touchBikeBtn = document.getElementById('touch-bike-btn');
  const touchInteractBtn = document.getElementById('touch-interact-btn');
  const touchTreatBtn = document.getElementById('touch-treat-btn');
  const touchDropBtn = document.getElementById('touch-drop-btn');
  let touchSprint = false;

  if (IS_TOUCH) {
    const touchHud = document.getElementById('touch-controls');
    if (touchHud) touchHud.style.display = 'block';
  }

  function releaseAllKeys() {
    keys.clear();
    touchMove.x = 0;
    touchMove.y = 0;
    touchMove.active = false;
    touchMove.id = -1;
    touchLook.id = -1;
    touchSprint = false;
    dragging = false;
    if (stickKnob) stickKnob.style.transform = 'translate(-50%, -50%)';
  }

  window.addEventListener('blur', releaseAllKeys);

  window.addEventListener('keydown', (e) => {
    if (isUiBlocking && isUiBlocking()) {
      keys.delete(e.code);
      return;
    }
    keys.add(e.code);

    if (e.code === 'KeyE' && !e.repeat) {
      if (onInteract) onInteract();
    } else if (e.code === 'KeyF' && !e.repeat) {
      if (onTreat) onTreat();
    } else if (e.code === 'KeyQ' && !e.repeat) {
      if (onDropHeld) onDropHeld();
    } else if ((e.code === 'Space' || e.code === 'KeyB') && !e.repeat && riding) {
      e.preventDefault();
      if (onBell) onBell();
    } else if (e.code === 'KeyM' && !e.repeat) {
      if (onToggleMap) onToggleMap();
    } else if (e.code === 'KeyC' && !e.repeat) {
      if (onToggleCustomizer) onToggleCustomizer();
    } else if (e.code === 'KeyV' && !e.repeat) {
      if (onToggleWeather) onToggleWeather();
    } else if (e.code === 'KeyR' && !e.repeat) {
      resetToSpawn();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  // Pointer look (desktop) & right-half touch look
  canvas.addEventListener('pointerdown', (e) => {
    if (IS_TOUCH) {
      if (e.clientX >= window.innerWidth * 0.42 && touchLook.id === -1) {
        touchLook.id = e.pointerId;
        touchLook.lx = e.clientX;
        touchLook.ly = e.clientY;
      }
      return;
    }
    dragging = true;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
  });

  window.addEventListener('pointerup', (e) => {
    if (e.pointerId === touchLook.id) touchLook.id = -1;
    dragging = false;
  });
  window.addEventListener('pointercancel', (e) => {
    if (e.pointerId === touchLook.id) touchLook.id = -1;
    dragging = false;
  });

  let previewSpin = 0;

  window.addEventListener('pointermove', (e) => {
    if (previewMode) {
      if (dragging) {
        const dx = e.clientX - lastPointerX;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        previewSpin += dx * 0.0085;
      }
      return;
    }
    if (isUiBlocking && isUiBlocking()) return;
    if (IS_TOUCH && e.pointerId === touchLook.id) {
      const dx = e.clientX - touchLook.lx;
      const dy = e.clientY - touchLook.ly;
      touchLook.lx = e.clientX;
      touchLook.ly = e.clientY;
      camState.orbitYaw -= dx * 0.0052;
      camState.orbitPitch = Math.max(-0.10, Math.min(1.08, camState.orbitPitch + dy * 0.0042));
      return;
    }
    if (document.pointerLockElement === canvas) {
      camState.orbitYaw -= e.movementX * 0.0024;
      camState.orbitPitch = Math.max(-0.10, Math.min(1.08, camState.orbitPitch + e.movementY * 0.0022));
    } else if (dragging) {
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      camState.orbitYaw -= dx * 0.0038;
      camState.orbitPitch = Math.max(-0.10, Math.min(1.08, camState.orbitPitch + dy * 0.0034));
    }
  });

  canvas.addEventListener('dblclick', () => {
    if (!IS_TOUCH && canvas.requestPointerLock && !(isUiBlocking && isUiBlocking())) {
      canvas.requestPointerLock();
    }
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (isUiBlocking && isUiBlocking()) return;
      camState.dist = Math.max(2.6, Math.min(8.2, camState.dist + e.deltaY * 0.0025));
    },
    { passive: true }
  );

  // Virtual left thumbstick for touch
  if (stickZone) {
    const maxR = 38;
    const updateStick = (cx, cy) => {
      const rect = stickZone.getBoundingClientRect();
      const ox = rect.left + rect.width * 0.5;
      const oy = rect.top + rect.height * 0.5;
      const dx = cx - ox;
      const dy = cy - oy;
      const len = Math.hypot(dx, dy);
      const clamped = Math.min(len, maxR);
      const nx = len > 1e-4 ? (dx / len) * (clamped / maxR) : 0;
      const ny = len > 1e-4 ? (dy / len) * (clamped / maxR) : 0;
      touchMove.x = nx;
      touchMove.y = -ny;
      if (stickKnob) {
        stickKnob.style.transform = `translate(calc(-50% + ${(nx * maxR).toFixed(1)}px), calc(-50% + ${(-ny * maxR).toFixed(1)}px))`;
      }
    };

    stickZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      touchMove.active = true;
      touchMove.id = e.pointerId;
      stickZone.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });
    stickZone.addEventListener('pointermove', (e) => {
      if (e.pointerId === touchMove.id) {
        updateStick(e.clientX, e.clientY);
      }
    });
    const endStick = (e) => {
      if (e.pointerId === touchMove.id) {
        touchMove.active = false;
        touchMove.id = -1;
        touchMove.x = 0;
        touchMove.y = 0;
        if (stickKnob) stickKnob.style.transform = 'translate(-50%, -50%)';
      }
    };
    stickZone.addEventListener('pointerup', endStick);
    stickZone.addEventListener('pointercancel', endStick);
  }

  touchSprintBtn?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    touchSprint = true;
  });
  const endSprint = () => {
    touchSprint = false;
  };
  touchSprintBtn?.addEventListener('pointerup', endSprint);
  touchSprintBtn?.addEventListener('pointercancel', endSprint);
  touchBikeBtn?.addEventListener('click', () => {
    if (riding && onBell) onBell();
    else toggleBike();
  });
  touchInteractBtn?.addEventListener('click', () => {
    if (onInteract) onInteract();
  });
  touchTreatBtn?.addEventListener('click', () => {
    if (onTreat) onTreat();
  });
  touchDropBtn?.addEventListener('click', () => {
    if (onDropHeld) onDropHeld();
  });

  function clearFootMotion() {
    footVx = 0;
    footVz = 0;
    smoothTurnLean = 0;
    headTurnLook = 0;
  }

  function setRiding(flag) {
    if (sittingAdda && flag) return false;
    riding = !!flag;
    bicycle.root.visible = riding;
    bikeSpeed = riding ? Math.max(bikeSpeed, 2.0) : 0;
    clearFootMotion();
    camState.dist = riding ? 5.0 : 3.9;
    return riding;
  }

  function toggleBike() {
    if (sittingAdda) return false;
    return setRiding(!riding);
  }

  function enterAdda(spot) {
    if (riding) setRiding(false);
    clearFootMotion();
    sittingAdda = true;
    addaSpot = spot;
    playerState.x = spot.seatX;
    playerState.z = spot.seatZ;
    playerState.yaw = spot.faceYaw;
    camState.orbitYaw = spot.faceYaw + 0.55;
    camState.orbitPitch = 0.28;
    camState.dist = 3.2;
    if (document.pointerLockElement === canvas && document.exitPointerLock) {
      document.exitPointerLock();
    }
    releaseAllKeys();
  }

  function exitAdda() {
    if (!sittingAdda) return;
    sittingAdda = false;
    addaSpot = null;
    clearFootMotion();
    camState.dist = 3.9;
  }

  function resetToSpawn() {
    exitAdda();
    setRiding(false);
    clearFootMotion();
    playerState.x = world.spawn.x;
    playerState.z = world.spawn.z;
    playerState.flyY = null;
    playerState.yaw = world.spawn.yaw;
    camState.orbitYaw = world.spawn.yaw;
    camState.orbitPitch = 0.24;
    camState.dist = 3.9;
    camState.actualDist = 3.9;
  }

  function syncAfterTeleport() {
    if (sittingAdda) exitAdda();
    clearFootMotion();
    camState.orbitYaw = playerState.yaw;
    if (playerState.flyY == null && typeof playerState.pitch === 'number') {
      camState.orbitPitch = Math.max(-0.10, Math.min(1.08, playerState.pitch));
    }
    const gy = world.terrain.sampleHeight(playerState.x, playerState.z);
    playerState.y = playerState.flyY != null ? playerState.flyY : gy;
  }

  function setTitleOrbitMode(active) {
    titleOrbitMode = !!active;
    if (titleOrbitMode) {
      releaseAllKeys();
      clearFootMotion();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
    } else {
      camState.orbitYaw = playerState.yaw;
      camState.orbitPitch = 0.24;
      camState.dist = riding ? 5.0 : 3.9;
    }
  }

  function setPreviewMode(active) {
    previewMode = !!active;
    previewSpin = 0;
    if (previewMode) {
      releaseAllKeys();
      clearFootMotion();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
    } else {
      bicycle.root.visible = riding;
    }
  }

  // Reusable zero-GC math vectors
  const targetVec = new THREE.Vector3();
  const camPosVec = new THREE.Vector3();

  function update(dt) {
    const blocked = isUiBlocking && isUiBlocking();

    if (previewMode) {
      stepPhase += dt * 1.4;
      const groundY = world.terrain.sampleHeight(playerState.x, playerState.z);
      character.root.position.set(playerState.x, groundY, playerState.z);
      character.root.rotation.y = playerState.yaw + previewSpin;
      character.root.visible = true;
      character.updatePose('idle', stepPhase, dt);
      bicycle.root.visible = false;

      const fx = -Math.sin(playerState.yaw);
      const fz = -Math.cos(playerState.yaw);
      const rx = Math.cos(playerState.yaw);
      const rz = -Math.sin(playerState.yaw);
      const isPortrait = camera.aspect < 1.0;

      const tx = playerState.x + (isPortrait ? 0 : rx * 0.46);
      const tz = playerState.z + (isPortrait ? 0 : rz * 0.46);
      const ty = groundY + (isPortrait ? 0.62 : 0.94);
      targetVec.set(tx, ty, tz);

      const idealX = playerState.x + fx * (isPortrait ? 2.45 : 2.28) + rx * (isPortrait ? 0.35 : 0.68);
      const idealZ = playerState.z + fz * (isPortrait ? 2.45 : 2.28) + rz * (isPortrait ? 0.35 : 0.68);
      const hit = world.collision.raycastCamera(playerState.x, playerState.z, idealX, idealZ, 0.45);
      const camY = Math.max(world.terrain.sampleHeight(hit.x, hit.z) + 0.5, groundY + 1.18);
      camera.position.set(hit.x, camY, hit.z);
      camera.lookAt(targetVec);
      return;
    }

    if (titleOrbitMode) {
      titlePhase += dt * 0.22;
      const groundY = world.terrain.sampleHeight(world.spawn.x, world.spawn.z);
      character.root.position.set(world.spawn.x, groundY, world.spawn.z);
      character.root.rotation.y = world.spawn.yaw;
      character.root.visible = true;
      character.updatePose('idle', titlePhase * 4.0, dt);
      bicycle.root.visible = false;

      const yaw = world.spawn.yaw + Math.sin(titlePhase) * 0.24;
      const cosP = Math.cos(0.14);
      const sinP = Math.sin(0.14);
      const dist = 6.2;
      const tx = world.spawn.x + Math.cos(yaw) * 0.4;
      const tz = world.spawn.z - Math.sin(yaw) * 0.4;
      const ty = groundY + 2.65;
      targetVec.set(tx, ty, tz);
      const cx = tx + Math.sin(yaw) * dist * cosP;
      const cz = tz + Math.cos(yaw) * dist * cosP;
      const cy = groundY + 2.1 + dist * sinP;
      camera.position.set(cx, cy, cz);
      camera.lookAt(targetVec);
      return;
    }

    const kFwd =
      !blocked
        ? (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
          (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
        : 0;
    const kRight =
      !blocked
        ? (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
          (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
        : 0;

    const fwd = Math.abs(touchMove.y) > 0.08 ? touchMove.y : kFwd;
    const right = Math.abs(touchMove.x) > 0.08 ? touchMove.x : kRight;
    const sprint = !blocked && (keys.has('ShiftLeft') || keys.has('ShiftRight') || touchSprint);

    const walkSpeed = 4.6;
    const sprintSpeed = 9.8;

    let mode = 'idle';
    let speedNow = 0;

    if (sittingAdda) {
      mode = 'adda';
      stepPhase += dt * 1.6;
      puffPhase += dt;
      if (addaSpot) {
        playerState.x = addaSpot.seatX;
        playerState.z = addaSpot.seatZ;
        playerState.yaw = addaSpot.faceYaw;
      }
    } else if (riding) {
      mode = 'bike';
      const hasInput = Math.hypot(fwd, right) > 0.05;
      const targetSpeed = hasInput ? (sprint ? 15.2 : 10.6) : 0;
      bikeSpeed += (targetSpeed - bikeSpeed) * Math.min(1, dt * (hasInput ? 4.8 : 3.2));

      if (hasInput) {
        const len = Math.hypot(fwd, right);
        const nf = fwd / len;
        const nr = right / len;
        const sinO = Math.sin(camState.orbitYaw);
        const cosO = Math.cos(camState.orbitYaw);
        const wishX = -sinO * nf + cosO * nr;
        const wishZ = -cosO * nf - sinO * nr;
        const wishYaw = Math.atan2(-wishX, -wishZ);
        const diff = shortestAngleDiff(playerState.yaw, wishYaw);
        const turnRate = Math.min(1, dt * 6.5);
        playerState.yaw += diff * turnRate;
        steerAngle += (Math.max(-0.42, Math.min(0.42, diff * 0.85)) - steerAngle) * Math.min(1, dt * 10);
        leanAngle += (Math.max(-0.22, Math.min(0.22, -diff * 0.45)) - leanAngle) * Math.min(1, dt * 8);
      } else {
        steerAngle *= Math.max(0, 1 - dt * 8);
        leanAngle *= Math.max(0, 1 - dt * 8);
      }

      speedNow = bikeSpeed;
      if (bikeSpeed > 0.05 && dt > 0) {
        playerState.flyY = null;
        const vx = -Math.sin(playerState.yaw) * bikeSpeed * dt;
        const vz = -Math.cos(playerState.yaw) * bikeSpeed * dt;
        const resolved = world.collision.resolveMove(playerState.x, playerState.z, vx, vz, 0.72);
        playerState.x = resolved.x;
        playerState.z = resolved.z;
        const distMoved = Math.hypot(vx, vz);
        wheelPhase += distMoved / 0.34;
        stepPhase += distMoved * 1.15;
      }
    } else {
      const mag = Math.hypot(fwd, right);
      let wishVx = 0;
      let wishVz = 0;
      if (mag > 0.05) {
        playerState.flyY = null;
        const nf = fwd / mag;
        const nr = right / mag;
        const sinO = Math.sin(camState.orbitYaw);
        const cosO = Math.cos(camState.orbitYaw);
        const wishX = -sinO * nf + cosO * nr;
        const wishZ = -cosO * nf - sinO * nr;
        const targetSpeed = sprint ? sprintSpeed : walkSpeed;
        wishVx = wishX * targetSpeed;
        wishVz = wishZ * targetSpeed;
      }

      if (dt > 0) {
        const accel = mag > 0.05 ? 12.0 : 10.0;
        const blend = 1 - Math.exp(-accel * dt);
        footVx += (wishVx - footVx) * blend;
        footVz += (wishVz - footVz) * blend;
      } else {
        footVx = wishVx;
        footVz = wishVz;
      }

      const moveSpeed = Math.hypot(footVx, footVz);
      if (moveSpeed < 0.04 && mag <= 0.05) {
        footVx = 0;
        footVz = 0;
      }

      speedNow = Math.hypot(footVx, footVz);
      if (speedNow > 0.18) {
        const targetYaw = Math.atan2(-footVx, -footVz);
        const yawDiff = shortestAngleDiff(playerState.yaw, targetYaw);
        const turnBlend = dt > 0 ? 1 - Math.exp(-12 * dt) : 1;
        playerState.yaw += yawDiff * turnBlend;

        const targetLean = Math.max(-0.14, Math.min(0.14, yawDiff * 0.28));
        const targetLook = Math.max(-0.28, Math.min(0.28, yawDiff * 0.45));
        const tiltBlend = dt > 0 ? 1 - Math.exp(-10 * dt) : 1;
        smoothTurnLean += (targetLean - smoothTurnLean) * tiltBlend;
        headTurnLook += (targetLook - headTurnLook) * tiltBlend;
      } else {
        const relax = dt > 0 ? Math.exp(-10 * dt) : 0;
        smoothTurnLean *= relax;
        headTurnLook *= relax;
      }

      mode = speedNow > 6.8 ? 'sprint' : speedNow > 0.25 ? 'walk' : 'idle';

      if (speedNow > 0.05 && dt > 0) {
        const prevX = playerState.x;
        const prevZ = playerState.z;
        const resolved = world.collision.resolveMove(playerState.x, playerState.z, footVx * dt, footVz * dt, 0.55);
        playerState.x = resolved.x;
        playerState.z = resolved.z;
        const actualDist = Math.hypot(playerState.x - prevX, playerState.z - prevZ);
        const isFast = speedNow > 6.8;
        stepPhase += actualDist * (isFast ? 2.05 : 2.55);
        stepAccum += actualDist;
        if (stepAccum > (isFast ? 2.3 : 1.65)) {
          stepAccum = 0;
          if (onStepSound) onStepSound(isFast);
        }
      } else if (dt > 0) {
        stepPhase += dt * 1.35;
      }
    }

    const groundY = world.terrain.sampleHeight(playerState.x, playerState.z);
    playerState.y = playerState.flyY != null ? playerState.flyY : groundY;
    playerState.pitch = camState.orbitPitch;

    // Position character & bicycle meshes
    const avatarY = playerState.flyY != null ? playerState.flyY - 1.6 : groundY;
    character.root.position.set(playerState.x, avatarY, playerState.z);
    character.root.rotation.y = playerState.yaw;
    character.root.visible = playerState.flyY == null || playerState.flyY < groundY + 0.5;
    character.updatePose(mode, stepPhase, dt, {
      speed: speedNow,
      walkSpeed,
      sprintSpeed,
      steer: steerAngle,
      turnLean: riding ? leanAngle : smoothTurnLean,
      turnYaw: riding ? 0 : headTurnLook,
      puffPhase,
    });

    if (riding) {
      bicycle.root.position.set(playerState.x, groundY, playerState.z);
      bicycle.root.rotation.y = playerState.yaw;
      bicycle.setRidePose(wheelPhase, steerAngle, leanAngle);
    }

    // Fly-mode override when __JU_DEBUG__.teleport(..., y) placed camera in sky
    if (playerState.flyY != null && playerState.flyY > groundY + 2.5) {
      camera.position.set(playerState.x, playerState.flyY, playerState.z);
      const lx = playerState.x - Math.sin(playerState.yaw) * Math.cos(playerState.pitch) * 10;
      const ly = playerState.flyY - Math.sin(playerState.pitch) * 10;
      const lz = playerState.z - Math.cos(playerState.yaw) * Math.cos(playerState.pitch) * 10;
      targetVec.set(lx, ly, lz);
      camera.lookAt(targetVec);
      return;
    }

    // Smooth camera orbit + over-the-shoulder framing + wall raycast pull-in
    const cosP = Math.cos(camState.orbitPitch);
    const sinP = Math.sin(camState.orbitPitch);
    const camRightX = Math.cos(camState.orbitYaw);
    const camRightZ = -Math.sin(camState.orbitYaw);
    const shoulderOffset = sittingAdda ? 0.35 : riding ? 0.14 : 0.38;
    const targetH = sittingAdda ? 0.85 : riding ? 1.48 : 1.46;

    const tx = playerState.x + camRightX * shoulderOffset;
    const tz = playerState.z + camRightZ * shoulderOffset;
    const ty = groundY + targetH;
    targetVec.set(tx, ty, tz);

    const horizDist = camState.dist * cosP;
    const idealCamX = tx + Math.sin(camState.orbitYaw) * horizDist;
    const idealCamZ = tz + Math.cos(camState.orbitYaw) * horizDist;

    const hit = world.collision.raycastCamera(tx, tz, idealCamX, idealCamZ, 0.72);
    const targetActualDist = camState.dist * hit.t;
    const damp = targetActualDist < camState.actualDist ? 0.65 : 0.16;
    camState.actualDist += (targetActualDist - camState.actualDist) * Math.min(1, dt * 60 * damp + 0.05);

    const safeHoriz = camState.actualDist * cosP;
    const cx = tx + Math.sin(camState.orbitYaw) * safeHoriz;
    const cz = tz + Math.cos(camState.orbitYaw) * safeHoriz;
    const camGround = world.terrain.sampleHeight(cx, cz);
    const cy = Math.max(camGround + 0.48, ty + camState.actualDist * sinP);

    camPosVec.set(cx, cy, cz);
    camera.position.copy(camPosVec);
    camera.lookAt(targetVec);

    // Dynamic FOV (slightly wider in portrait mobile or when sprinting / cycling fast)
    const portraitBoost = camera.aspect < 1.0 ? 14 : 0;
    const speedBoost = riding ? (bikeSpeed / 15.2) * 8 : (speedNow / sprintSpeed) * 5.0;
    const targetFov = 54 + portraitBoost + speedBoost;
    if (Math.abs(camState.fov - targetFov) > 0.05) {
      camState.fov += (targetFov - camState.fov) * Math.min(1, dt * 7);
      camera.fov = camState.fov;
      camera.updateProjectionMatrix();
    }
  }

  return {
    update,
    toggleBike,
    setRiding,
    setTitleOrbitMode,
    setPreviewMode,
    enterAdda,
    exitAdda,
    resetToSpawn,
    syncAfterTeleport,
    releaseAllKeys,
    isRiding: () => riding,
    isSittingAdda: () => sittingAdda,
    getSpeedMode: () => (riding ? 'bike' : sittingAdda ? 'adda' : 'foot'),
  };
}
