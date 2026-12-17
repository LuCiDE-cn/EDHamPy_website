"use strict";

// Eat Ham Pie's original vector composition, adapted to render at the soundtrack's media time.
function createOpeningScene(svg) {
  const biteTime = 5;
  const orbitStart = .72;
  const orbitEnd = 3.50;
  const shapeEnd = 4.56;
  const orbitRadius = 103;
  const startAngle = -.91;
  const fullTurn = 2 * Math.PI;
  const element = (id) => svg.querySelector("#" + id);

  const center = { x: 480, y: 290 };
  const patternRadius = 32;
  const sites = new Map();
  const bonds = new Map();
  const siteKey = ({x, y}) => x.toFixed(3) + "," + y.toFixed(3);
  for (let row = -6; row <= 6; row++) {
    for (let column = -7; column <= 7; column++) {
      const x = center.x + Math.sqrt(3) * patternRadius * (column + row / 2);
      const y = center.y + patternRadius + 1.5 * patternRadius * row;
      const vertices = Array.from({ length: 6 }, (_, i) => {
        const angle = Math.PI * (i / 3 - .5);
        return { x: x + patternRadius * Math.cos(angle), y: y + patternRadius * Math.sin(angle) };
      });
      for (let i = 0; i < 6; i++) {
        const start = vertices[i];
        const end = vertices[(i + 1) % 6];
        sites.set(siteKey(start), start);
        bonds.set([siteKey(start), siteKey(end)].sort().join("/"),
          "M" + start.x + " " + start.y + "L" + end.x + " " + end.y);
      }
    }
  }
  element("lattice-bonds").setAttribute("d", Array.from(bonds.values()).join(""));
  const latticeSites = element("lattice-sites");
  for (const site of sites.values()) {
    const circle = document.createElementNS(svg.namespaceURI, "circle");
    circle.setAttribute("cx", site.x);
    circle.setAttribute("cy", site.y);
    circle.setAttribute("r", "1.9");
    latticeSites.append(circle);
  }

  const mix = (from, to, fraction) => from + (to - from) * fraction;
  const clamp = (n) => Math.max(0, Math.min(1, n));
  const fraction = (t, first, last) => clamp((t - first) / (last - first));
  const smooth = (p) => p * p * (3 - 2 * p);
  const ease = (t, first, last) => smooth(fraction(t, first, last));
  const move = (from, to, progress) => ({
    x: mix(from.x, to.x, progress), y: mix(from.y, to.y, progress)
  });
  const polar = (angle, r) => ({
    x: center.x + r * Math.cos(angle), y: center.y + r * Math.sin(angle)
  });
  const wave = (angle) => 122 + 2.2 * Math.cos(angle * 19 + .3);
  const path = (points, closed = false) => points.map(({ x, y }, i) =>
    (i === 0 ? "M" : "L") + x.toFixed(2) + "," + y.toFixed(2)).join(" ") + (closed ? " Z" : "");
  const pointsOn = (sampler) => Array.from({ length: 97 }, (_, index) => sampler(index / 96));
  const orbitPoint = (progress) => polar(startAngle + progress * fullTurn, orbitRadius);
  const orbitOrigin = orbitPoint(0);
  for (const glyph of element("logo-mark").children) {
    if (glyph.localName === "use") element("pie-symbols").append(glyph.cloneNode(true));
  }
  const electronLabel = element("electron-label");
  const labelBox = electronLabel.getBBox();
  electronLabel.setAttribute("transform", "translate(" + (-labelBox.x - labelBox.width / 2)
    + " " + (-labelBox.y - labelBox.height / 2) + ")");
  const letterSlots = {
    "flux-left": { start: { x: -35, y: 0 }, end: { x: 425, y: 300 } },
    "flux-right": { start: { x: 35, y: 0 }, end: { x: 530, y: 300 } },
    "electron": { start: { x: 0, y: 0 }, end: { x: 480, y: 343 } }
  };

  const crumbs = [
    [540, 185, 18, -64, 1.0, 220], [553, 196, 57, -73, .92, -170],
    [565, 208, 83, -39, .74, 140], [581, 227, 106, -21, .75, -150],
    [576, 218, 66, 13, .96, 170], [550, 204, 45, -32, .58, -155],
    [587, 232, 92, 28, .63, 210], [535, 186, 28, -90, .53, -112],
    [569, 216, 79, 37, .69, 130]
  ];
  const layers = Object.fromEntries([
    "lattice", "orbit-guide", "motion-trace", "cf-caption", "composite", "flux-tether",
    "flux-left", "flux-right", "electron", "intact-pie", "crust", "pie-rim", "spokes", "pie-symbols",
    "logo-mark", "logo-word", "pie-action", "crust-chip", "fracture", "crumbs"
  ].map((name) => [name, element(name)]));
  const alpha = (name, value) => layers[name].setAttribute("opacity", value.toFixed(4));
  const pose = (name, { x, y }, angle = 0) =>
    layers[name].setAttribute("transform", "translate(" + x + " " + y + ") rotate(" + angle + ")");

  function renderAt(t) {
    const orbitProgress = ease(t, orbitStart, orbitEnd);
    const morph = ease(t, orbitEnd, shapeEnd);
    const bite = t >= biteTime;
    const biteAge = Math.max(0, t - biteTime);
    const showPie = bite ? 0 : 1;
    const position = orbitPoint(orbitProgress);
    const rimBlend = ease(t, orbitEnd, 4.19);
    const glyphBlend = ease(t, 4.19, shapeEnd);
    const crustPoints = pointsOn((p) => {
      const angle = startAngle + p * fullTurn;
      return polar(angle, mix(orbitRadius, wave(angle), morph));
    });
    layers.crust.setAttribute("d", path(crustPoints, true));
    const orbit = pointsOn((p) => orbitPoint(p * orbitProgress));
    layers["motion-trace"].setAttribute("d", path(orbit, orbitProgress === 1));
    alpha("motion-trace", Math.min(1, orbitProgress * 26) * (1 - rimBlend));
    alpha("orbit-guide", .58 * (1 - orbitProgress));
    alpha("cf-caption", 1 - ease(t, orbitEnd - .16, orbitEnd + .29));
    alpha("lattice", 1 - .81 * morph - .19 * ease(t, biteTime, biteTime + .57));
    const subjectScale = 1.20 - .08 * orbitProgress - .12 * morph;
    layers.composite.setAttribute("transform", "translate(" + position.x + " " + position.y
      + ") scale(" + subjectScale + ")");
    alpha("composite", 1 - glyphBlend);
    alpha("flux-tether", .55 * (1 - morph));
    for (const [name, slot] of Object.entries(letterSlots)) {
      const target = { x: slot.end.x - orbitOrigin.x, y: slot.end.y - orbitOrigin.y };
      pose(name, move(slot.start, target, morph));
    }

    const spokeLength = mix(patternRadius, orbitRadius, morph);
    const spokeEnds = [-90, 30, 150].map((degrees) => polar(Math.PI * degrees / 180, spokeLength));
    layers.spokes.setAttribute("d", spokeEnds.map((end) => path([center, end])).join(" "));
    layers.spokes.setAttribute("stroke", "var(--ink)");
    alpha("spokes", ease(t, orbitEnd + .15, 4.15) * showPie);
    alpha("pie-rim", rimBlend);
    alpha("intact-pie", showPie);
    alpha("crust", ease(t, orbitEnd, orbitEnd + .24));
    alpha("pie-symbols", glyphBlend * showPie);
    alpha("logo-mark", bite ? 1 : 0);
    const wordIn = ease(t, biteTime + .26, biteTime + .68);
    alpha("logo-word", wordIn);
    layers["logo-word"].setAttribute("transform", "translate(0 " + (7 * (1 - wordIn)) + ")");

    const rebound = bite && biteAge < .26
      ? Math.exp(-biteAge * 19) * Math.sin(30 * biteAge + 1.1) : 0;
    layers["pie-action"].setAttribute("transform",
      "translate(" + (-7.6 * rebound) + " " + (3.6 * rebound) + ") rotate("
      + (-2.45 * rebound) + " 480 290)");
    alpha("fracture", ease(t, biteTime - .105, biteTime) * (bite ? 0 : .85));
    const chip = fraction(t, biteTime, biteTime + .24);
    const detach = 1 - (1 - chip) ** 2;
    pose("crust-chip", { x: 563 + 78 * detach, y: 208 - 43 * detach + 22 * chip ** 2 }, 54 * detach);
    alpha("crust-chip", bite ? 1 - ease(t, biteTime + .115, biteTime + .24) : 0);

    alpha("crumbs", bite ? 1 - ease(t, biteTime + .21, biteTime + .58) : 0);
    const scatter = fraction(t, biteTime, biteTime + .58);
    const spread = 1 - (1 - scatter) ** 1.75;
    for (const [index, crumb] of Array.from(layers.crumbs.children).entries()) {
      const [startX, startY, velocityX, velocityY, scale, spin] = crumbs[index];
      const x = startX + velocityX * spread;
      const y = startY + velocityY * spread + 47 * scatter ** 2;
      crumb.setAttribute("fill", index === 3 || index === 5 ? "var(--accent)" : "var(--ink)");
      crumb.setAttribute("transform", "translate(" + x + " " + y + ") rotate("
        + spin * spread + ") scale(" + scale + ")");
    }
  }

  return renderAt;
}
