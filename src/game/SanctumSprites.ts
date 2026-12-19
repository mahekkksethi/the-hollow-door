import Phaser from 'phaser';

/**
 * High-detail procedural 2D dark-fantasy sprite & soft radial lighting artist.
 * Generates multi-frame animated Pilgrim sprites, Veiled Ghost frames,
 * detailed chamber monuments (Stele, Reliquary, Brazier), and smooth feathered light halos.
 */
export function registerSanctumSprites(scene: Phaser.Scene): void {
  createSoftGlowTextures(scene);
  createPilgrimFrames(scene);
  createGhostFrames(scene);
  createMonumentTextures(scene);
}

function createSoftGlowTextures(scene: Phaser.Scene): void {
  const specs: Array<{ key: string; r: number; g: number; b: number }> = [
    { key: 'tex_glow_amber', r: 235, g: 172, b: 78 },
    { key: 'tex_glow_gold', r: 243, g: 223, b: 168 },
    { key: 'tex_glow_ghost', r: 214, g: 204, b: 184 },
    { key: 'tex_glow_crimson', r: 196, g: 52, b: 59 },
  ];

  for (const { key, r, g, b } of specs) {
    if (scene.textures.exists(key)) continue;
    const size = 256;
    const tex = scene.textures.createCanvas(key, size, size)!;
    const ctx = tex.context;
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.52)`);
    grad.addColorStop(0.22, `rgba(${r}, ${g}, ${b}, 0.26)`);
    grad.addColorStop(0.52, `rgba(${r}, ${g}, ${b}, 0.09)`);
    grad.addColorStop(0.8, `rgba(${r}, ${g}, ${b}, 0.02)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    tex.refresh();
  }
}

