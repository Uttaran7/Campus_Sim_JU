import { proj, unproj } from './config.js';

/**
 * Installs window.__JU_DEBUG__ for snapshots, GPU-synced benchmarks,
 * coordinate teleports, layer toggling, and manual frame stepping.
 */
export function installDebugHandle({
  renderer,
  scene,
  camera,
  layers,
  playerState,
  renderFrame,
  updateSunShadow,
  getWorldMeta,
  getSceneStats,
  setHour,
  onResize,
  onTeleport,
  extraApi = {},
}) {
  const api = {
    ...extraApi,
    teleport(x, z, yaw = playerState.yaw, pitch = playerState.pitch, y = null) {
      playerState.x = x;
      playerState.z = z;
      playerState.flyY = y;
      if (y != null) playerState.y = y;
      playerState.yaw = yaw;
      playerState.pitch = pitch;
      onTeleport?.();
      updateSunShadow();
      renderFrame(0);
      return this.info();
    },

    gotoLatLon(lat, lon, yaw = playerState.yaw, pitch = playerState.pitch) {
      const [x, z] = proj(lat, lon);
      return this.teleport(x, z, yaw, pitch);
    },

    stepFrames(n = 1, dt = 1 / 60) {
      for (let i = 0; i < n; i++) {
        renderFrame(dt);
      }
      return this.info();
    },

    snapshot(width, height) {
      const prevW = renderer.domElement.width;
      const prevH = renderer.domElement.height;
      const prevPR = renderer.getPixelRatio();
      if (width && height) {
        renderer.setPixelRatio(1);
        renderer.setSize(width, height, false);
        onResize?.(width, height);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      }
      renderFrame(0);
      const url = renderer.domElement.toDataURL('image/png');
      if (width && height) {
        renderer.setPixelRatio(prevPR);
        renderer.setSize(prevW / prevPR, prevH / prevPR, false);
        onResize?.(prevW, prevH);
        camera.aspect = prevW / Math.max(prevH, 1);
        camera.updateProjectionMatrix();
        renderFrame(0);
      }
      return url;
    },

    setHour(h) {
      return setHour ? setHour(h) : h;
    },

    async bench(n = 120) {
      const gl = renderer.getContext();
      const px = new Uint8Array(4);
      renderFrame(0);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t0 = performance.now();
      for (let i = 0; i < n; i++) {
        renderFrame(0);
      }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const ms = (performance.now() - t0) / n;
      const stats = getSceneStats ? getSceneStats() : { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
      return {
        ms: +ms.toFixed(2),
        calls: stats.calls,
        tris: stats.tris,
        glError: gl.getError(),
        pixels: renderer.domElement.width * renderer.domElement.height,
      };
    },

    toggleLayer(name, visible) {
      const group = layers[name];
      if (!group) return false;
      group.visible = visible === undefined ? !group.visible : Boolean(visible);
      renderFrame(0);
      return group.visible;
    },

    info() {
      const [lat, lon] = unproj(playerState.x, playerState.z);
      const gl = renderer.getContext();
      const stats = getSceneStats ? getSceneStats() : { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
      return {
        x: +playerState.x.toFixed(2),
        y: +playerState.y.toFixed(2),
        z: +playerState.z.toFixed(2),
        lat: +lat.toFixed(6),
        lon: +lon.toFixed(6),
        yaw: +playerState.yaw.toFixed(3),
        pitch: +playerState.pitch.toFixed(3),
        calls: stats.calls,
        tris: stats.tris,
        glError: gl.getError(),
        world: getWorldMeta(),
      };
    },
  };

  window.__JU_DEBUG__ = api;
  return api;
}
