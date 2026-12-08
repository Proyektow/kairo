const POOL_SIZE = 24;

function randBetween(min, max) {
  return min + Math.random() * (max - min);
}

export function createSceneParticles(canvasEl) {
  if (!canvasEl || typeof canvasEl.getContext !== 'function') {
    return {
      configure: () => {},
      burstEmbers: () => {},
      destroy: () => {},
    };
  }

  const ctx = canvasEl.getContext('2d');
  const pool = Array.from({ length: POOL_SIZE }, () => ({
    x: Math.random(),
    y: Math.random(),
    vx: 0,
    vy: 0,
    size: 2,
    alpha: 0.5,
    phase: Math.random() * Math.PI * 2,
    spin: Math.random() * Math.PI * 2,
    spinSpeed: 0,
    hue: 0,
  }));

  let width = 360;
  let height = 200;
  let scene = 'botany';
  let variant = 'bonsai';
  let targetSpeed = 0.45;
  let currentSpeed = 0.45;
  let visible = false;
  let rafId = null;
  let lastTime = 0;
  let boostEnergy = 0;
  let shootingStarTimer = 2.5;
  let shootingStar = null;

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resize() {
    if (!canvasEl) return;
    const rect = canvasEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const nextW = Math.round(rect.width * dpr);
    const nextH = Math.round(rect.height * dpr);
    if (canvasEl.width !== nextW || canvasEl.height !== nextH) {
      canvasEl.width = nextW;
      canvasEl.height = nextH;
    }
    width = rect.width;
    height = rect.height;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function resetParticle(p, initialSpread = false) {
    p.phase = Math.random() * Math.PI * 2;
    p.spin = Math.random() * Math.PI * 2;

    if (scene === 'rpg') {
      p.x = randBetween(0.06, 0.94);
      p.y = initialSpread ? randBetween(0.05, 0.98) : randBetween(0.88, 1.05);
      p.vx = randBetween(-0.015, 0.015);
      p.vy = -randBetween(0.04, 0.11);
      p.size = randBetween(1.6, 3.8);
      p.alpha = randBetween(0.45, 0.9);
      p.hue = Math.random() < 0.72 ? 1 : 2; // 1 = ember orange/gold, 2 = arcane cyan
      p.spinSpeed = 0;
    } else if (scene === 'companion') {
      // Cozy motes clustered gently toward right lamp halo
      p.x = randBetween(0.18, 0.96);
      p.y = initialSpread ? randBetween(0.08, 0.88) : randBetween(0.7, 0.92);
      p.vx = randBetween(-0.012, 0.012);
      p.vy = -randBetween(0.012, 0.032);
      p.size = randBetween(1.4, 3.2);
      p.alpha = randBetween(0.28, 0.68);
      p.hue = 1;
      p.spinSpeed = 0;
    } else if (scene === 'expedition') {
      if (variant === 'kyoto') {
        p.x = initialSpread ? randBetween(0.02, 0.98) : randBetween(-0.05, 0.85);
        p.y = initialSpread ? randBetween(0.02, 0.92) : randBetween(-0.08, 0.05);
        p.vx = randBetween(0.025, 0.055);
        p.vy = randBetween(0.03, 0.065);
        p.size = randBetween(2.6, 4.8);
        p.alpha = randBetween(0.5, 0.85);
        p.spinSpeed = randBetween(-1.6, 1.6);
      } else if (variant === 'alpine') {
        p.x = randBetween(0.02, 0.98);
        p.y = initialSpread ? randBetween(0.02, 0.94) : -0.05;
        p.vx = randBetween(-0.018, 0.022);
        p.vy = randBetween(0.035, 0.08);
        p.size = randBetween(1.3, 3.0);
        p.alpha = randBetween(0.42, 0.85);
        p.spinSpeed = 0;
      } else {
        p.x = initialSpread ? randBetween(0.02, 0.98) : -0.04;
        p.y = randBetween(0.06, 0.78);
        p.vx = randBetween(0.018, 0.042);
        p.vy = randBetween(-0.008, 0.012);
        p.size = randBetween(1.2, 2.7);
        p.alpha = randBetween(0.35, 0.8);
        p.spinSpeed = 0;
      }
    } else {
      // Botany
      if (variant === 'sakura') {
        p.x = initialSpread ? randBetween(0.05, 0.95) : randBetween(-0.05, 0.75);
        p.y = initialSpread ? randBetween(0.05, 0.92) : -0.05;
        p.vx = randBetween(0.02, 0.048);
        p.vy = randBetween(0.028, 0.058);
        p.size = randBetween(2.8, 5.2);
        p.alpha = randBetween(0.55, 0.9);
        p.spinSpeed = randBetween(-1.8, 1.8);
      } else {
        // Golden sunlit pollen motes
        p.x = randBetween(0.08, 0.92);
        p.y = initialSpread ? randBetween(0.08, 0.92) : randBetween(0.75, 0.95);
        p.vx = randBetween(-0.012, 0.015);
        p.vy = -randBetween(0.012, 0.032);
        p.size = randBetween(1.5, 3.3);
        p.alpha = randBetween(0.35, 0.78);
        p.spinSpeed = 0;
      }
    }
  }

  function resetAll() {
    for (let i = 0; i < POOL_SIZE; i += 1) {
      resetParticle(pool[i], true);
    }
  }

  function drawParticle(p, tNow) {
    const px = p.x * width;
    const py = p.y * height;
    const twinkle = 0.76 + 0.24 * Math.sin(tNow * 2.2 + p.phase);
    const alpha = Math.max(0.08, Math.min(1, p.alpha * twinkle));

    if ((scene === 'botany' && variant === 'sakura') || (scene === 'expedition' && variant === 'kyoto')) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(p.spin);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 0.7);
      ctx.quadraticCurveTo(p.size * 0.8, -p.size * 0.4, 0, p.size * 0.8);
      ctx.quadraticCurveTo(-p.size * 0.8, -p.size * 0.4, 0, -p.size * 0.7);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (scene === 'rpg') {
      const color = p.hue === 1 ? `rgba(251, 146, 60, ${alpha})` : `rgba(56, 189, 248, ${alpha})`;
      ctx.fillStyle = p.hue === 1 ? `rgba(251, 146, 60, ${alpha * 0.26})` : `rgba(56, 189, 248, ${alpha * 0.26})`;
      ctx.beginPath();
      ctx.arc(px, py, p.size * 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, py, p.size * 0.72, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    let core = `rgba(253, 224, 71, ${alpha})`;
    let halo = `rgba(253, 224, 71, ${alpha * 0.24})`;
    if (scene === 'expedition' && variant === 'alpine') {
      core = `rgba(248, 250, 252, ${alpha})`;
      halo = `rgba(186, 230, 253, ${alpha * 0.28})`;
    } else if (scene === 'expedition' && variant === 'lunar') {
      core = `rgba(224, 242, 254, ${alpha})`;
      halo = `rgba(56, 189, 248, ${alpha * 0.25})`;
    } else if (scene === 'companion') {
      core = `rgba(253, 230, 138, ${alpha})`;
      halo = `rgba(245, 158, 11, ${alpha * 0.24})`;
    }

    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(px, py, p.size * 2.0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(px, py, p.size * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  function step(ts) {
    if (!visible || document.visibilityState === 'hidden') {
      rafId = null;
      return;
    }

    if (!lastTime) lastTime = ts;
    const rawDt = (ts - lastTime) / 1000;
    const dt = Math.min(0.08, Math.max(0.001, rawDt));
    lastTime = ts;

    resize();
    if (width <= 0 || height <= 0) {
      rafId = requestAnimationFrame(step);
      return;
    }

    // Smooth deceleration on break & gentle re-acceleration on resume
    currentSpeed += (targetSpeed - currentSpeed) * 0.045;
    if (boostEnergy > 0) {
      boostEnergy = Math.max(0, boostEnergy - dt * 1.4);
    }

    const effSpeed = currentSpeed + boostEnergy * 1.1;
    ctx.clearRect(0, 0, width, height);

    const tNow = ts / 1000;
    const count = scene === 'companion' ? 18 : POOL_SIZE;
    for (let i = 0; i < count; i += 1) {
      const p = pool[i];
      const sway = Math.sin(tNow * 1.3 + p.phase) * 0.012;
      p.x += (p.vx + sway) * dt * effSpeed;
      p.y += p.vy * dt * effSpeed;
      p.spin += p.spinSpeed * dt * effSpeed;

      if (p.x < -0.1 || p.x > 1.1 || p.y < -0.12 || p.y > 1.12) {
        resetParticle(p, false);
      }
      drawParticle(p, tNow);
    }

    // Occasional subtle shooting star in Expedition desert/lunar
    if (scene === 'expedition' && (variant === 'desert' || variant === 'lunar')) {
      shootingStarTimer -= dt * effSpeed;
      if (shootingStarTimer <= 0 && !shootingStar) {
        shootingStar = {
          x: randBetween(0.15, 0.55),
          y: randBetween(0.08, 0.28),
          life: 0,
          maxLife: 0.75,
        };
        shootingStarTimer = randBetween(4.0, 8.5);
      }
      if (shootingStar) {
        shootingStar.life += dt;
        const k = shootingStar.life / shootingStar.maxLife;
        if (k >= 1) {
          shootingStar = null;
        } else {
          const sx = (shootingStar.x + k * 0.24) * width;
          const sy = (shootingStar.y + k * 0.14) * height;
          const a = Math.sin(k * Math.PI) * 0.85;
          ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - 24, sy - 14);
          ctx.stroke();
        }
      }
    } else {
      shootingStar = null;
    }

    if (!prefersReducedMotion) {
      rafId = requestAnimationFrame(step);
    } else {
      rafId = null;
    }
  }

  function startLoop() {
    if (!visible || document.visibilityState === 'hidden') return;
    if (rafId === null) {
      lastTime = 0;
      rafId = requestAnimationFrame(step);
    }
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function onVisibilityChange() {
    if (document.visibilityState === 'visible' && visible) {
      startLoop();
    } else {
      stopLoop();
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  function configure({ scene: nextScene, variant: nextVariant, motion, visible: nextVisible }) {
    const modeChanged = nextScene !== scene || nextVariant !== variant;
    scene = nextScene || 'botany';
    variant = nextVariant || 'bonsai';
    targetSpeed = motion === 'running' ? 1.0 : motion === 'break' ? 0.2 : 0.45;
    visible = Boolean(nextVisible);

    if (modeChanged) {
      resetAll();
    }

    if (visible) {
      resize();
      startLoop();
    } else {
      stopLoop();
      ctx.clearRect(0, 0, width, height);
    }
  }

  function burstEmbers() {
    boostEnergy = 1.0;
  }

  function destroy() {
    stopLoop();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  }

  resetAll();
  return { configure, burstEmbers, destroy };
}
