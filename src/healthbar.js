/* Shared HP presentation. Combat state changes immediately; only the display eases. */
(function (root) {
  'use strict';
  const states = new WeakMap();
  const clamp = n => Math.max(0, Math.min(1, n));
  function color(ratio) {
    const red = [235, 73, 83], orange = [245, 158, 66], green = [81, 211, 139];
    const a = ratio <= 0.5 ? red : orange, b = ratio <= 0.5 ? orange : green;
    const t = clamp(ratio <= 0.5 ? (ratio - 0.2) / 0.3 : (ratio - 0.5) / 0.5);
    return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')';
  }
  function update(fill, hp, maxHp, opts = {}) {
    if (!fill) return;
    const track = fill.parentElement, max = Math.max(1, maxHp), target = Math.max(0, Math.min(max, hp));
    let s = states.get(fill);
    if (!s) {
      const trail = document.createElement('span');
      trail.className = 'hpTrail'; trail.setAttribute('aria-hidden', 'true');
      track.insertBefore(trail, fill); track.classList.add('hpTrack'); fill.classList.add('hpFront');
      track.setAttribute('role', 'progressbar'); track.setAttribute('aria-valuemin', '0');
      s = { value: target, ratio: target / max, trail: target / max, target, max, trailEl: trail, frame: null };
      states.set(fill, s);
    }
    s.opts = opts;
    const paint = () => {
      fill.style.width = (s.ratio * 100) + '%';
      fill.style.background = color(s.ratio);
      s.trailEl.style.width = (Math.max(s.ratio, s.trail) * 100) + '%';
      s.trailEl.style.opacity = s.trail > s.ratio + 0.001 ? '0.85' : '0';
      if (s.opts.label) s.opts.label.textContent = s.opts.format
        ? s.opts.format(Math.round(s.value), s.max) : `${Math.round(s.value)}/${s.max}`;
    };
    track.setAttribute('aria-label', opts.name || 'HP');
    track.setAttribute('aria-valuemax', String(max));
    track.setAttribute('aria-valuenow', String(target));
    if (s.target === target && s.max === max) { paint(); return; }
    const hurt = target < s.target, healed = target > s.target;
    s.target = target; s.max = max;
    if (s.frame !== null) cancelAnimationFrame(s.frame);
    const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fx = opts.shakeTarget || track;
    fx.classList.remove('hpHit', 'hpHealing');
    if (!reduced && (hurt && opts.shake !== false || healed)) {
      void fx.offsetWidth;
      fx.classList.add(hurt ? 'hpHit' : 'hpHealing');
    }
    if (reduced || opts.animate === false) {
      s.value = target; s.ratio = s.trail = target / max; s.frame = null; paint(); return;
    }
    const start = performance.now(), from = s.value, fromRatio = s.ratio, fromTrail = s.trail;
    const duration = healed ? 850 : 480, trailDuration = hurt ? 1000 : duration;
    const ease = t => 1 - Math.pow(1 - clamp(t), 3);
    const tick = now => {
      if (!fill.isConnected) { s.frame = null; return; }
      const elapsed = now - start, t = ease(elapsed / duration);
      s.value = from + (target - from) * t;
      s.ratio = fromRatio + (target / max - fromRatio) * t;
      s.trail = fromTrail + (target / max - fromTrail) * ease((elapsed - (hurt ? 180 : 0)) / trailDuration);
      paint();
      if (elapsed < trailDuration + (hurt ? 180 : 0)) s.frame = requestAnimationFrame(tick);
      else { s.frame = null; fx.classList.remove('hpHit', 'hpHealing'); }
    };
    s.frame = requestAnimationFrame(tick);
  }
  root.HealthBars = { update };
})(typeof window !== 'undefined' ? window : globalThis);