function createPilgrimFrames(scene: Phaser.Scene): void {
  if (scene.textures.exists('tex_pilgrim_0')) return;

  // 4 animated stride frames (frame 0 doubles as poised idle stance)
  const strideOffsets = [
    { leftY: 0, rightY: 0, cloakSway: 0, lanternSwing: 0, bob: 0 },
    { leftY: -4, rightY: 4, cloakSway: -2.5, lanternSwing: 2, bob: -1.5 },
    { leftY: 0, rightY: 0, cloakSway: 0.5, lanternSwing: -1, bob: 0 },
    { leftY: 4, rightY: -4, cloakSway: 2.5, lanternSwing: -2, bob: -1.5 },
  ];

  strideOffsets.forEach((pose, idx) => {
    const W = 96;
    const H = 96;
    const tex = scene.textures.createCanvas(`tex_pilgrim_${idx}`, W, H)!;
    const ctx = tex.context;
    ctx.save();
    ctx.translate(0, pose.bob);

    // 1. Scabbarded Steel Longsword angled at left hip (behind cloak)
    ctx.save();
    ctx.translate(34, 54);
    ctx.rotate(-0.52);
    // Scabbard
    ctx.fillStyle = '#231d18';
    ctx.strokeStyle = '#785c3a';
    ctx.lineWidth = 1.4;
    ctx.fillRect(-22, -2.5, 34, 5);
    ctx.strokeRect(-22, -2.5, 34, 5);
    // Silver chape tip
    ctx.fillStyle = '#a89f8d';
    ctx.fillRect(-24, -2.5, 5, 5);
    // Crossguard & pommel peeking forward
    ctx.fillStyle = '#b8935e';
    ctx.fillRect(11, -6, 3, 12);
    ctx.beginPath();
    ctx.arc(19, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Leather Hunter Boots (alternating stride)
    const drawBoot = (bx: number, by: number) => {
      ctx.fillStyle = '#14110f';
      ctx.strokeStyle = '#3d332a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx - 5, by, 10, 13, 3);
      ctx.fill();
      ctx.stroke();
      // Boot cuff & brass buckle
      ctx.fillStyle = '#26201a';
      ctx.fillRect(bx - 5.5, by, 11, 4);
      ctx.fillStyle = '#b8935e';
      ctx.fillRect(bx - 1.5, by + 1, 3, 2);
    };
    drawBoot(39, 71 + pose.leftY);
    drawBoot(53, 71 + pose.rightY);

    // 3. Inner Crimson-Trimmed Surcoat & Tattered Outer Cloak
    const cloakGrad = ctx.createLinearGradient(32, 26, 62, 76);
    cloakGrad.addColorStop(0, '#2a241f');
    cloakGrad.addColorStop(0.55, '#191513');
    cloakGrad.addColorStop(1, '#0e0c0b');

    ctx.fillStyle = '#4a1418'; // Subtle dried-crimson inner lining glimpse
    ctx.beginPath();
    ctx.moveTo(46, 32);
    ctx.lineTo(31 + pose.cloakSway, 74);
    ctx.lineTo(61 + pose.cloakSway, 74);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = cloakGrad;
    ctx.beginPath();
    ctx.moveTo(35, 30);
    ctx.quadraticCurveTo(25, 52, 28 + pose.cloakSway, 73);
    ctx.lineTo(35 + pose.cloakSway, 70);
    ctx.lineTo(41 + pose.cloakSway, 75);
    ctx.lineTo(48 + pose.cloakSway, 71);
    ctx.lineTo(55 + pose.cloakSway, 75);
    ctx.lineTo(63 + pose.cloakSway, 71);
    ctx.quadraticCurveTo(66, 50, 57, 30);
    ctx.closePath();
    ctx.fill();

    // Warm lantern rim-light along right edge of cloak
    ctx.strokeStyle = 'rgba(238, 214, 161, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(56, 32);
    ctx.quadraticCurveTo(64, 52, 62 + pose.cloakSway, 71);
    ctx.stroke();

    // Dark cloth fold creases
    ctx.strokeStyle = '#080707';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(41, 38);
    ctx.lineTo(38 + pose.cloakSway * 0.7, 71);
    ctx.moveTo(50, 38);
    ctx.lineTo(52 + pose.cloakSway * 0.7, 71);
    ctx.stroke();

    // 4. Leather Cross-Baldric & Brass Waist Belt
    ctx.fillStyle = '#292018';
    ctx.fillRect(34, 52, 24, 5);
    ctx.fillStyle = '#d4af6a';
    ctx.strokeStyle = '#5e482d';
    ctx.lineWidth = 1;
    ctx.strokeRect(43.5, 51.5, 5, 6);

    ctx.strokeStyle = '#3b2e22';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(36, 33);
    ctx.lineTo(55, 54);
    ctx.stroke();

    // 5. Riveted Bronze Left Shoulder Pauldron & Mantle Capelet
    const pauldronGrad = ctx.createRadialGradient(35, 34, 2, 36, 36, 11);
    pauldronGrad.addColorStop(0, '#c7a26b');
    pauldronGrad.addColorStop(0.6, '#785c3a');
    pauldronGrad.addColorStop(1, '#33271a');
    ctx.fillStyle = pauldronGrad;
    ctx.beginPath();
    ctx.ellipse(36, 36, 9.5, 7, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#211a12';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Right shoulder leather mantle
    ctx.fillStyle = '#241e19';
    ctx.beginPath();
    ctx.ellipse(56, 36, 8.5, 6.5, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8c6d46';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Bronze throat clasp
    ctx.fillStyle = '#eed6a1';
    ctx.beginPath();
    ctx.arc(46, 33, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // 6. Pointed Wayfarer Hood & Shadowed Visage
    const hoodGrad = ctx.createLinearGradient(36, 10, 56, 34);
    hoodGrad.addColorStop(0, '#302923');
    hoodGrad.addColorStop(0.6, '#1a1614');
    hoodGrad.addColorStop(1, '#0e0c0b');
    ctx.fillStyle = hoodGrad;
    ctx.beginPath();
    ctx.moveTo(45, 9); // Pointed hood peak
    ctx.quadraticCurveTo(58, 15, 57, 29);
    ctx.quadraticCurveTo(46, 34, 35, 29);
    ctx.quadraticCurveTo(34, 16, 45, 9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6e563a';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Deep face shadow under cowl
    ctx.fillStyle = '#070606';
    ctx.beginPath();
    ctx.ellipse(46.5, 23.5, 7.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Focused amber-lit eyes beneath the hood brow
    ctx.fillStyle = '#f3dfa8';
    ctx.beginPath();
    ctx.ellipse(43.8, 23.2, 1.7, 1.0, 0.1, 0, Math.PI * 2);
    ctx.ellipse(49.5, 23.2, 1.7, 1.0, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // 7. Extended Right Forearm & Swinging Wrought-Iron Caged Oil Lantern
    const handX = 69;
    const handY = 42 + pose.lanternSwing * 0.4;
    ctx.strokeStyle = '#241e19';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(57, 37);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    // Leather glove
    ctx.fillStyle = '#3b2e22';
    ctx.beginPath();
    ctx.arc(handX, handY, 3, 0, Math.PI * 2);
    ctx.fill();

    // Swinging Lantern Cage
    const lx = handX + pose.lanternSwing;
    const ly = handY + 11;
    // Short brass chain
    ctx.strokeStyle = '#b8935e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(handX, handY + 2);
    ctx.lineTo(lx, ly - 7);
    ctx.stroke();

    // Warm soft lantern glow halo baked subtly onto sprite
    const miniGlow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 16);
    miniGlow.addColorStop(0, 'rgba(254, 243, 199, 0.85)');
    miniGlow.addColorStop(0.45, 'rgba(245, 158, 11, 0.35)');
    miniGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = miniGlow;
    ctx.beginPath();
    ctx.arc(lx, ly, 16, 0, Math.PI * 2);
    ctx.fill();

    // Iron lantern roof & base
    ctx.fillStyle = '#2a221b';
    ctx.strokeStyle = '#b8935e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(lx - 6, ly - 5);
    ctx.lineTo(lx, ly - 9);
    ctx.lineTo(lx + 6, ly - 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lantern glass & bright oil flame
    ctx.fillStyle = 'rgba(251, 191, 36, 0.38)';
    ctx.fillRect(lx - 4.5, ly - 5, 9, 11);
    ctx.strokeRect(lx - 4.5, ly - 5, 9, 11);

    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(lx, ly + 0.5, 2.2, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2a221b';
    ctx.fillRect(lx - 5.5, ly + 6, 11, 2.5);

    ctx.restore();
    tex.refresh();
  });
}

function createGhostFrames(scene: Phaser.Scene): void {
  if (scene.textures.exists('tex_ghost_0')) return;

  for (let f = 0; f < 4; f++) {
    const W = 120;
    const H = 148;
    const tex = scene.textures.createCanvas(`tex_ghost_${f}`, W, H)!;
    const ctx = tex.context;
    const wave = Math.sin((f * Math.PI) / 2) * 3.5;

    // 1. Soft Ethereal Pale-Gold Mist Backdrop
    const mist = ctx.createRadialGradient(60, 68, 6, 60, 68, 56);
    mist.addColorStop(0, 'rgba(212, 175, 106, 0.24)');
    mist.addColorStop(0.55, 'rgba(140, 128, 108, 0.09)');
    mist.addColorStop(1, 'rgba(10, 10, 12, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, W, H);

    // 2. Broken Tarnished-Bronze Halo Ring behind Cowl
    ctx.strokeStyle = 'rgba(212, 175, 106, 0.62)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(60, 38, 22, Math.PI * 0.85, Math.PI * 2.15);
    ctx.stroke();

    // Radial halo spikes
    for (let i = 0; i < 7; i++) {
      const ang = Math.PI + (i * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(60 + Math.cos(ang) * 23, 38 + Math.sin(ang) * 23);
      ctx.lineTo(60 + Math.cos(ang) * 29, 38 + Math.sin(ang) * 29);
      ctx.stroke();
    }

    // 3. Flowing Tattered Funerary Shroud & Smoke Tendrils
    const robeGrad = ctx.createLinearGradient(60, 18, 60, 136);
    robeGrad.addColorStop(0, '#26231f');
    robeGrad.addColorStop(0.55, '#151311');
    robeGrad.addColorStop(1, 'rgba(12, 11, 10, 0.08)');

    ctx.fillStyle = robeGrad;
    ctx.beginPath();
    ctx.moveTo(60, 15);
    ctx.quadraticCurveTo(82, 22, 86, 66);
    ctx.lineTo(96 + wave, 124);
    ctx.lineTo(80 - wave * 0.6, 110);
    ctx.lineTo(72 + wave, 136);
    ctx.lineTo(60, 118);
    ctx.lineTo(48 - wave, 136);
    ctx.lineTo(39 + wave * 0.6, 110);
    ctx.lineTo(24 - wave, 124);
    ctx.lineTo(34, 66);
    ctx.quadraticCurveTo(38, 22, 60, 15);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(184, 147, 94, 0.48)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Vertical drapery folds
    ctx.strokeStyle = 'rgba(228, 220, 203, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(48, 52);
    ctx.lineTo(44 - wave * 0.5, 122);
    ctx.moveTo(72, 52);
    ctx.lineTo(76 + wave * 0.5, 122);
    ctx.stroke();

    // 4. Cracked Pale Porcelain Mask beneath Cowl
    ctx.fillStyle = '#090808';
    ctx.beginPath();
    ctx.ellipse(60, 39, 13, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    const maskGrad = ctx.createLinearGradient(50, 25, 70, 54);
    maskGrad.addColorStop(0, '#e4dccb');
    maskGrad.addColorStop(1, '#9e9382');
    ctx.fillStyle = maskGrad;
    ctx.beginPath();
    ctx.ellipse(60, 39, 10.5, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Diagonal mask crack & dark weeping eye streaks
    ctx.strokeStyle = '#241e19';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(63, 26);
    ctx.lineTo(59, 36);
    ctx.lineTo(64, 46);
    ctx.stroke();

    // Hollow sockets + eerie pale-gold pinpricks
    ctx.fillStyle = '#080707';
    ctx.beginPath();
    ctx.ellipse(55.5, 38, 2.8, 2.0, 0, 0, Math.PI * 2);
    ctx.ellipse(64.5, 38, 2.8, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f3dfa8';
    ctx.fillRect(55, 37.5, 1.3, 1.3);
    ctx.fillRect(64, 37.5, 1.3, 1.3);

    // 5. Clasped Skeletal Hands Holding a Brass Astrolabe Pendulum
    ctx.strokeStyle = '#cfc5b4';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(46, 66);
    ctx.lineTo(57, 72);
    ctx.moveTo(74, 66);
    ctx.lineTo(63, 72);
    ctx.stroke();

    ctx.strokeStyle = '#d4af6a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(60, 72);
    ctx.lineTo(60 + wave * 0.6, 92);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(60 + wave * 0.6, 96, 4.5, 0, Math.PI * 2);
    ctx.stroke();

    tex.refresh();
  }
}

function createMonumentTextures(scene: Phaser.Scene): void {
  // 1. INSCRIBED STELE OBELISK (Jagged carved stone monument + glowing runes + skull + candle)
  if (!scene.textures.exists('tex_prop_stele')) {
    const tex = scene.textures.createCanvas('tex_prop_stele', 96, 104)!;
    const ctx = tex.context;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.beginPath();
    ctx.ellipse(48, 86, 36, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stepped stone plinth
    ctx.fillStyle = '#1b1815';
    ctx.strokeStyle = '#4a4138';
    ctx.lineWidth = 1.5;
    ctx.fillRect(18, 76, 60, 11);
    ctx.strokeRect(18, 76, 60, 11);
    ctx.fillStyle = '#24201c';
    ctx.fillRect(24, 69, 48, 8);
    ctx.strokeRect(24, 69, 48, 8);

    // Jagged weathered basalt monolith
    const stoneGrad = ctx.createLinearGradient(28, 12, 68, 70);
    stoneGrad.addColorStop(0, '#332d27');
    stoneGrad.addColorStop(0.5, '#1f1b18');
    stoneGrad.addColorStop(1, '#12100e');
    ctx.fillStyle = stoneGrad;
    ctx.beginPath();
    ctx.moveTo(30, 70);
    ctx.lineTo(28, 28);
    ctx.lineTo(39, 12);
    ctx.lineTo(54, 17);
    ctx.lineTo(66, 25);
    ctx.lineTo(65, 70);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#785c3a';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Chiseled glowing aged-gold runes & triad diagram on stele face
    ctx.strokeStyle = 'rgba(238, 214, 161, 0.72)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(47, 32, 6, 0, Math.PI * 2);
    ctx.stroke();
    [44, 51, 58].forEach((ry, i) => {
      ctx.beginPath();
      ctx.moveTo(36, ry);
      ctx.lineTo(58 - (i % 2) * 5, ry);
      ctx.stroke();
    });

    // Small weathered skull & votive candle at base
    ctx.fillStyle = '#bfb4a0';
    ctx.beginPath();
    ctx.arc(25, 73, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090808';
    ctx.fillRect(23.2, 72.5, 1.3, 1.3);
    ctx.fillRect(25.8, 72.5, 1.3, 1.3);

    ctx.fillStyle = '#d8ccb8';
    ctx.fillRect(68, 67, 3.5, 9);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(69.7, 64.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    tex.refresh();
  }

  // 2. TARNISHED IRON RELIQUARY COFFER
  if (!scene.textures.exists('tex_prop_chest')) {
    const tex = scene.textures.createCanvas('tex_prop_chest', 96, 96)!;
    const ctx = tex.context;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.68)';
    ctx.beginPath();
    ctx.ellipse(48, 74, 38, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stone dais slab
    ctx.fillStyle = '#1b1815';
    ctx.strokeStyle = '#4a4138';
    ctx.lineWidth = 1.4;
    ctx.fillRect(16, 64, 64, 10);
    ctx.strokeRect(16, 64, 64, 10);

    // Chest oak body
    const woodGrad = ctx.createLinearGradient(22, 30, 74, 66);
    woodGrad.addColorStop(0, '#38271b');
    woodGrad.addColorStop(1, '#1a120d');
    ctx.fillStyle = woodGrad;
    ctx.fillRect(23, 40, 50, 25);
    ctx.strokeStyle = '#8c6d46';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(23, 40, 50, 25);

    // Vaulted gothic lid
    ctx.beginPath();
    ctx.moveTo(22, 40);
    ctx.quadraticCurveTo(48, 25, 74, 40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Three riveted iron-bronze straps
    ctx.fillStyle = '#785c3a';
    [30, 46.5, 63].forEach((sx) => {
      ctx.fillRect(sx, 33, 3.5, 32);
    });

    // Ornate golden lock escutcheon
    ctx.fillStyle = '#eed6a1';
    ctx.beginPath();
    ctx.arc(48, 43, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090808';
    ctx.fillRect(47, 42, 2, 3.5);

    tex.refresh();
  }

  // 3. BRAZIER OF SILVER ASH (Tripod wrought-iron ember cauldron)
  if (!scene.textures.exists('tex_prop_shrine')) {
    const tex = scene.textures.createCanvas('tex_prop_shrine', 96, 96)!;
    const ctx = tex.context;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.beginPath();
    ctx.ellipse(48, 76, 34, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wrought-iron claw legs
    ctx.strokeStyle = '#3d342b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(32, 54);
    ctx.lineTo(24, 75);
    ctx.moveTo(64, 54);
    ctx.lineTo(72, 75);
    ctx.moveTo(48, 56);
    ctx.lineTo(48, 77);
    ctx.stroke();

    // Fluted bronze fire-bowl
    const bowlGrad = ctx.createLinearGradient(24, 38, 72, 58);
    bowlGrad.addColorStop(0, '#5e482d');
    bowlGrad.addColorStop(0.5, '#29221c');
    bowlGrad.addColorStop(1, '#14110f');
    ctx.fillStyle = bowlGrad;
    ctx.beginPath();
    ctx.moveTo(22, 42);
    ctx.quadraticCurveTo(48, 65, 74, 42);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b8935e';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Glowing coal bed & dual flame tongues
    const emberGrad = ctx.createRadialGradient(48, 40, 3, 48, 40, 22);
    emberGrad.addColorStop(0, '#fef3c7');
    emberGrad.addColorStop(0.45, '#f59e0b');
    emberGrad.addColorStop(0.85, '#992228');
    emberGrad.addColorStop(1, 'rgba(20, 16, 14, 0)');
    ctx.fillStyle = emberGrad;
    ctx.beginPath();
    ctx.ellipse(48, 40, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.moveTo(42, 40);
    ctx.quadraticCurveTo(48, 20, 54, 40);
    ctx.closePath();
    ctx.fill();

    tex.refresh();
  }
}
