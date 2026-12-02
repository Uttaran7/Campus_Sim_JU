import * as THREE from 'three';

/**
 * Kalbaishakhi Monsoon weather system:
 * 650 wind-slanted rain streaks in 1 InstancedMesh wrapping around camera,
 * plus smooth rain intensity ramping and periodic Bengal thunderhead sheet lightning.
 */
export function createMonsoonWeather({ sharedUniforms, onThunder }) {
  const COUNT = 650;
  const SPAN_XZ = 22;
  const SPAN_Y = 13;

  const group = new THREE.Group();
  group.name = 'MonsoonWeather';

  const geo = new THREE.CylinderGeometry(0.011, 0.011, 0.90, 3);
  const mat = new THREE.MeshBasicMaterial({
    color: '#cce2f6',
    transparent: true,
    opacity: 0.50,
    depthWrite: false,
  });

  const rainMesh = new THREE.InstancedMesh(geo, mat, COUNT);
  rainMesh.frustumCulled = false;
  rainMesh.visible = false;
  group.add(rainMesh);

  // Wind-slanted fall vector
  const vx = -3.8;
  const vy = -17.5;
  const vz = 1.6;
  const fallDir = new THREE.Vector3(vx, vy, vz).normalize();
  const upVec = new THREE.Vector3(0, 1, 0);
  const rainQuat = new THREE.Quaternion().setFromUnitVectors(upVec, fallDir);
  const rainScale = new THREE.Vector3(1, 1, 1);
  const rainPos = new THREE.Vector3();
  const rainMat = new THREE.Matrix4();

  // Deterministic drop offsets
  const drops = [];
  let rng = 1971;
  const rand = () => {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    return rng / 4294967296;
  };
  for (let i = 0; i < COUNT; i++) {
    drops.push({
      x: (rand() - 0.5) * SPAN_XZ,
      y: (rand() - 0.5) * SPAN_Y,
      z: (rand() - 0.5) * SPAN_XZ,
      speedMul: 0.85 + rand() * 0.35,
    });
  }

  let monsoonOn = false;
  let rainLevel = 0;
  let thunderTimer = 7.0;
  let flashTime = -1;

  function setMonsoon(on, instant = false) {
    monsoonOn = !!on;
    if (instant) {
      rainLevel = monsoonOn ? 1.0 : 0.0;
    }
    if (monsoonOn) thunderTimer = 4.5;
    return monsoonOn;
  }

  function toggleMonsoon() {
    return setMonsoon(!monsoonOn, false);
  }

  function wrapVal(v, span) {
    const half = span * 0.5;
    let r = (v + half) % span;
    if (r < 0) r += span;
    return r - half;
  }

  function update(dt, camPos) {
    if (dt > 0) {
      const target = monsoonOn ? 1.0 : 0.0;
      if (Math.abs(rainLevel - target) > 0.001) {
        const rate = dt * 0.85;
        if (rainLevel < target) rainLevel = Math.min(target, rainLevel + rate);
        else rainLevel = Math.max(target, rainLevel - rate);
      }

      // Sheet lightning every 9..15 seconds during active monsoon
      if (rainLevel > 0.6) {
        thunderTimer -= dt;
        if (thunderTimer <= 0) {
          thunderTimer = 9.0 + Math.random() * 6.5;
          flashTime = 0.0;
          onThunder?.();
        }
      }
      if (flashTime >= 0) {
        flashTime += dt;
        // Double pulse sheet lightning curve
        const p1 = Math.exp(-Math.pow((flashTime - 0.04) / 0.035, 2));
        const p2 = Math.exp(-Math.pow((flashTime - 0.16) / 0.055, 2)) * 0.72;
        sharedUniforms.uLightning.value = Math.min(1.0, p1 + p2);
        if (flashTime > 0.45) {
          flashTime = -1;
          sharedUniforms.uLightning.value = 0.0;
        }
      } else {
        sharedUniforms.uLightning.value = 0.0;
      }
    }

    if (rainLevel < 0.02) {
      rainMesh.visible = false;
      return;
    }

    rainMesh.visible = true;
    mat.opacity = 0.44 * rainLevel;

    const cx = camPos ? camPos.x : 0;
    const cy = camPos ? Math.max(4, camPos.y) : 5;
    const cz = camPos ? camPos.z : 0;

    for (let i = 0; i < COUNT; i++) {
      const d = drops[i];
      if (dt > 0) {
        d.x += vx * d.speedMul * dt;
        d.y += vy * d.speedMul * dt;
        d.z += vz * d.speedMul * dt;
      }
      const rx = wrapVal(d.x - cx, SPAN_XZ) + cx;
      const ry = wrapVal(d.y - cy, SPAN_Y) + cy;
      const rz = wrapVal(d.z - cz, SPAN_XZ) + cz;
      if (ry < 0.15) {
        rainPos.set(rx, ry + SPAN_Y, rz);
      } else {
        rainPos.set(rx, ry, rz);
      }
      rainMat.compose(rainPos, rainQuat, rainScale);
      rainMesh.setMatrixAt(i, rainMat);
    }
    rainMesh.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    setMonsoon,
    toggleMonsoon,
    isMonsoon: () => monsoonOn,
    getRainLevel: () => rainLevel,
    update,
  };
}
