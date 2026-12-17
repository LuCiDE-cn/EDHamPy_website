"use strict";

// A plane of three-coordinated lattice sites with a drifting cyclotron orbit.
(() => {
  const canvas = document.getElementById("honeycomb");
  const filmGate = document.getElementById("film-gate");
  const context = canvas?.getContext("2d");
  if (!context) return;

  const background = document.createElement("canvas");
  const grid = background.getContext("2d");
  const root = document.documentElement;
  const toggle = document.getElementById("scene-toggle");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const spacing = Math.sqrt(3);
  const turn = 2 * Math.PI;
  const period = 1.65;
  const trailTime = 2.75 * period;
  let width, height, nearScale, perspective, pixelRatio;
  let electronColor, surroundColor;
  let previousBounds = null;
  let visible = false;
  let paused = motion.matches;
  let rebuild = true;
  let pending = 0;
  let lastFrame = null;
  let legs = [];
  let legIndex = 0;
  let legTime = 0;
  let orbitTime = 0;
  let historyAvailable = 0;

  function project(x, z) {
    const scale = 1 / (1 + z * perspective);
    return [width / 2 + x * nearScale * scale, height * scale];
  }

  function buildRoute() {
    const speed = 0.65 * nearScale;
    const side = Math.ceil(nearScale * 1.05 + 36);
    const top = -Math.ceil(nearScale * 0.25 + 12);
    const bottom = height + Math.ceil(nearScale * 0.68 + 32);
    const near = height * 0.75;
    const far = height * 0.38;
    // Each side passes through 85% of the width in front and 77% in back,
    // or their mirror images on the left. Extend the lines past the frame.
    const rightX = y => width * (0.77 + 0.08 * (y - far) / (near - far));
    const segments = [
      [-side, near, width + side, near],
      [rightX(bottom), bottom, rightX(top), top],
      [width + side, far, -side, far],
      [width - rightX(top), top, width - rightX(bottom), bottom],
    ];
    const fraction = legs.length ? legTime / legs[legIndex].duration : null;
    legs = segments.map(([x, y, endX, endY]) => {
      const dx = endX - x, dy = endY - y;
      const duration = Math.hypot(dx, dy) / speed;
      return {x, y, vx: dx / duration, vy: dy / duration, duration};
    });
    if (fraction !== null) {
      legTime = fraction * legs[legIndex].duration;
    } else {
      const initialX = paused ? width * (width <= 740 ? 0.52 : 0.39) : -32;
      legTime = (side + initialX) / speed;
      // At phase ¾ the electron is moving right as it clears the left edge.
      orbitTime = paused ? legTime : period * 0.75;
      historyAvailable = paused ? trailTime : 0;
    }
  }

  function buildGrid() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    pixelRatio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2400000 / (width * height)));
    canvas.width = background.width = Math.round(width * pixelRatio);
    canvas.height = background.height = Math.round(height * pixelRatio);
    grid.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    nearScale = Math.min(96, Math.max(39, width * 0.058));
    perspective = Math.min(0.50, nearScale * 0.7 / height);
    buildRoute();
    const dark = root.dataset.theme === "dark";
    const graphite = dark ? "191,193,196" : "76,78,82";
    const ink = grid.createLinearGradient(0, 0, 0, height);
    for (const [distance, alpha] of [[0.13, 0], [0.28, 0.13], [0.54, 0.30], [1, 0.47]]) {
      ink.addColorStop(distance, `rgba(${graphite},${alpha})`);
    }
    const bonds = new Path2D();
    const sites = new Path2D();
    const lastRow = Math.ceil((1 / 0.13 - 1) / (1.5 * perspective)) + 1;
    for (let row = 0; row <= lastRow; row++) {
      const z = row * 1.5;
      const scale = 1 / (1 + (z + 1) * perspective);
      const limit = Math.ceil(width / (2 * nearScale * scale * spacing)) + 2;
      for (let column = -limit; column <= limit; column++) {
        const x = spacing * (column + 0.5 * (row & 1));
        const top = project(x, z + 1);
        const bottom = project(x, z - 1);
        // Drawing only the right half of each hexagon emits every bond once.
        bonds.moveTo(...top);
        bonds.lineTo(...project(x + spacing / 2, z + 0.5));
        bonds.lineTo(...project(x + spacing / 2, z - 0.5));
        bonds.lineTo(...bottom);
        for (const [px, py] of [top, bottom]) {
          const r = Math.min(2.4, Math.max(0.5, 2.2 * py / height));
          sites.moveTo(px + r, py);
          sites.arc(px, py, r, 0, turn);
        }
      }
    }
    grid.strokeStyle = ink;
    grid.fillStyle = ink;
    grid.lineWidth = 1;
    grid.stroke(bonds);
    grid.fill(sites);
    electronColor = getComputedStyle(root).getPropertyValue("--accent").trim() || "#b42828";
    surroundColor = dark ? "#141416" : "#ffffff";
    previousBounds = null;
    rebuild = false;
  }

  function advance(delta) {
    legTime += delta;
    orbitTime = (orbitTime + delta) % period;
    historyAvailable = Math.min(trailTime, historyAvailable + delta);
    while (legTime >= legs[legIndex].duration) {
      legTime -= legs[legIndex].duration;
      legIndex = (legIndex + 1) % legs.length;
    }
  }

  function orbitPoint(leg, age) {
    const t = legTime - age;
    const cx = leg.x + leg.vx * t, cy = leg.y + leg.vy * t;
    const phase = (orbitTime - age) * turn / period;
    // Project a unit circle in the local lattice plane. Bound its viewing
    // depth to keep remote turns legible and the horizon crossing regular.
    const depth = Math.min(0.85, Math.max(0.52, cy / height));
    const z = Math.sin(phase);
    const scale = depth / (1 + perspective * depth * z);
    const dx = nearScale * scale * Math.cos(phase);
    const dy = -height * perspective * depth * scale * z;
    const shear = Math.min(0.4, Math.max(-0.4, 0.8 * (cx / width - 0.5)));
    return [cx + dx + shear * dy, cy + dy];
  }

  function drawOrbit() {
    const mobile = width <= 740;
    const leg = legs[legIndex];
    const history = Math.min(historyAvailable, legTime);
    const steps = 132;
    const points = [];
    for (let i = 0; i <= steps; i++) points.push(orbitPoint(leg, history * (1 - i / steps)));

    const head = points[steps];
    const headSize = mobile ? 5 : 6.4;
    const margin = headSize + 4;
    const labelX = head[0] + headSize + 4;
    const labelY = head[1] - 5;
    const xs = points.map(p => p[0]);
    const ys = points.map(p => p[1]);
    const bounds = [
      Math.max(0, Math.floor((Math.min(...xs) - margin) * pixelRatio)),
      Math.max(0, Math.floor((Math.min(...ys, labelY - 18) - margin) * pixelRatio)),
      Math.min(canvas.width, Math.ceil((Math.max(...xs, labelX + 22) + margin) * pixelRatio)),
      Math.min(canvas.height, Math.ceil((Math.max(...ys) + margin) * pixelRatio)),
    ];
    // Restore just the previous orbit's pixels. The cached high-DPI lattice
    // remains untouched over the rest of the canvas between frames.
    context.setTransform(1, 0, 0, 1, 0, 0);
    if (previousBounds) {
      const [left, top, right, bottom] = previousBounds;
      if (right > left && bottom > top) {
        context.clearRect(left, top, right - left, bottom - top);
        context.drawImage(background, left, top, right - left, bottom - top,
          left, top, right - left, bottom - top);
      }
    } else {
      context.drawImage(background, 0, 0);
    }
    previousBounds = bounds;
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.strokeStyle = electronColor;
    context.lineJoin = "round";
    context.lineCap = "round";
    context.lineWidth = mobile ? 1.65 : 2;
    // A continuous, sampled trajectory. Twelve alpha bands distinguish the
    // newest pass at crossings without dropping the oldest of the 2¾ turns.
    // Let the outgoing trace disappear while the head is beyond the edge.
    // The incoming leg then grows its own trail from an empty path.
    const departure = Math.min(1, (leg.duration - legTime) / 0.75);
    for (let start = 0; start < steps; start += 11) {
      const age = history * (1 - (start + 11) / steps);
      context.globalAlpha = departure * (1 - 0.58 * age / trailTime);
      context.beginPath();
      context.moveTo(...points[start]);
      for (let j = start + 1; j <= start + 11; j++) context.lineTo(...points[j]);
      context.stroke();
    }
    context.globalAlpha = 1;
    context.fillStyle = electronColor;
    context.strokeStyle = surroundColor;
    context.lineWidth = 1.4;
    context.beginPath();
    context.arc(...head, headSize, 0, turn);
    context.fill();
    context.stroke();
    context.strokeStyle = "#fff";
    context.beginPath();
    context.moveTo(head[0] - headSize * 0.43, head[1]);
    context.lineTo(head[0] + headSize * 0.43, head[1]);
    context.stroke();
    context.font = "italic 600 15px 'STIX Two Text', 'Times New Roman', serif";
    context.lineWidth = 3;
    context.strokeStyle = surroundColor;
    context.strokeText("e⁻", labelX, labelY);
    context.fillText("e⁻", labelX, labelY);
    if (!canvas.dataset.ready) canvas.dataset.ready = "true";
  }

  function onScreen() {
    return visible && !document.hidden && !filmGate?.open;
  }

  function queueRender() {
    if (!pending && onScreen()) pending = requestAnimationFrame(render);
  }

  function render(now) {
    pending = 0;
    if (!onScreen()) return;
    if (rebuild) buildGrid();
    if (!width || !height) return;
    if (!paused && lastFrame !== null) {
      // Cap paint frequency on high-refresh displays without changing speed.
      const delta = now - lastFrame;
      if (delta < 1000 / 65) {
        queueRender();
        return;
      }
      advance(delta / 1000);
    }
    lastFrame = now;
    drawOrbit();
    if (!paused) queueRender();
  }

  function sync() {
    cancelAnimationFrame(pending);
    pending = 0;
    lastFrame = null;
    root.classList.toggle("scene-paused", paused || !onScreen());
    if (toggle) {
      toggle.dataset.paused = String(paused);
      toggle.title = paused ? toggle.dataset.play : toggle.dataset.pause;
      toggle.setAttribute("aria-label", toggle.title);
      toggle.hidden = false;
    }
    queueRender();
  }

  function invalidate() {
    rebuild = true;
    sync();
  }

  toggle?.addEventListener("click", () => { paused = !paused; sync(); });
  motion.addEventListener("change", () => { paused = motion.matches; sync(); });
  new MutationObserver(invalidate).observe(root, {attributes: true, attributeFilter: ["data-theme"]});
  if (filmGate) new MutationObserver(sync).observe(filmGate, {attributes: true, attributeFilter: ["open"]});
  new ResizeObserver(invalidate).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
  document.addEventListener("visibilitychange", sync);
  sync();
})();
