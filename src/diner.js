// diner.js — the 3D diner restaurant environment: checker floor, two-tone walls,
// night windows, chrome counter & stools, glowing jukebox, neon signs, pendant
// lamps, ceiling fan, booths, and the player's table with condiments.
import * as THREE from 'three';
import {
  checkerFloorTexture, woodTexture, placematTexture,
  nightSkyTexture, neonTextTexture,
} from './textures.js';

// Shared layout constants used by main.js / soup.js / game.js.
export const LAYOUT = {
  tableX: 0,
  tableZ: 0.35,
  tableTopY: 0.78,
  bowlRadius: 0.45,    // bowl rim radius
  soupRadius: 0.36,    // soup surface radius
  soupLocalY: 0.145,   // soup surface height inside the bowl group
};

// ---------------------------------------------------------------- helpers
function roundedRectShape(w, d, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + d - r);
  s.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + d);
  s.absarc(x + r, y + d - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

function menuBoardTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 384;
  const g = c.getContext('2d');
  g.fillStyle = '#20302a';
  g.fillRect(0, 0, 512, 384);
  // chalk dust
  g.globalAlpha = 0.05;
  for (let i = 0; i < 500; i++) {
    g.fillStyle = '#fff';
    g.fillRect(Math.random() * 512, Math.random() * 384, 1.5, 1.5);
  }
  g.globalAlpha = 1;
  g.textAlign = 'center';
  g.fillStyle = '#f2ecd8';
  g.font = 'bold 44px Georgia, serif';
  g.fillText("TONIGHT'S SOUP", 256, 78);
  g.strokeStyle = '#f2ecd8'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(90, 96); g.quadraticCurveTo(256, 108, 422, 96); g.stroke();
  g.fillStyle = '#ffd75e';
  g.font = 'bold 110px Georgia, serif';
  g.fillText('???', 256, 220);
  g.fillStyle = '#9fd8c8';
  g.font = 'italic 30px Georgia, serif';
  g.fillText("it's a mystery!", 256, 286);
  g.fillStyle = '#f2ecd8';
  g.font = '32px Georgia, serif';
  g.fillText('only 50¢', 256, 340);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------- builder
export function buildDiner(scene) {
  const root = new THREE.Group();
  scene.add(root);

  // ----- shared materials -------------------------------------------------
  const matChrome = new THREE.MeshStandardMaterial({ color: 0xd7dce2, metalness: 0.92, roughness: 0.18 });
  const matChromeDark = new THREE.MeshStandardMaterial({ color: 0x8d949c, metalness: 0.9, roughness: 0.3 });
  const matTeal = new THREE.MeshStandardMaterial({ color: 0x2f8d7d, roughness: 0.65 });
  const matCream = new THREE.MeshStandardMaterial({ color: 0xf0e6cd, roughness: 0.8 });
  const matVinylRed = new THREE.MeshStandardMaterial({ color: 0xb8352c, roughness: 0.42 });
  const matDarkWood = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.6 });
  const matOxblood = new THREE.MeshStandardMaterial({ color: 0x5e1a20, roughness: 0.5 });

  // ----- floor / ceiling --------------------------------------------------
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(12.6, 11.6),
    new THREE.MeshStandardMaterial({ map: checkerFloorTexture(9), roughness: 0.28, metalness: 0.05 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -0.3;
  floor.receiveShadow = true;
  root.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(12.6, 11.6),
    new THREE.MeshStandardMaterial({ color: 0xb9b2a4, roughness: 0.9 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 3.2, -0.3);
  root.add(ceiling);

  // ----- walls (two-tone with chrome trim) --------------------------------
  function panelWall(width) {
    const g = new THREE.Group();
    const lowH = 1.3;
    const low = new THREE.Mesh(new THREE.BoxGeometry(width, lowH, 0.1), matTeal);
    low.position.y = lowH / 2;
    low.receiveShadow = true;
    const high = new THREE.Mesh(new THREE.BoxGeometry(width, 3.2 - lowH - 0.06, 0.1), matCream);
    high.position.y = lowH + 0.06 + (3.2 - lowH - 0.06) / 2;
    high.receiveShadow = true;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(width, 0.06, 0.13), matChrome);
    trim.position.y = lowH + 0.03;
    g.add(low, high, trim);
    return g;
  }

  const backWall = panelWall(12.6);
  backWall.position.set(0, 0, -6.05);
  root.add(backWall);

  const frontWall = panelWall(12.6);
  frontWall.position.set(0, 0, 5.45);
  frontWall.rotation.y = Math.PI;
  root.add(frontWall);

  const leftWall = panelWall(11.6);
  leftWall.position.set(-6.35, 0, -0.3);
  leftWall.rotation.y = Math.PI / 2;
  root.add(leftWall);

  const rightWall = panelWall(11.6);
  rightWall.position.set(6.35, 0, -0.3);
  rightWall.rotation.y = -Math.PI / 2;
  root.add(rightWall);

  // ----- night windows (right wall) ----------------------------------------
  const nightTex = nightSkyTexture();
  const matNight = new THREE.MeshBasicMaterial({ map: nightTex });
  for (const wz of [-1.4, 1.3]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.62, 1.92), matDarkWood);
    frame.position.set(6.28, 1.85, wz);
    root.add(frame);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 1.44), matNight);
    pane.rotation.y = -Math.PI / 2;
    pane.position.set(6.23, 1.85, wz);
    root.add(pane);
    // mullions
    const mv = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.44, 0.04), matDarkWood);
    mv.position.set(6.22, 1.85, wz);
    const mh = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 1.74), matDarkWood);
    mh.position.set(6.22, 1.85, wz);
    root.add(mv, mh);
    // cool moonlight spill
    const moon = new THREE.PointLight(0x8fb7ff, 0.6, 4.5, 1.8);
    moon.position.set(5.6, 1.9, wz);
    root.add(moon);
  }

  // ----- menu board (left wall) --------------------------------------------
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.12),
    new THREE.MeshStandardMaterial({ map: menuBoardTexture(), roughness: 0.9 })
  );
  board.rotation.y = Math.PI / 2;
  board.position.set(-6.28, 2.0, -0.6);
  root.add(board);
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.22, 1.6), matDarkWood);
  boardFrame.position.set(-6.31, 2.0, -0.6);
  root.add(boardFrame);

  // ----- counter -----------------------------------------------------------
  const counter = new THREE.Group();
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.92, 0.6), matOxblood);
  cBody.position.set(-1.6, 0.46, -4.35);
  cBody.castShadow = true;
  const cFront = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.78, 0.03), matChrome);
  cFront.position.set(-1.6, 0.45, -4.04);
  const cTop = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.05, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x2b2320, roughness: 0.3, metalness: 0.15 }));
  cTop.position.set(-1.6, 0.945, -4.35);
  cTop.receiveShadow = true;
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 7.4, 10), matChrome);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(-1.6, 0.16, -3.96);
  counter.add(cBody, cFront, cTop, rail);
  root.add(counter);

  // ----- bar stools ----------------------------------------------------------
  function stool(x, z) {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 20), matVinylRed);
    seat.position.y = 0.66;
    seat.castShadow = true;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.56, 12), matChrome);
    post.position.y = 0.34;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.04, 16), matChromeDark);
    base.position.y = 0.02;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.014, 8, 20), matChrome);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.24;
    g.add(seat, post, base, ring);
    g.position.set(x, 0, z);
    return g;
  }
  for (const x of [-4.6, -3.2, -1.8, -0.4]) root.add(stool(x, -3.55));

  // ----- coffee machine on the counter --------------------------------------
  const coffee = new THREE.Group();
  const cmBody = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xb9bec4, metalness: 0.85, roughness: 0.3 }));
  cmBody.position.y = 0.28;
  cmBody.castShadow = true;
  const cmTop = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 16), matChromeDark);
  cmTop.position.y = 0.62;
  const dotR = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff2222, emissiveIntensity: 2 }));
  dotR.position.set(-0.12, 0.42, 0.215);
  const dotG = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x003300, emissive: 0x22ff44, emissiveIntensity: 2 }));
  dotG.position.set(0.12, 0.42, 0.215);
  coffee.add(cmBody, cmTop, dotR, dotG);
  coffee.position.set(-4.9, 0.97, -4.45);
  root.add(coffee);

  // ----- pie case on the counter --------------------------------------------
  const pieCase = new THREE.Group();
  const pcBase = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.08, 0.52), matChromeDark);
  pcBase.position.y = 0.04;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.44, 0.48),
    new THREE.MeshPhysicalMaterial({
      color: 0xcfe4ee, transparent: true, opacity: 0.16,
      roughness: 0.05, metalness: 0, side: THREE.DoubleSide,
    }));
  glass.position.y = 0.3;
  for (const [px, pz, topColor] of [[-0.16, 0, 0xb5713a], [0.16, 0.02, 0x8a4a52]]) {
    const crust = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.06, 16),
      new THREE.MeshStandardMaterial({ color: 0xd9a45b, roughness: 0.7 }));
    crust.position.set(px, 0.12, pz);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.022, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xc78f45, roughness: 0.7 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(px, 0.15, pz);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.015, 16),
      new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.55 }));
    top.position.set(px, 0.155, pz);
    pieCase.add(crust, rim, top);
  }
  pieCase.add(pcBase, glass);
  pieCase.position.set(0.9, 0.97, -4.45);
  root.add(pieCase);

  // ----- jukebox --------------------------------------------------------------
  const juke = new THREE.Group();
  const jBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x5a1620, roughness: 0.45 }));
  jBody.position.y = 0.575;
  jBody.castShadow = true;
  const jFront = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.52, 0.03), matChromeDark);
  jFront.position.set(0, 0.48, 0.28);
  const slats = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.03, 0.02), matChrome);
    sl.position.set(0, 0.34 + i * 0.13, 0.3);
    slats.add(sl);
  }
  // glowing arch
  const archMat = new THREE.MeshStandardMaterial({
    color: 0x220a12, emissive: 0xff44aa, emissiveIntensity: 1.2, roughness: 0.4,
  });
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 12, 28, Math.PI), archMat);
  arch.position.set(0, 1.15, 0.26);
  const archTrim = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.035, 12, 28, Math.PI), matChrome);
  archTrim.position.set(0, 1.15, 0.26);
  const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.38, 24, 0, Math.PI),
    new THREE.MeshStandardMaterial({
      color: 0x12060c, emissive: 0xff66bb, emissiveIntensity: 0.7,
      side: THREE.DoubleSide, roughness: 0.6,
    }));
  glowDisc.position.set(0, 1.15, 0.24);
  // side neon strips
  const stripMat = new THREE.MeshStandardMaterial({
    color: 0x061212, emissive: 0x33ffee, emissiveIntensity: 1.0, roughness: 0.4,
  });
  const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.0, 0.06), stripMat);
  stripL.position.set(-0.46, 0.6, 0.26);
  const stripR = stripL.clone();
  stripR.position.x = 0.46;
  const star = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x331a00, emissive: 0xffcc55, emissiveIntensity: 1.8 }));
  star.position.set(0, 1.62, 0.26);
  juke.add(jBody, jFront, slats, arch, archTrim, glowDisc, stripL, stripR, star);
  juke.position.set(4.8, 0, -4.6);
  juke.rotation.y = -0.7;
  root.add(juke);
  const jukeLight = new THREE.PointLight(0xff55bb, 2.2, 5, 1.8);
  jukeLight.position.set(4.5, 1.4, -4.2);
  root.add(jukeLight);

  // ----- neon signs on the back wall ------------------------------------------
  function neonSign(text, color, w, h, x, y, lightColor) {
    const mat = new THREE.MeshBasicMaterial({
      map: neonTextTexture(text, color), transparent: true, depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, -5.94);
    root.add(m);
    const l = new THREE.PointLight(lightColor, 1.6, 4.5, 1.8);
    l.position.set(x, y - 0.1, -5.2);
    root.add(l);
    return { mat, light: l };
  }
  const signSoup = neonSign('SOUP', '#ff4d88', 2.0, 0.625, -2.7, 1.52, 0xff5f9e);
  const signEat = neonSign('EAT', '#3ef3d8', 1.35, 0.42, 1.7, 1.62, 0x45f0d8);

  // ----- pendant lamps ----------------------------------------------------------
  function pendant(x, z, yBottom, shadeColor, withSpot) {
    const g = new THREE.Group();
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 3.2 - yBottom - 0.1, 6), matChromeDark);
    cord.position.y = yBottom + 0.1 + (3.2 - yBottom - 0.1) / 2;
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.16, 20, 1, true),
      new THREE.MeshStandardMaterial({
        color: shadeColor, roughness: 0.4, metalness: 0.2,
        side: THREE.DoubleSide, emissive: 0xff9d4d, emissiveIntensity: 0.18,
      }));
    shade.position.y = yBottom + 0.08;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x553311, emissive: 0xffcf9e, emissiveIntensity: 2.2 }));
    bulb.position.y = yBottom;
    g.add(cord, shade, bulb);
    g.position.set(x, 0, z);
    root.add(g);
    if (withSpot) {
      const spot = new THREE.SpotLight(0xffd9a6, 6, 9, 0.62, 0.6, 1.6);
      spot.position.set(x, yBottom - 0.02, z);
      spot.target.position.set(x, LAYOUT.tableTopY, z);
      spot.castShadow = true;
      spot.shadow.mapSize.set(1024, 1024);
      spot.shadow.bias = -0.0003;
      spot.shadow.normalBias = 0.02;
      spot.shadow.camera.near = 0.3;
      spot.shadow.camera.far = 5;
      root.add(spot, spot.target);
      return spot;
    }
    const pl = new THREE.PointLight(0xffc37a, 3, 3.4, 1.8);
    pl.position.set(x, yBottom - 0.05, z);
    root.add(pl);
    return null;
  }
  const tableSpot = pendant(LAYOUT.tableX, LAYOUT.tableZ, 2.32, 0xc0392b, true);
  pendant(-4.6, -4.35, 2.2, 0x2f8d7d, false);
  pendant(-2.8, -4.35, 2.2, 0x2f8d7d, false);
  pendant(-1.0, -4.35, 2.2, 0x2f8d7d, false);

  // ----- ceiling fan ---------------------------------------------------------------
  const fan = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 8), matChromeDark);
  rod.position.y = 3.11;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.09, 14), matChromeDark);
  hub.position.y = 3.0;
  fan.add(rod, hub);
  const blades = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const holder = new THREE.Group();
    holder.rotation.y = (i * Math.PI) / 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.015, 0.17), matDarkWood);
    blade.position.x = 0.62;
    blade.rotation.x = 0.2;
    blade.castShadow = true;
    holder.add(blade);
    blades.add(holder);
  }
  blades.position.y = 2.98;
  fan.add(blades);
  fan.position.set(0, 0, -2.3);
  root.add(fan);

  // ----- booths (side benches) --------------------------------------------------------
  function booth(side) {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.45, 1.9), matVinylRed);
    seat.position.set(5.55 * side, 0.225, 0.9);
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.05, 1.9), matVinylRed);
    back.position.set(6.0 * side, 0.75, 0.9);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.07, 1.9), matChromeDark);
    base.position.set(5.55 * side, 0.035, 0.9);
    g.add(seat, back, base);
    return g;
  }
  root.add(booth(1), booth(-1));

  // ----- the player's table --------------------------------------------------------------
  const table = new THREE.Group();
  const topGeo = new THREE.ExtrudeGeometry(roundedRectShape(1.7, 1.1, 0.16), {
    depth: 0.05, bevelEnabled: false, curveSegments: 10,
  });
  topGeo.rotateX(-Math.PI / 2);
  const top = new THREE.Mesh(topGeo, new THREE.MeshStandardMaterial({
    map: woodTexture(1, '#7a4a2b'), roughness: 0.35, metalness: 0.05,
  }));
  top.position.set(0, LAYOUT.tableTopY - 0.05, LAYOUT.tableZ);
  top.castShadow = true;
  top.receiveShadow = true;
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, LAYOUT.tableTopY - 0.12, 12), matChromeDark);
  pedestal.position.set(0, (LAYOUT.tableTopY - 0.12) / 2 + 0.04, LAYOUT.tableZ);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.05, 18), matChromeDark);
  foot.position.set(0, 0.025, LAYOUT.tableZ);
  table.add(top, pedestal, foot);

  // placemat
  const matGeo = new THREE.ExtrudeGeometry(roundedRectShape(1.12, 0.8, 0.09), {
    depth: 0.006, bevelEnabled: false, curveSegments: 8,
  });
  matGeo.rotateX(-Math.PI / 2);
  const placemat = new THREE.Mesh(matGeo, new THREE.MeshStandardMaterial({
    map: placematTexture(), roughness: 0.75,
  }));
  placemat.position.set(0, LAYOUT.tableTopY + 0.001, LAYOUT.tableZ);
  placemat.receiveShadow = true;
  table.add(placemat);
  root.add(table);

  // ----- condiments & table props -----------------------------------------------------------
  function bottle(x, z, color) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.075, 6, 12),
      new THREE.MeshStandardMaterial({ color, roughness: 0.22 }));
    body.position.y = 0.072;
    body.castShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.03, 10),
      new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.4 }));
    cap.position.y = 0.15;
    g.add(body, cap);
    g.position.set(x, LAYOUT.tableTopY, z);
    return g;
  }
  root.add(bottle(-0.6, 0.66, 0xc22f27));   // ketchup
  root.add(bottle(-0.47, 0.75, 0xe3b12e));  // mustard

  const napkinHolder = new THREE.Group();
  const nhBox = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.15, 0.07), matChrome);
  nhBox.position.y = 0.075;
  nhBox.castShadow = true;
  const napkin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.014),
    new THREE.MeshStandardMaterial({ color: 0xf7f4ea, roughness: 0.9 }));
  napkin.position.y = 0.13;
  napkinHolder.add(nhBox, napkin);
  napkinHolder.position.set(0.62, LAYOUT.tableTopY, 0.64);
  napkinHolder.rotation.y = -0.4;
  root.add(napkinHolder);

  function shaker(x, z, contents) {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.06, 12),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff, transparent: true, opacity: 0.4, roughness: 0.05,
      }));
    glass.position.y = 0.03;
    const stuff = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.04, 10),
      new THREE.MeshStandardMaterial({ color: contents, roughness: 0.9 }));
    stuff.position.y = 0.022;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.016, 12), matChrome);
    cap.position.y = 0.068;
    g.add(glass, stuff, cap);
    g.position.set(x, LAYOUT.tableTopY, z);
    return g;
  }
  root.add(shaker(-0.68, 0.14, 0xffffff)); // salt
  root.add(shaker(-0.57, 0.08, 0x2b2b2b)); // pepper

  // ----- global light ------------------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xbcd6d0, 0x4a3524, 0.35);
  scene.add(hemi);

  // ----- animation ------------------------------------------------------------------------------
  function update(t, dt) {
    // ceiling fan
    blades.rotation.y += dt * 1.15;
    // jukebox color cycle
    const hue = (t * 0.055) % 1;
    archMat.emissive.setHSL(hue, 0.85, 0.55);
    glowDisc.material.emissive.setHSL((hue + 0.08) % 1, 0.75, 0.45);
    stripMat.emissive.setHSL((hue + 0.5) % 1, 0.8, 0.5);
    jukeLight.color.setHSL(hue, 0.8, 0.55);
    jukeLight.intensity = 2.0 + Math.sin(t * 2.2) * 0.5;
    // neon flicker
    const flick = (mat, light, i) => {
      let f = 1 + 0.05 * Math.sin(t * 21 + i * 3.1) + 0.03 * Math.sin(t * 47 + i);
      if (Math.sin(t * 0.9 + i * 5.3) > 0.995) f *= 0.45; // rare sputter
      mat.color.setScalar(f);
      light.intensity = 1.6 * f;
    };
    flick(signSoup.mat, signSoup.light, 0);
    flick(signEat.mat, signEat.light, 1);
    // bulb shimmer
    tableSpot.intensity = 6 + Math.sin(t * 13.7) * 0.25;
  }

  return { root, update, tableSpot };
}