// Patch cables, drawn like the zine desk's (zine/mock/cables.js) but without its rope physics: Knucklebones runs its
// dice into chargen's left side and chargen runs the sheet out of its right side into Doom. The two are mirror
// images at the cabinet: each leaves the left of its unit's foot and enters the cabinet side at the same height.
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const desk = document.querySelector(".desk");
  const cab = document.querySelector(".cabinet");
  const kb = document.querySelector("#kb");
  const sm = document.querySelector("#sm");
  if (!desk || !cab || !kb || !sm) return;
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "cables");
  svg.setAttribute("aria-hidden", "true");
  desk.prepend(svg);

  const box = (el) => {
    const r = el.getBoundingClientRect(), d = desk.getBoundingClientRect();
    return { l: r.left - d.left, t: r.top - d.top, r: r.right - d.left, b: r.bottom - d.top, w: r.width, h: r.height };
  };
  const shade = (hex, k) => {
    const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
    return `rgb(${f(n >> 16)} ${f((n >> 8) & 255)} ${f(n & 255)})`;
  };
  const boot = (x, y, ang, col) =>
    `<g transform="translate(${x} ${y}) rotate(${ang})">
      <rect x="-9" y="2" width="18" height="32" rx="5" fill="rgb(0 0 0 / .45)" transform="translate(3 6)" style="filter: blur(3px)"/>
      <rect x="-7" y="-1" width="14" height="7" fill="url(#steel)"/>
      <path d="M-5 -1V6M-2.5 -1V6M0 -1V6M2.5 -1V6M5 -1V6" stroke="rgb(0 0 0 / .35)" stroke-width=".8"/>
      <rect x="-8.5" y="6" width="17" height="21" rx="3.5" fill="url(#rubber)" stroke="#000" stroke-width=".8"/>
      <rect x="-8.5" y="22" width="17" height="2.5" fill="${col}" opacity=".9"/>
      <path d="M-7 27 L-5.8 34 H5.8 L7 27 Z" fill="url(#rubber)" stroke="#000" stroke-width=".8"/>
      <path d="M-6.6 30.5H6.6" stroke="rgb(255 255 255 / .07)" stroke-width="1.2"/>
      <path d="M-6.6 31.5H6.6" stroke="rgb(0 0 0 / .5)" stroke-width="1"/>
    </g>`;
  const cable = (d, col) =>
    `<path d="${d}" fill="none" stroke="rgb(0 0 0 / .5)" stroke-width="16" stroke-linecap="round" transform="translate(5 11)" style="filter: blur(5px)"/>
     <path d="${d}" fill="none" stroke="#030303" stroke-width="14" stroke-linecap="round"/>
     <path d="${d}" fill="none" stroke="${col > "#c" ? shade(col, 1) : "#1f1e1c"}" stroke-width="11.5" stroke-linecap="round"/>
     ${col > "#c"
       ? `<path d="${d}" fill="none" stroke="${shade(col, 1.08)}" stroke-width="6" stroke-linecap="round" transform="translate(-1 -1.5)" style="filter: blur(1.5px)"/>
          <path d="${d}" fill="none" stroke="rgb(255 255 255 / .3)" stroke-width="1.6" stroke-linecap="round" transform="translate(-2 -3)"/>`
       : `<path d="${d}" fill="none" stroke="#3b3a37" stroke-width="8" stroke-linecap="round" transform="translate(-.5 -1.5)" style="filter: blur(2.2px)"/>
          <path d="${d}" fill="none" stroke="rgb(255 250 240 / .09)" stroke-width="3.5" stroke-linecap="round" transform="translate(-1.5 -2.5)" style="filter: blur(1.2px)"/>`}`;

  // a zip tie cinched round the cable through two holes of the pegboard, either side of it: the strap across the
  // front of the cable, the square head beside it and the snipped tail
  const tie = (x, y, across) => {
    const [w, h] = across ? [6, 24] : [24, 6];
    // the head sits on the strap just past the cable's edge, the snipped tail sticking out of it along the strap
    const head = across ? `<path d="M${x} ${y - 13}v-5" stroke="#1a1a1a" stroke-width="3" stroke-linecap="round"/><rect x="${x - 4.5}" y="${y - 15}" width="9" height="7" rx="1.2" fill="#141414" stroke="#000" stroke-width=".8"/>`
      : `<path d="M${x - 13} ${y}h-5" stroke="#1a1a1a" stroke-width="3" stroke-linecap="round"/><rect x="${x - 15}" y="${y - 4.5}" width="7" height="9" rx="1.2" fill="#141414" stroke="#000" stroke-width=".8"/>`;
    return `<rect x="${x - w / 2 + 1.5}" y="${y - h / 2 + 2.5}" width="${w}" height="${h}" rx="2" fill="rgb(0 0 0 / .5)" style="filter: blur(1.5px)"/>
      <rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="2" fill="#161616" stroke="#000" stroke-width=".8"/>
      <path d="${across ? `M${x - 1} ${y - 9}v18` : `M${x - 9} ${y - 1}h18`}" stroke="rgb(255 255 255 / .14)" stroke-width="1"/>${head}`;
  };

  const draw = () => {
    if (getComputedStyle(svg).display === "none") return void (svg.innerHTML = "");
    const D = box(desk), C = box(cab), K = box(kb), S = box(sm);
    const at = desk.getBoundingClientRect();
    const peg = document.documentElement.dataset.wall === "peg";
    // on the pegboard the cables are dressed: down from the unit, one bend, level into the jack, run between the
    // rows of holes and tied to the board through them
    const line = (v, off) => Math.round((v + off) / 24) * 24 - off;
    const LEN = 34;
    let s = `<defs><linearGradient id="steel" x1="0" x2="1"><stop offset="0" stop-color="#55544f"/><stop offset=".3" stop-color="#e6e3dc"/><stop offset=".55" stop-color="#9a9790"/><stop offset="1" stop-color="#3f3e3b"/></linearGradient><linearGradient id="rubber" x1="0" x2="1"><stop offset="0" stop-color="#070707"/><stop offset=".3" stop-color="#3a3a3a"/><stop offset=".55" stop-color="#1a1a1a"/><stop offset="1" stop-color="#050505"/></linearGradient></defs>`;
    const y = peg ? line(Math.max(K.b, S.b) + 70, at.top) : Math.max(K.b, S.b) + 60;
    const runs = [
      [[K.l + 44, K.b], [C.l, y], -1, "#f0742a"],
      [[S.l + 44, S.b], [C.r, y], 1, "#262626"],
    ];
    for (const [[ux, uy], [jx, jy], side, col] of runs) {
      // side is the way the cabinet jack faces: -1 on the left, 1 on the right. the cable falls from the unit's
      // foot, swings out past it in a slack belly and comes back level into the jack, one smooth curve
      const sx = ux, sy = uy + LEN - 2, ex = jx + side * LEN, ey = jy;
      if (peg) {
        const dir = -side, R = 26;
        const d = `M${sx} ${sy}V${ey - R}Q${sx} ${ey} ${sx + dir * R} ${ey}H${ex}`;
        const hole = (v, off) => Math.round((v + off - 12) / 24) * 24 + 12 - off;
        let ties = "";
        const vy = hole((sy + ey - R) / 2, at.top);
        if (ey - R - sy > 40) ties += tie(sx, vy, false);
        const from = sx + dir * (R + 30), to = ex - dir * 30;
        const span = Math.abs(to - from);
        const n = Math.max(1, Math.floor(span / 110));
        for (let i = 0; i < n; i++) ties += tie(hole(from + ((to - from) * (i + 0.5)) / n, at.left), ey, true);
        s += cable(d, col) + ties + boot(ux, uy, 0, col) + boot(jx, jy, side * -90, col);
        continue;
      }
      const reach = Math.abs(ex - sx), bx = sx + side * 22 - side * Math.max(0, reach - 100) * .3, by = ey + 54;
      const k1 = (by - sy) * .62, kb = 62, k2 = Math.abs(ex - bx) * .45 + 24;
      const d = `M${sx} ${sy}C${sx} ${sy + k1} ${bx + side * kb} ${by} ${bx} ${by}S${ex + side * k2} ${ey} ${ex} ${ey}`;
      s += cable(d, col) + boot(ux, uy, 0, col) + boot(jx, jy, side * -90, col);
    }
    // power: the devourer's lead leaves its right side and runs behind the cabinet to the brick on the far wall; the
    // fax's drops straight from its foot into the brick's top
    const maw = document.querySelector("#maw"), fax = document.querySelector("#spool"), brick = document.querySelector("#brick");
    if (maw?.offsetParent && fax?.offsetParent && brick?.offsetParent) {
      const M = box(maw), F = box(fax), B = box(brick), R = 26;
      const snap = (v, off) => (peg ? line(v, off) : v);
      const col = (v, off) => (peg ? Math.round((v + off) / 24) * 24 - off : v);
      const my = snap(M.t + M.h / 2, at.top), by = snap(B.t + B.h / 2, at.top);
      // behind the cabinet the lead turns down out of sight, and comes out of its far side level with the brick
      const xv = C.l + 60;
      const power = `M${M.r + LEN} ${my}H${xv - R}Q${xv} ${my} ${xv} ${my + R}V${by - R}Q${xv} ${by} ${xv + R} ${by}H${B.l - LEN}`;
      s += cable(power, "#262626") + boot(M.r, my, -90, "#262626") + boot(B.l, by, 90, "#262626");
      const fx = col(F.l + F.w - 54, at.left);
      const drop = `M${fx} ${F.b + LEN - 2}V${B.t - LEN + 2}`;
      s += cable(drop, "#262626") + boot(fx, F.b, 0, "#262626") + boot(fx, B.t, 180, "#262626");
    }
    svg.setAttribute("viewBox", `0 0 ${D.w} ${D.h}`);
    svg.innerHTML = s;
  };

  let raf = 0;
  const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
  addEventListener("resize", later);
  addEventListener("chargen:wall", later);
  new ResizeObserver(later).observe(desk);
  document.fonts.ready.then(draw);
})();
