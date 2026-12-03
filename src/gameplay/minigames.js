/**
 * Playable canvas mini-games inside Jadavpur University:
 * 1. Table Tennis (FETSU Union Room)
 * 2. Carrom Board (FETSU Union Room)
 * 3. Penalty Shootout (Main Playground Goalmouth)
 */
export function createMinigamesManager({ soundscape, onComplete }) {
  const modal = document.getElementById('minigame-modal');
  const titleEl = document.getElementById('minigame-title');
  const scoreEl = document.getElementById('minigame-score');
  const hintEl = document.getElementById('minigame-hint');
  const canvas = document.getElementById('minigame-canvas');
  const closeBtn = document.getElementById('minigame-close-btn');
  const restartBtn = document.getElementById('minigame-restart-btn');
  const ctx = canvas ? canvas.getContext('2d') : null;

  let activeGame = null; // 'tt' | 'carrom' | 'penalty' | null
  let state = null;
  let rafId = 0;
  let lastTs = 0;
  let reportedFinish = false;
  const heldKeys = new Set();

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function close() {
    stopLoop();
    activeGame = null;
    state = null;
    heldKeys.clear();
    modal?.classList.remove('open');
    return false;
  }

  function finishOnce(kind, payload) {
    if (reportedFinish) return;
    reportedFinish = true;
    onComplete?.(kind, payload);
  }

  // -------------------------------------------------------------------------
  // 1. TABLE TENNIS (First to 7 vs FETSU Senior)
  // -------------------------------------------------------------------------
  function initTableTennis() {
    canvas.width = 560;
    canvas.height = 380;
    reportedFinish = false;
    titleEl.textContent = 'FETSU Table Tennis — First to 7';
    hintEl.textContent = 'Move mouse / touch or A / D / Arrow keys to return shots · Esc to exit';
    state = {
      px: 280,
      pw: 86,
      ax: 280,
      aw: 82,
      bx: 280,
      by: 190,
      vx: 165,
      vy: 230,
      pScore: 0,
      aScore: 0,
      servePause: 0.45,
      winner: null,
      flash: '',
    };
  }

  function resetTtBall(towardPlayer) {
    state.bx = 280;
    state.by = 190;
    const angle = (Math.random() - 0.5) * 0.9;
    const speed = 285;
    state.vx = Math.sin(angle) * speed;
    state.vy = (towardPlayer ? 1 : -1) * Math.cos(angle) * speed;
    state.servePause = 0.45;
  }

  function stepTableTennis(dt) {
    if (!state || state.winner) return;
    const kMove = (heldKeys.has('KeyD') || heldKeys.has('ArrowRight') ? 1 : 0) -
      (heldKeys.has('KeyA') || heldKeys.has('ArrowLeft') ? 1 : 0);
    if (kMove !== 0) {
      state.px += kMove * 410 * dt;
    }
    state.px = Math.max(72 + state.pw * 0.5, Math.min(488 - state.pw * 0.5, state.px));

    // Adaptive AI opponent
    const aiSpeed = 240;
    const targetAx = state.vy < 0 ? state.bx : 280 + (state.bx - 280) * 0.35;
    const diff = targetAx - state.ax;
    state.ax += Math.sign(diff) * Math.min(Math.abs(diff), aiSpeed * dt);
    state.ax = Math.max(72 + state.aw * 0.5, Math.min(488 - state.aw * 0.5, state.ax));

    if (state.servePause > 0) {
      state.servePause -= dt;
      return;
    }

    const prevY = state.by;
    state.bx += state.vx * dt;
    state.by += state.vy * dt;

    // Soft side-edge roll so rallies stay fast and playful
    if (state.bx < 76) {
      state.bx = 76;
      state.vx = Math.abs(state.vx) * 0.96;
      soundscape?.playTableBounce?.();
    } else if (state.bx > 484) {
      state.bx = 484;
      state.vx = -Math.abs(state.vx) * 0.96;
      soundscape?.playTableBounce?.();
    }

    // Player paddle hit (bottom y = 338)
    if (state.vy > 0 && prevY <= 338 && state.by >= 334 && state.by <= 354) {
      if (Math.abs(state.bx - state.px) <= state.pw * 0.56) {
        const hitNorm = (state.bx - state.px) / (state.pw * 0.5);
        const speed = Math.min(460, Math.hypot(state.vx, state.vy) * 1.04 + 6);
        const ang = Math.max(-0.92, Math.min(0.92, hitNorm * 0.85));
        state.vx = Math.sin(ang) * speed;
        state.vy = -Math.cos(ang) * speed;
        state.by = 333;
        soundscape?.playPaddleHit?.();
      }
    }

    // AI paddle hit (top y = 42)
    if (state.vy < 0 && prevY >= 42 && state.by <= 46 && state.by >= 26) {
      if (Math.abs(state.bx - state.ax) <= state.aw * 0.56) {
        const hitNorm = (state.bx - state.ax) / (state.aw * 0.5);
        const speed = Math.min(450, Math.hypot(state.vx, state.vy) * 1.03 + 4);
        const ang = Math.max(-0.9, Math.min(0.9, hitNorm * 0.8 + (Math.random() - 0.5) * 0.25));
        state.vx = Math.sin(ang) * speed;
        state.vy = Math.cos(ang) * speed;
        state.by = 47;
        soundscape?.playPaddleHit?.();
      }
    }

    // Scoring
    if (state.by > 372) {
      state.aScore++;
      if (state.aScore >= 7) {
        state.winner = 'FETSU Senior';
        finishOnce('tt', { won: false, pScore: state.pScore, aiScore: state.aScore });
      } else {
        resetTtBall(false);
      }
    } else if (state.by < 8) {
      state.pScore++;
      soundscape?.playTableBounce?.();
      if (state.pScore >= 7) {
        state.winner = 'You';
        finishOnce('tt', { won: true, pScore: state.pScore, aiScore: state.aScore });
      } else {
        resetTtBall(true);
      }
    }
  }

  function drawTableTennis() {
    ctx.clearRect(0, 0, 560, 380);
    ctx.fillStyle = '#241b17';
    ctx.fillRect(0, 0, 560, 380);

    // Table surface
    ctx.fillStyle = '#185382';
    ctx.fillRect(68, 22, 424, 336);
    ctx.strokeStyle = '#f4f2eb';
    ctx.lineWidth = 4;
    ctx.strokeRect(70, 24, 420, 332);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(280, 24);
    ctx.lineTo(280, 356);
    ctx.stroke();

    // Net
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillRect(62, 187, 436, 6);

    // AI Paddle
    ctx.fillStyle = '#22262b';
    ctx.fillRect(state.ax - state.aw * 0.5, 34, state.aw, 12);
    ctx.fillStyle = '#e6c57a';
    ctx.fillRect(state.ax - state.aw * 0.45, 36, state.aw * 0.9, 6);

    // Player Paddle
    ctx.fillStyle = '#a82c24';
    ctx.fillRect(state.px - state.pw * 0.5, 334, state.pw, 12);
    ctx.fillStyle = '#f28b79';
    ctx.fillRect(state.px - state.pw * 0.45, 336, state.pw * 0.9, 5);

    // Ping-pong ball
    ctx.beginPath();
    ctx.arc(state.bx, state.by, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#d4cbb8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    scoreEl.textContent = `You ${state.pScore}  –  ${state.aScore} FETSU Senior`;

    if (state.winner) {
      ctx.fillStyle = 'rgba(16, 13, 11, 0.72)';
      ctx.fillRect(110, 135, 340, 110);
      ctx.strokeStyle = '#e09f3e';
      ctx.lineWidth = 2;
      ctx.strokeRect(110, 135, 340, 110);
      ctx.fillStyle = '#f8f0df';
      ctx.textAlign = 'center';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText(state.winner === 'You' ? 'You Won the Set!' : 'FETSU Senior Wins!', 280, 182);
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillStyle = '#d8cbb8';
      ctx.fillText(`Final: ${state.pScore} – ${state.aScore} · Click Play Again or Esc`, 280, 216);
    }
  }

  // -------------------------------------------------------------------------
  // 2. CARROM BOARD (FETSU Union Room)
  // -------------------------------------------------------------------------
  const BOARD_MIN = 38;
  const BOARD_MAX = 442;
  const POCKETS = [
    [54, 54],
    [426, 54],
    [54, 426],
    [426, 426],
  ];

  function initCarrom() {
    canvas.width = 480;
    canvas.height = 480;
    reportedFinish = false;
    titleEl.textContent = 'FETSU Carrom Board — Target 50 pts';
    hintEl.textContent = 'Slide striker with A/D or drag baseline · Pull back from striker to aim & shoot';

    const coins = [];
    // Red Queen center (+25 pts)
    coins.push({ id: 'queen', x: 240, y: 240, vx: 0, vy: 0, r: 10.5, col: '#b82522', pts: 25, alive: true });
    // Inner ring of 6 + outer staggered 6
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const isW = i % 2 === 0;
      coins.push({
        id: `c1_${i}`,
        x: 240 + Math.cos(a) * 23,
        y: 240 + Math.sin(a) * 23,
        vx: 0,
        vy: 0,
        r: 10,
        col: isW ? '#f3ebd8' : '#262321',
        pts: isW ? 10 : 5,
        alive: true,
      });
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const isW = i % 2 === 1;
      coins.push({
        id: `c2_${i}`,
        x: 240 + Math.cos(a) * 44,
        y: 240 + Math.sin(a) * 44,
        vx: 0,
        vy: 0,
        r: 10,
        col: isW ? '#f3ebd8' : '#262321',
        pts: isW ? 10 : 5,
        alive: true,
      });
    }

    state = {
      coins,
      striker: { x: 240, y: 386, vx: 0, vy: 0, r: 14, pocketed: false },
      phase: 'aim', // 'aim' | 'move' | 'ai_wait' | 'done'
      turn: 'player', // 'player' | 'ai'
      pScore: 0,
      aiScore: 0,
      aiming: false,
      pullX: 240,
      pullY: 386,
      aiTimer: 0.7,
      pocketedThisShot: 0,
      winner: null,
    };
  }

  function shootStriker(vx, vy) {
    state.striker.vx = vx;
    state.striker.vy = vy;
    state.striker.pocketed = false;
    state.pocketedThisShot = 0;
    state.phase = 'move';
    state.aiming = false;
    soundscape?.playCarromClack?.();
  }

  function stepCarrom(dt) {
    if (!state || state.phase === 'done') return;

    if (state.phase === 'aim' && state.turn === 'player') {
      const kSlide = (heldKeys.has('KeyD') || heldKeys.has('ArrowRight') ? 1 : 0) -
        (heldKeys.has('KeyA') || heldKeys.has('ArrowLeft') ? 1 : 0);
      if (kSlide !== 0 && !state.aiming) {
        state.striker.x = Math.max(110, Math.min(370, state.striker.x + kSlide * 220 * dt));
      }
      return;
    }

    if (state.phase === 'ai_wait') {
      state.aiTimer -= dt;
      if (state.aiTimer <= 0) {
        // AI targets a remaining alive coin from top baseline y=94
        const targets = state.coins.filter((c) => c.alive);
        if (targets.length === 0) {
          state.phase = 'done';
          return;
        }
        const tgt = targets[Math.floor(Math.random() * targets.length)];
        state.striker.x = Math.max(120, Math.min(360, tgt.x + (Math.random() - 0.5) * 45));
        state.striker.y = 94;
        const dx = tgt.x - state.striker.x + (Math.random() - 0.5) * 14;
        const dy = tgt.y - state.striker.y + (Math.random() - 0.5) * 14;
        const l = Math.hypot(dx, dy) || 1;
        shootStriker((dx / l) * 690, (dy / l) * 690);
      }
      return;
    }

    // Physics substeps
    const subSteps = 3;
    const subDt = dt / subSteps;
    const damp = Math.pow(0.24, subDt);

    const bodies = [];
    if (!state.striker.pocketed) bodies.push(state.striker);
    for (const c of state.coins) {
      if (c.alive) bodies.push(c);
    }

    let anyMoving = false;
    for (let s = 0; s < subSteps; s++) {
      for (const b of bodies) {
        if ((b === state.striker && state.striker.pocketed) || (b.alive === false)) continue;
        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.vx *= damp;
        b.vy *= damp;
        if (Math.hypot(b.vx, b.vy) < 8) {
          b.vx = 0;
          b.vy = 0;
        } else {
          anyMoving = true;
        }

        // Cushion bounces
        if (b.x - b.r < BOARD_MIN) { b.x = BOARD_MIN + b.r; b.vx = Math.abs(b.vx) * 0.82; }
        if (b.x + b.r > BOARD_MAX) { b.x = BOARD_MAX - b.r; b.vx = -Math.abs(b.vx) * 0.82; }
        if (b.y - b.r < BOARD_MIN) { b.y = BOARD_MIN + b.r; b.vy = Math.abs(b.vy) * 0.82; }
        if (b.y + b.r > BOARD_MAX) { b.y = BOARD_MAX - b.r; b.vy = -Math.abs(b.vy) * 0.82; }

        // Pocket check
        for (const [px, py] of POCKETS) {
          if (Math.hypot(b.x - px, b.y - py) < 19) {
            soundscape?.playPocketDrop?.();
            if (b === state.striker) {
              state.striker.pocketed = true;
              state.striker.vx = 0;
              state.striker.vy = 0;
              if (state.turn === 'player') state.pScore = Math.max(0, state.pScore - 5);
              else state.aiScore = Math.max(0, state.aiScore - 5);
            } else {
              b.alive = false;
              b.vx = 0;
              b.vy = 0;
              state.pocketedThisShot++;
              if (state.turn === 'player') state.pScore += b.pts;
              else state.aiScore += b.pts;
            }
            break;
          }
        }
      }

      // Pairwise elastic collisions
      for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];
        if ((a === state.striker && state.striker.pocketed) || a.alive === false) continue;
        for (let j = i + 1; j < bodies.length; j++) {
          const b = bodies[j];
          if ((b === state.striker && state.striker.pocketed) || b.alive === false) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const minD = a.r + b.r;
          if (dist < minD && dist > 1e-4) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minD - dist;
            a.x -= nx * overlap * 0.5;
            a.y -= ny * overlap * 0.5;
            b.x += nx * overlap * 0.5;
            b.y += ny * overlap * 0.5;
            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const sep = rvx * nx + rvy * ny;
            if (sep < 0) {
              const jImp = -0.92 * sep;
              a.vx -= jImp * nx;
              a.vy -= jImp * ny;
              b.vx += jImp * nx;
              b.vy += jImp * ny;
              if (Math.abs(sep) > 45) soundscape?.playCarromClack?.();
            }
          }
        }
      }
    }

    if (!anyMoving) {
      const aliveCount = state.coins.filter((c) => c.alive).length;
      if (aliveCount === 0 || state.pScore >= 50 || state.aiScore >= 50) {
        state.phase = 'done';
        state.winner = state.pScore >= state.aiScore ? 'You' : 'Union Buddy';
        finishOnce('carrom', { won: state.pScore >= state.aiScore, pScore: state.pScore, aiScore: state.aiScore });
        return;
      }

      // Switch turn unless player pocketed a coin without fouling striker
      if (state.pocketedThisShot === 0 || state.striker.pocketed) {
        state.turn = state.turn === 'player' ? 'ai' : 'player';
      }
      state.striker.pocketed = false;
      state.striker.x = 240;
      if (state.turn === 'player') {
        state.striker.y = 386;
        state.phase = 'aim';
      } else {
        state.striker.y = 94;
        state.phase = 'ai_wait';
        state.aiTimer = 0.65;
      }
    }
  }

  function drawCarrom() {
    ctx.clearRect(0, 0, 480, 480);
    // Hardwood frame
    ctx.fillStyle = '#4a2b19';
    ctx.fillRect(0, 0, 480, 480);
    // Birch playing board
    ctx.fillStyle = '#ead5ac';
    ctx.fillRect(BOARD_MIN, BOARD_MIN, BOARD_MAX - BOARD_MIN, BOARD_MAX - BOARD_MIN);

    // Center decorative circle & baselines
    ctx.strokeStyle = '#9f3328';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(240, 240, 52, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#332820';
    ctx.lineWidth = 1.8;
    for (const by of [94, 386]) {
      ctx.beginPath();
      ctx.moveTo(108, by);
      ctx.lineTo(372, by);
      ctx.stroke();
      for (const bx of [108, 372]) {
        ctx.beginPath();
        ctx.arc(bx, by, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#9f3328';
        ctx.fill();
      }
    }

    // 4 Corner Pockets
    for (const [px, py] of POCKETS) {
      ctx.beginPath();
      ctx.arc(px, py, 18, 0, Math.PI * 2);
      ctx.fillStyle = '#171412';
      ctx.fill();
    }

    // Coins
    for (const c of state.coins) {
      if (!c.alive) continue;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fillStyle = c.col;
      ctx.fill();
      ctx.strokeStyle = c.col === '#f3ebd8' ? '#b5a78e' : '#4a4542';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Striker
    if (!state.striker.pocketed) {
      ctx.beginPath();
      ctx.arc(state.striker.x, state.striker.y, state.striker.r, 0, Math.PI * 2);
      ctx.fillStyle = '#fbf5e6';
      ctx.fill();
      ctx.strokeStyle = '#a82c24';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Slingshot aim line
    if (state.aiming && state.phase === 'aim') {
      const dx = state.striker.x - state.pullX;
      const dy = state.striker.y - state.pullY;
      const len = Math.min(130, Math.hypot(dx, dy));
      if (len > 8) {
        const nx = dx / Math.hypot(dx, dy);
        const ny = dy / Math.hypot(dx, dy);
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = 'rgba(168, 44, 36, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(state.striker.x, state.striker.y);
        ctx.lineTo(state.striker.x + nx * len * 1.9, state.striker.y + ny * len * 1.9);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    scoreEl.textContent = `You ${state.pScore}  –  ${state.aiScore} Union Buddy (${state.turn === 'player' ? 'Your Turn' : 'Buddy Turn'})`;

    if (state.phase === 'done') {
      ctx.fillStyle = 'rgba(18, 15, 12, 0.78)';
      ctx.fillRect(90, 175, 300, 125);
      ctx.strokeStyle = '#e09f3e';
      ctx.lineWidth = 2;
      ctx.strokeRect(90, 175, 300, 125);
      ctx.fillStyle = '#f8f0df';
      ctx.textAlign = 'center';
      ctx.font = 'bold 23px system-ui, sans-serif';
      ctx.fillText(state.winner === 'You' ? 'Board Won!' : 'Union Buddy Wins!', 240, 224);
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillStyle = '#d8cbb8';
      ctx.fillText(`Score: ${state.pScore} – ${state.aiScore} · Play Again or Esc`, 240, 260);
    }
  }

  // -------------------------------------------------------------------------
  // 3. MAIN PLAYGROUND PENALTY SHOOTOUT (5 Kicks)
  // -------------------------------------------------------------------------
  function initPenalty() {
    canvas.width = 560;
    canvas.height = 380;
    reportedFinish = false;
    titleEl.textContent = 'Main Playground — 5-Kick Penalty Shootout';
    hintEl.textContent = 'Aim inside the goal with mouse/touch or WASD · Click or Space to shoot!';
    state = {
      kickNum: 1,
      totalKicks: 5,
      goals: 0,
      aimX: 280,
      aimY: 135,
      gkX: 280,
      gkTargetX: 280,
      gkDive: 0,
      phase: 'aim', // 'aim' | 'flight' | 'result' | 'done'
      ballT: 0,
      shotX: 280,
      shotY: 135,
      timer: 0,
      banner: '',
    };
  }

  function shootPenalty() {
    if (!state || state.phase !== 'aim') return;
    state.phase = 'flight';
    state.ballT = 0;
    state.shotX = Math.max(96, Math.min(464, state.aimX));
    state.shotY = Math.max(66, Math.min(220, state.aimY));
    const gkChoices = [148, 280, 412];
    state.gkTargetX = gkChoices[Math.floor(Math.random() * gkChoices.length)];
    soundscape?.playKickBall?.();
  }

  function stepPenalty(dt) {
    if (!state || state.phase === 'done') return;

    if (state.phase === 'aim') {
      const mx = (heldKeys.has('KeyD') || heldKeys.has('ArrowRight') ? 1 : 0) -
        (heldKeys.has('KeyA') || heldKeys.has('ArrowLeft') ? 1 : 0);
      const my = (heldKeys.has('KeyS') || heldKeys.has('ArrowDown') ? 1 : 0) -
        (heldKeys.has('KeyW') || heldKeys.has('ArrowUp') ? 1 : 0);
      state.aimX = Math.max(105, Math.min(455, state.aimX + mx * 260 * dt));
      state.aimY = Math.max(76, Math.min(206, state.aimY + my * 220 * dt));
      state.gkX = 280 + Math.sin(performance.now() * 0.003) * 32;
    } else if (state.phase === 'flight') {
      state.ballT = Math.min(1, state.ballT + dt * 2.35);
      state.gkX += (state.gkTargetX - state.gkX) * Math.min(1, dt * 7.5);
      if (state.ballT >= 1) {
        const insideGoal = state.shotX > 110 && state.shotX < 450 && state.shotY > 74 && state.shotY < 214;
        const saved = Math.abs(state.shotX - state.gkX) < 42 && state.shotY > 112;
        if (insideGoal && !saved) {
          state.goals++;
          state.banner = 'GOAL!! Upper corner rocket!';
          soundscape?.playGoalCheer?.();
        } else {
          state.banner = saved ? 'SAVED by Keeper!' : 'WIDE / OVER THE BAR!';
          soundscape?.playPaddleHit?.();
        }
        state.phase = 'result';
        state.timer = 1.1;
      }
    } else if (state.phase === 'result') {
      state.timer -= dt;
      if (state.timer <= 0) {
        if (state.kickNum >= state.totalKicks) {
          state.phase = 'done';
          finishOnce('penalty', { goals: state.goals, total: state.totalKicks });
        } else {
          state.kickNum++;
          state.phase = 'aim';
          state.banner = '';
        }
      }
    }
  }

  function drawPenalty() {
    ctx.clearRect(0, 0, 560, 380);
    // Sky & Aurobindo campus pitch background
    const gSky = ctx.createLinearGradient(0, 0, 0, 215);
    gSky.addColorStop(0, '#6aa9d9');
    gSky.addColorStop(1, '#cde0e8');
    ctx.fillStyle = gSky;
    ctx.fillRect(0, 0, 560, 215);
    ctx.fillStyle = '#5e8c3d';
    ctx.fillRect(0, 215, 560, 165);
    // Goal box line
    ctx.strokeStyle = '#efeadd';
    ctx.lineWidth = 3;
    ctx.strokeRect(70, 215, 420, 95);

    // Goal net & frame (x: 105..455, y: 72..215)
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(105, 72, 350, 143);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let x = 120; x < 455; x += 20) {
      ctx.beginPath(); ctx.moveTo(x, 72); ctx.lineTo(x, 215); ctx.stroke();
    }
    for (let y = 88; y < 215; y += 20) {
      ctx.beginPath(); ctx.moveTo(105, y); ctx.lineTo(455, y); ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(105, 215); ctx.lineTo(105, 72); ctx.lineTo(455, 72); ctx.lineTo(455, 215);
    ctx.stroke();

    // Animated Goalkeeper
    ctx.fillStyle = '#d49828';
    ctx.fillRect(state.gkX - 18, 134, 36, 48);
    ctx.fillStyle = '#22262b';
    ctx.fillRect(state.gkX - 15, 182, 12, 32);
    ctx.fillRect(state.gkX + 3, 182, 12, 32);
    ctx.fillStyle = '#c48a5b';
    ctx.beginPath(); ctx.arc(state.gkX, 120, 12, 0, Math.PI * 2); ctx.fill();

    // Aim Reticle
    if (state.phase === 'aim') {
      ctx.strokeStyle = '#ffd159';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(state.aimX, state.aimY, 15, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(state.aimX - 20, state.aimY); ctx.lineTo(state.aimX + 20, state.aimY);
      ctx.moveTo(state.aimX, state.aimY - 20); ctx.lineTo(state.aimX, state.aimY + 20);
      ctx.stroke();
    }

    // Football
    const t = state.phase === 'aim' ? 0 : state.ballT;
    const bx = 280 + (state.shotX - 280) * t;
    const by = 328 + (state.shotY - 328) * t - Math.sin(t * Math.PI) * 34;
    const br = 15 - t * 6.5;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle = '#f8f6f0';
    ctx.fill();
    ctx.strokeStyle = '#24272b';
    ctx.lineWidth = 2;
    ctx.stroke();

    scoreEl.textContent = `Kick ${state.kickNum}/${state.totalKicks}  ·  Goals: ${state.goals}`;

    if (state.banner && state.phase === 'result') {
      ctx.fillStyle = 'rgba(20, 16, 13, 0.75)';
      ctx.fillRect(140, 265, 280, 42);
      ctx.fillStyle = '#ffd66b';
      ctx.textAlign = 'center';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText(state.banner, 280, 292);
    }

    if (state.phase === 'done') {
      ctx.fillStyle = 'rgba(18, 15, 12, 0.8)';
      ctx.fillRect(110, 135, 340, 110);
      ctx.strokeStyle = '#e09f3e';
      ctx.lineWidth = 2;
      ctx.strokeRect(110, 135, 340, 110);
      ctx.fillStyle = '#f8f0df';
      ctx.textAlign = 'center';
      ctx.font = 'bold 23px system-ui, sans-serif';
      ctx.fillText(`Shootout Complete: ${state.goals} / ${state.totalKicks}`, 280, 182);
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillStyle = '#d8cbb8';
      ctx.fillText('Click Play Again or press Esc to return to pitch', 280, 216);
    }
  }

  // -------------------------------------------------------------------------
  // SHARED LOOP & POINTER / KEYBOARD INPUTS
  // -------------------------------------------------------------------------
  function tick(now) {
    if (!activeGame) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    if (activeGame === 'tt') {
      stepTableTennis(dt);
      drawTableTennis();
    } else if (activeGame === 'carrom') {
      stepCarrom(dt);
      drawCarrom();
    } else if (activeGame === 'penalty') {
      stepPenalty(dt);
      drawPenalty();
    }
    rafId = requestAnimationFrame(tick);
  }

  function launchGame(kind) {
    stopLoop();
    activeGame = kind;
    if (kind === 'tt') initTableTennis();
    else if (kind === 'carrom') initCarrom();
    else if (kind === 'penalty') initPenalty();

    modal?.classList.add('open');
    lastTs = performance.now();
    if (kind === 'tt') drawTableTennis();
    else if (kind === 'carrom') drawCarrom();
    else if (kind === 'penalty') drawPenalty();
    rafId = requestAnimationFrame(tick);
    return true;
  }

  function toCanvasXY(ev) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - r.left) / Math.max(1, r.width)) * canvas.width,
      y: ((ev.clientY - r.top) / Math.max(1, r.height)) * canvas.height,
    };
  }

  canvas?.addEventListener('pointerdown', (e) => {
    if (!activeGame || !state) return;
    const { x, y } = toCanvasXY(e);
    if (activeGame === 'tt') {
      state.px = Math.max(72 + state.pw * 0.5, Math.min(488 - state.pw * 0.5, x));
    } else if (activeGame === 'carrom' && state.phase === 'aim' && state.turn === 'player') {
      if (Math.hypot(x - state.striker.x, y - state.striker.y) < 38) {
        state.aiming = true;
        state.pullX = x;
        state.pullY = y;
      } else if (y > 350) {
        state.striker.x = Math.max(110, Math.min(370, x));
      } else {
        state.aiming = true;
        state.pullX = state.striker.x - (x - state.striker.x) * 0.55;
        state.pullY = state.striker.y - (y - state.striker.y) * 0.55;
      }
    } else if (activeGame === 'penalty' && state.phase === 'aim') {
      state.aimX = x;
      state.aimY = y;
      shootPenalty();
    }
  });

  canvas?.addEventListener('pointermove', (e) => {
    if (!activeGame || !state) return;
    const { x, y } = toCanvasXY(e);
    if (activeGame === 'tt') {
      state.px = Math.max(72 + state.pw * 0.5, Math.min(488 - state.pw * 0.5, x));
    } else if (activeGame === 'carrom' && state.aiming && state.phase === 'aim') {
      state.pullX = x;
      state.pullY = y;
    } else if (activeGame === 'penalty' && state.phase === 'aim') {
      state.aimX = x;
      state.aimY = y;
    }
  });

  window.addEventListener('pointerup', () => {
    if (activeGame === 'carrom' && state?.aiming && state.phase === 'aim') {
      const dx = state.striker.x - state.pullX;
      const dy = state.striker.y - state.pullY;
      const len = Math.hypot(dx, dy);
      if (len >= 12) {
        const power = Math.min(130, len) * 6.8;
        shootStriker((dx / len) * power, (dy / len) * power);
      } else {
        state.aiming = false;
      }
    }
  });

  window.addEventListener('keydown', (e) => {
    if (!activeGame) return;
    heldKeys.add(e.code);
    if (e.code === 'Escape' && !e.repeat) {
      e.stopImmediatePropagation();
      close();
    } else if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      if (activeGame === 'penalty') shootPenalty();
      else if (activeGame === 'carrom' && state?.phase === 'aim' && state.turn === 'player') {
        const alive = state.coins.filter((c) => c.alive);
        const tgt = alive[0] || { x: 240, y: 240 };
        const dx = tgt.x - state.striker.x;
        const dy = tgt.y - state.striker.y;
        const l = Math.hypot(dx, dy) || 1;
        shootStriker((dx / l) * 680, (dy / l) * 680);
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    heldKeys.delete(e.code);
  });

  closeBtn?.addEventListener('click', () => close());
  restartBtn?.addEventListener('click', () => {
    if (activeGame) launchGame(activeGame);
  });
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });

  return {
    openTableTennis: () => launchGame('tt'),
    openCarrom: () => launchGame('carrom'),
    openPenaltyShootout: () => launchGame('penalty'),
    close,
    isOpen: () => !!activeGame,
    getActiveGame: () => activeGame,
  };
}
