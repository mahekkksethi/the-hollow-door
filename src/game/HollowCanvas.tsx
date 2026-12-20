import React, { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { ExplorePickup, PublicDoorState, PublicGameSession } from '../types';
import { sfx } from '../audio';
import { registerSanctumSprites } from './SanctumSprites';

export interface InteractTarget {
  type: 'door' | 'ghost' | 'pickup' | 'stairs';
  id: string;
  label: string;
}

interface HollowCanvasProps {
  session: PublicGameSession;
  inputLocked: boolean;
  onInteractDoor: (doorId: string) => void;
  onInteractGhost: () => void;
  onInteractPickup: (pickupId: string) => void;
  onInteractStairs: () => void;
  onTogglePause: () => void;
  onNearbyChange?: (target: InteractTarget | null) => void;
}

interface SceneSyncData {
  session: PublicGameSession;
  inputLocked: boolean;
}

const WORLD_W = 1480;
const WORLD_H = 920;
const LIGHT_SCALE = 4;
const LIGHT_W = WORLD_W / LIGHT_SCALE; // 370
const LIGHT_H = WORLD_H / LIGHT_SCALE; // 230

interface StaticLightSource {
  x: number;
  y: number;
  radius: number;
  intensity: number;
  phase: number;
}

// Deterministic pseudo-random helper for stone masonry craftsmanship
function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

class HollowExploreScene extends Phaser.Scene {
  private player!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private lanternWarmGlow!: Phaser.GameObjects.Image;
  private lanternCoreGlow!: Phaser.GameObjects.Image;
  private ghostSprite!: Phaser.GameObjects.Image;
  private walkAnimTimer = 0;
  private walkFrameIdx = 0;
  private ghostAnimTimer = 0;
  private ghostFrameIdx = 0;
  private lanternLagX = 740;
  private lanternLagY = 785;

  private walls!: Phaser.Physics.Arcade.StaticGroup;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    E: Phaser.Input.Keyboard.Key;
    ESC: Phaser.Input.Keyboard.Key;
  };

  private darknessTex!: Phaser.Textures.CanvasTexture;
  private darknessImage!: Phaser.GameObjects.Image;
  private staticLights: StaticLightSource[] = [];
  private doorLightSources: StaticLightSource[] = [];
  private candleFlames: Array<{ sprite: Phaser.GameObjects.Arc; baseY: number; phase: number }> = [];
  private fogLayers: Array<{ sprite: Phaser.GameObjects.Image; vx: number }> = [];
  private dustMotes: Array<{
    sprite: Phaser.GameObjects.Arc;
    vx: number;
    vy: number;
    baseAlpha: number;
    phase: number;
  }> = [];

  private doorContainers: Map<string, Phaser.GameObjects.Container> = new Map();
  private pickupContainers: Map<string, { container: Phaser.GameObjects.Container; x: number; y: number }> =
    new Map();
  private ghostContainer!: Phaser.GameObjects.Container;
  private stairsContainer!: Phaser.GameObjects.Container;
  private promptContainer!: Phaser.GameObjects.Container;
  private promptBg!: Phaser.GameObjects.Graphics;
  private promptKeyText!: Phaser.GameObjects.Text;
  private promptLabelText!: Phaser.GameObjects.Text;

  private syncData!: SceneSyncData;
  private callbacks!: {
    onInteractDoor: (doorId: string) => void;
    onInteractGhost: () => void;
    onInteractPickup: (pickupId: string) => void;
    onInteractStairs: () => void;
    onTogglePause: () => void;
    onNearbyChange?: (target: InteractTarget | null) => void;
  };

  private currentLevelNum = -1;
  private lastStepTime = 0;
  private lastNearbyKey = '';

  constructor() {
    super({ key: 'HollowExploreScene' });
  }

  public initBindings(
    initialData: SceneSyncData,
    callbacks: HollowExploreScene['callbacks'],
  ) {
    this.syncData = initialData;
    this.callbacks = callbacks;
  }

  public updateSyncData(nextData: SceneSyncData) {
    const prevLevel = this.currentLevelNum;
    this.syncData = nextData;
    if (!this.sys || !this.sys.isActive()) return;

    if (nextData.session.level.level_number !== prevLevel) {
      this.currentLevelNum = nextData.session.level.level_number;
      this.rebuildRoomForLevel();
      if (this.player) {
        this.player.setPosition(740, 790);
        this.lanternLagX = 740;
        this.lanternLagY = 790;
        this.cameras.main.fadeIn(550, 5, 5, 6);
      }
    } else {
      this.refreshDynamicEntities();
    }
  }

  create() {
    this.physics.world.setBounds(96, 178, WORLD_W - 192, WORLD_H - 252);
    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);
    this.cameras.main.setBackgroundColor('#050506');

    this.createProceduralTextures();
    registerSanctumSprites(this);
    this.buildUndergroundArchitecture();

    // Player ground shadow & smooth feathered radial lantern bloom (NO hard circle edges!)
    this.playerShadow = this.add
      .ellipse(740, 812, 38, 14, 0x000000, 0.68)
      .setDepth(19);

    this.lanternWarmGlow = this.add
      .image(740, 790, 'tex_glow_amber')
      .setDisplaySize(380, 380)
      .setAlpha(0.55)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(28);

    this.lanternCoreGlow = this.add
      .image(740, 790, 'tex_glow_gold')
      .setDisplaySize(135, 135)
      .setAlpha(0.45)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(28);

    // Multi-frame Dark-Fantasy Pilgrim Sprite
    this.player = this.physics.add.sprite(740, 790, 'tex_pilgrim_0');
    this.player.setDisplaySize(76, 76);
    this.player.setDepth(21);
    this.player.setCollideWorldBounds(true);
    this.player.body.setSize(28, 24);
    this.player.body.setOffset(34, 54);

    this.physics.add.collider(this.player, this.walls);

    // Smooth cinematic camera follow
    this.cameras.main.startFollow(this.player, false, 0.085, 0.085);
    this.updateCameraZoom(this.scale.width, this.scale.height);
    this.scale.on('resize', (gameSize: Phaser.Structs.Size) => {
      this.updateCameraZoom(gameSize.width, gameSize.height);
    });

    // Subterranean drifting fog ribbons
    for (let i = 0; i < 5; i++) {
      const fog = this.add
        .image(
          220 + i * 280,
          290 + (i % 3) * 195,
          'tex_fog_wisp',
        )
        .setAlpha(0.11 + (i % 2) * 0.04)
        .setScale(2.4, 1.5)
        .setDepth(26);
      this.fogLayers.push({ sprite: fog, vx: (i % 2 === 0 ? 1 : -1) * (9 + i * 2.2) });
    }

    // Floating ember sparks & ancient dust motes
    for (let i = 0; i < 38; i++) {
      const isEmber = i % 4 === 0;
      const mote = this.add
        .circle(
          Phaser.Math.Between(120, WORLD_W - 120),
          Phaser.Math.Between(170, WORLD_H - 90),
          isEmber ? Phaser.Math.FloatBetween(1.2, 2.2) : Phaser.Math.FloatBetween(0.9, 1.8),
          isEmber ? 0xe5a94c : 0xcfc4b0,
          isEmber ? 0.42 : 0.18,
        )
        .setDepth(29);
      this.dustMotes.push({
        sprite: mote,
        vx: Phaser.Math.FloatBetween(-7, 7),
        vy: isEmber ? Phaser.Math.FloatBetween(-18, -8) : Phaser.Math.FloatBetween(-6, -2),
        baseAlpha: isEmber ? 0.42 : 0.18,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Real-time Darkness & Dynamic Lantern Lightmap Veil
    const existingDark = this.textures.get('tex_darkness_veil');
    if (existingDark && existingDark.key !== '__MISSING') {
      this.textures.remove('tex_darkness_veil');
    }
    this.darknessTex = this.textures.createCanvas('tex_darkness_veil', LIGHT_W, LIGHT_H)!;
    this.darknessImage = this.add
      .image(WORLD_W / 2, WORLD_H / 2, 'tex_darkness_veil')
      .setDisplaySize(WORLD_W, WORLD_H)
      .setDepth(32);

    // Subtle Diegetic Contextual Interaction Plaque (clickable + E key)
    this.promptContainer = this.add.container(740, 720).setDepth(45).setVisible(false);
    this.promptBg = this.add.graphics();
    this.promptKeyText = this.add
      .text(-92, 0, 'E', {
        fontFamily: 'Cinzel, serif',
        fontSize: '11px',
        color: '#f3dfa8',
        fontStyle: '700',
      })
      .setOrigin(0.5);
    this.promptLabelText = this.add
      .text(10, 0, 'Touch Threshold', {
        fontFamily: '"Cormorant Garamond", Georgia, serif',
        fontSize: '15px',
        color: '#e4dccb',
        fontStyle: '600',
      })
      .setOrigin(0.5);
    this.promptContainer.add([this.promptBg, this.promptKeyText, this.promptLabelText]);
    this.promptContainer.setSize(240, 32);
    this.promptContainer.setInteractive({ useHandCursor: true });
    this.promptContainer.on('pointerdown', () => {
      if (this.syncData?.inputLocked) return;
      this.triggerNearestInteraction();
    });

    // Keyboard Controls (preserve WASD / Arrows, E, ESC)
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        E: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
        ESC: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC),
      };

      this.wasd.E.on('down', () => {
        if (this.syncData?.inputLocked) return;
        this.triggerNearestInteraction();
      });

      this.wasd.ESC.on('down', () => {
        this.callbacks.onTogglePause();
      });
    }

    this.currentLevelNum = this.syncData.session.level.level_number;
    this.rebuildRoomForLevel();
    this.cameras.main.fadeIn(650, 5, 5, 6);
  }

  private updateCameraZoom(viewW: number, viewH: number) {
    if (!this.cameras || !this.cameras.main) return;
    const coverZoom = Math.max(viewW / WORLD_W, viewH / WORLD_H, 1.06);
    this.cameras.main.setZoom(Math.min(1.42, coverZoom));
  }

  private triggerNearestInteraction() {
    const target = this.findNearestTarget();
    if (!target) return;
    sfx.startAmbience();
    if (target.type === 'door') this.callbacks.onInteractDoor(target.id);
    else if (target.type === 'ghost') this.callbacks.onInteractGhost();
    else if (target.type === 'pickup') this.callbacks.onInteractPickup(target.id);
    else if (target.type === 'stairs') this.callbacks.onInteractStairs();
  }

  private createProceduralTextures() {
    // 1. Pilgrim Wanderer with Bronze-Trimmed Mantle & Handheld Lantern
    if (!this.textures.exists('tex_pilgrim')) {
      const c = this.textures.createCanvas('tex_pilgrim', 56, 56)!;
      const ctx = c.context;
      // Outer weathered travel cloak
      const cloakGrad = ctx.createLinearGradient(28, 8, 28, 50);
      cloakGrad.addColorStop(0, '#27221d');
      cloakGrad.addColorStop(0.6, '#171412');
      cloakGrad.addColorStop(1, '#0c0b0a');
      ctx.fillStyle = cloakGrad;
      ctx.beginPath();
      ctx.moveTo(28, 9);
      ctx.quadraticCurveTo(42, 18, 41, 47);
      ctx.quadraticCurveTo(28, 51, 15, 47);
      ctx.quadraticCurveTo(14, 18, 28, 9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#785c3a';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Shoulder cape & tarnished bronze clasp
      ctx.fillStyle = '#1f1a16';
      ctx.beginPath();
      ctx.arc(28, 22, 11, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#b8935e';
      ctx.beginPath();
      ctx.arc(28, 21, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Deep cowl hood & pale eyes
      ctx.fillStyle = '#0d0b0a';
      ctx.beginPath();
      ctx.arc(28, 15, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8c6d46';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#e4dccb';
      ctx.fillRect(25, 14.5, 1.8, 1.4);
      ctx.fillRect(29.5, 14.5, 1.8, 1.4);

      // Extended lantern arm & glowing brass oil lantern
      ctx.strokeStyle = '#6e563a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(38, 25);
      ctx.lineTo(45, 29);
      ctx.stroke();

      ctx.fillStyle = '#b8935e';
      ctx.fillRect(42.5, 29, 5, 7);
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(45, 32.5, 2.3, 0, Math.PI * 2);
      ctx.fill();

      c.refresh();
    }

    // 2. Soft Organic Fog Wisp Texture
    if (!this.textures.exists('tex_fog_wisp')) {
      const fc = this.textures.createCanvas('tex_fog_wisp', 260, 110)!;
      const fctx = fc.context;
      const g = fctx.createRadialGradient(130, 55, 8, 130, 55, 125);
      g.addColorStop(0, 'rgba(195, 184, 166, 0.34)');
      g.addColorStop(0.55, 'rgba(120, 112, 98, 0.14)');
      g.addColorStop(1, 'rgba(10, 10, 12, 0)');
      fctx.fillStyle = g;
      fctx.fillRect(0, 0, 260, 110);
      fc.refresh();
    }

    // 3. Fluted Ancient Stone Column Texture
    if (!this.textures.exists('tex_ancient_column')) {
      const pc = this.textures.createCanvas('tex_ancient_column', 88, 88)!;
      const pctx = pc.context;
      // Plinth shadow
      pctx.fillStyle = 'rgba(0,0,0,0.65)';
      pctx.beginPath();
      pctx.ellipse(44, 50, 38, 28, 0, 0, Math.PI * 2);
      pctx.fill();

      // Octagonal carved stone base
      pctx.fillStyle = '#1e1b18';
      pctx.strokeStyle = '#4a4138';
      pctx.lineWidth = 2;
      pctx.strokeRect(14, 14, 60, 60);
      pctx.fillRect(14, 14, 60, 60);

      // Cylindrical fluted drum
      const colGrad = pctx.createRadialGradient(38, 36, 4, 44, 44, 28);
      colGrad.addColorStop(0, '#36302a');
      colGrad.addColorStop(0.7, '#1d1916');
      colGrad.addColorStop(1, '#0e0c0b');
      pctx.fillStyle = colGrad;
      pctx.beginPath();
      pctx.arc(44, 44, 25, 0, Math.PI * 2);
      pctx.fill();
      pctx.strokeStyle = '#785c3a';
      pctx.lineWidth = 1.4;
      pctx.stroke();

      // Inner carved bronze ring
      pctx.strokeStyle = 'rgba(212, 175, 106, 0.35)';
      pctx.lineWidth = 1;
      pctx.beginPath();
      pctx.arc(44, 44, 15, 0, Math.PI * 2);
      pctx.stroke();
      pc.refresh();
    }

    // 4. Broken Classical Statue on Weathered Plinth
    if (!this.textures.exists('tex_broken_statue')) {
      const sc = this.textures.createCanvas('tex_broken_statue', 84, 96)!;
      const sctx = sc.context;
      sctx.fillStyle = 'rgba(0,0,0,0.6)';
      sctx.beginPath();
      sctx.ellipse(42, 74, 34, 16, 0, 0, Math.PI * 2);
      sctx.fill();

      // Cracked stone pedestal
      sctx.fillStyle = '#1b1815';
      sctx.fillRect(18, 46, 48, 34);
      sctx.strokeStyle = '#4a4138';
      sctx.lineWidth = 1.6;
      sctx.strokeRect(18, 46, 48, 34);

      // Broken torso & draped stone folds
      sctx.fillStyle = '#2d2823';
      sctx.beginPath();
      sctx.moveTo(28, 48);
      sctx.lineTo(24, 24);
      sctx.lineTo(44, 16);
      sctx.lineTo(56, 28);
      sctx.lineTo(54, 48);
      sctx.closePath();
      sctx.fill();
      sctx.strokeStyle = '#6e6355';
      sctx.lineWidth = 1.2;
      sctx.stroke();

      // Fallen stone head fragment beside plinth
      sctx.fillStyle = '#26221e';
      sctx.beginPath();
      sctx.arc(67, 74, 7, 0, Math.PI * 2);
      sctx.fill();
      sc.refresh();
    }

    // 5. Full-Chamber Irregular Flagstone & Vaulted Sanctuary Elevation
    if (!this.textures.exists('tex_sanctum_floor')) {
      const canvasTex = this.textures.createCanvas('tex_sanctum_floor', WORLD_W, WORLD_H)!;
      const ctx = canvasTex.context;

      // Base obsidian stone fill
      ctx.fillStyle = '#0c0b0a';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Irregular staggered ashlar flagstones (zero uniform grid look!)
      let y = 188;
      let rowIdx = 0;
      const tones = ['#141210', '#171512', '#11100e', '#191613', '#131110'];
      while (y < WORLD_H - 54) {
        const rowH = 44 + Math.floor(hash2d(rowIdx, 7) * 22);
        let x = 84 - Math.floor(hash2d(rowIdx, 3) * 42);
        let colIdx = 0;
        while (x < WORLD_W - 84) {
          const w = 62 + Math.floor(hash2d(colIdx + rowIdx * 19, rowIdx) * 58);
          const drawX = Math.max(84, x);
          const drawW = Math.min(x + w, WORLD_W - 84) - drawX;
          if (drawW > 8) {
            const tone = tones[Math.floor(hash2d(colIdx, rowIdx) * tones.length)];
            ctx.fillStyle = tone;
            ctx.fillRect(drawX + 1.5, y + 1.5, drawW - 3, rowH - 3);

            // Subtle top-left stone bevel highlight
            ctx.strokeStyle = 'rgba(212, 175, 106, 0.035)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(drawX + 2, y + rowH - 3);
            ctx.lineTo(drawX + 2, y + 2);
            ctx.lineTo(drawX + drawW - 3, y + 2);
            ctx.stroke();

            // Occasional weathered crack across a stone slab
            if (hash2d(colIdx * 3, rowIdx * 5) > 0.76) {
              ctx.strokeStyle = 'rgba(5, 5, 6, 0.65)';
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.moveTo(drawX + drawW * 0.25, y + 3);
              ctx.lineTo(drawX + drawW * 0.48, y + rowH * 0.55);
              ctx.lineTo(drawX + drawW * 0.38, y + rowH - 3);
              ctx.stroke();
            }
          }
          x += w;
          colIdx++;
        }
        y += rowH;
        rowIdx++;
      }

      // Raised Northern Threshold Dais & Three Carved Stone Steps
      const daisGrad = ctx.createLinearGradient(0, 175, 0, 275);
      daisGrad.addColorStop(0, '#1d1916');
      daisGrad.addColorStop(1, '#13110f');
      ctx.fillStyle = daisGrad;
      ctx.fillRect(92, 178, WORLD_W - 184, 88);

      [250, 262, 274].forEach((stepY, idx) => {
        ctx.fillStyle = idx % 2 === 0 ? '#24201c' : '#1c1815';
        ctx.fillRect(104 + idx * 8, stepY, WORLD_W - 208 - idx * 16, 10);
        ctx.strokeStyle = 'rgba(212, 175, 106, 0.14)';
        ctx.beginPath();
        ctx.moveTo(104 + idx * 8, stepY);
        ctx.lineTo(WORLD_W - 104 - idx * 8, stepY);
        ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(104 + idx * 8, stepY + 10, WORLD_W - 208 - idx * 16, 4);
      });

      // Worn Crimson & Muted-Bronze Sanctuary Runner
      const runnerGrad = ctx.createLinearGradient(660, 265, 820, 845);
      runnerGrad.addColorStop(0, '#2a1113');
      runnerGrad.addColorStop(0.5, '#210e10');
      runnerGrad.addColorStop(1, '#170b0c');
      ctx.fillStyle = runnerGrad;
      ctx.fillRect(664, 268, 152, 575);
      ctx.strokeStyle = 'rgba(184, 147, 94, 0.36)';
      ctx.lineWidth = 2;
      ctx.strokeRect(670, 268, 140, 575);
      ctx.strokeStyle = 'rgba(140, 109, 70, 0.18)';
      ctx.lineWidth = 1;
      ctx.strokeRect(678, 274, 124, 563);

      // Chiseled Astrolabe & Probability Circle at Heart of Chamber (740, 495)
      const cx = 740;
      const cy = 495;
      ctx.save();
      ctx.strokeStyle = 'rgba(184, 147, 94, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 118, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(140, 109, 70, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 94, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
      ctx.stroke();

      // 12 Radial Astrolabe Ticks & Triad Seal (honoring the 3-door foundation)
      for (let i = 0; i < 12; i++) {
        const ang = (i * Math.PI) / 6;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * 94, cy + Math.sin(ang) * 94);
        ctx.lineTo(cx + Math.cos(ang) * 118, cy + Math.sin(ang) * 118);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(212, 175, 106, 0.19)';
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
        const px = cx + Math.cos(a) * 92;
        const py = cy + Math.sin(a) * 92;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Monumental North Sanctum Cliff Wall (y = 0..186)
      const northGrad = ctx.createLinearGradient(0, 0, 0, 188);
      northGrad.addColorStop(0, '#070606');
      northGrad.addColorStop(0.35, '#191614');
      northGrad.addColorStop(0.85, '#211d19');
      northGrad.addColorStop(1, '#0e0c0b');
      ctx.fillStyle = northGrad;
      ctx.fillRect(0, 0, WORLD_W, 188);

      // Carved Frieze Band & Ancient Wall Engravings across North Wall
      ctx.fillStyle = '#141210';
      ctx.fillRect(70, 34, WORLD_W - 140, 22);
      ctx.strokeStyle = 'rgba(154, 120, 76, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(70, 34, WORLD_W - 140, 22);

      // Engraved geometric runes along the frieze
      ctx.strokeStyle = 'rgba(212, 175, 106, 0.22)';
      for (let rx = 110; rx < WORLD_W - 110; rx += 36) {
        ctx.strokeRect(rx, 40, 10, 10);
        ctx.beginPath();
        ctx.moveTo(rx + 18, 39);
        ctx.lineTo(rx + 24, 51);
        ctx.lineTo(rx + 12, 51);
        ctx.closePath();
        ctx.stroke();
      }

      // Hanging Iron Chains along the North Sanctum Wall
      [175, 315, 1165, 1305].forEach((chX, idx) => {
        const len = idx % 2 === 0 ? 115 : 88;
        ctx.strokeStyle = 'rgba(0,0,0,0.65)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(chX + 3, 22);
        ctx.lineTo(chX + 3, 22 + len);
        ctx.stroke();

        ctx.strokeStyle = '#5c5349';
        ctx.lineWidth = 2;
        for (let ly = 24; ly < 22 + len; ly += 11) {
          ctx.strokeRect(chX - 2.5, ly, 5, 8);
        }
      });

      // Massive Perimeter Stone Walls (West, East, South) with beveled depth
      ctx.fillStyle = '#090808';
      ctx.fillRect(0, 0, 92, WORLD_H);
      ctx.fillRect(WORLD_W - 92, 0, 92, WORLD_H);
      ctx.fillRect(0, WORLD_H - 72, WORLD_W, 72);

      ctx.strokeStyle = '#3a322a';
      ctx.lineWidth = 3;
      ctx.strokeRect(92, 184, WORLD_W - 184, WORLD_H - 256);

      // West Wing: Sunken Dark-Water Reflection Basin & Mossy Stones
      ctx.fillStyle = '#070c10';
      ctx.fillRect(168, 285, 118, 175);
      const waterGrad = ctx.createLinearGradient(168, 285, 286, 460);
      waterGrad.addColorStop(0, 'rgba(26, 42, 52, 0.75)');
      waterGrad.addColorStop(0.5, 'rgba(12, 20, 26, 0.9)');
      waterGrad.addColorStop(1, 'rgba(212, 175, 106, 0.08)');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(172, 289, 110, 167);
      ctx.strokeStyle = '#3d352b';
      ctx.lineWidth = 3;
      ctx.strokeRect(168, 285, 118, 175);
      // Subtle water ripple glints
      ctx.strokeStyle = 'rgba(228, 220, 203, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(190, 330);
      ctx.lineTo(245, 330);
      ctx.moveTo(205, 385);
      ctx.lineTo(265, 385);
      ctx.moveTo(188, 425);
      ctx.lineTo(232, 425);
      ctx.stroke();

      // East Wing: Ancient Fallen Armory & Iron Floor Grate
      ctx.fillStyle = '#090808';
      ctx.fillRect(1194, 295, 110, 150);
      ctx.strokeStyle = '#4a3f34';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(1194, 295, 110, 150);
      for (let gx = 1210; gx < 1295; gx += 16) {
        ctx.beginPath();
        ctx.moveTo(gx, 297);
        ctx.lineTo(gx, 443);
        ctx.stroke();
      }
      // Crossed bronze spears & weathered round shield beside the grate
      ctx.strokeStyle = '#8c6d46';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(1210, 315);
      ctx.lineTo(1288, 425);
      ctx.moveTo(1288, 315);
      ctx.lineTo(1210, 425);
      ctx.stroke();
      ctx.fillStyle = '#292018';
      ctx.beginPath();
      ctx.arc(1249, 370, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b8935e';
      ctx.stroke();

      // Glowing Golden Waystone Footprints along Runner guiding player North
      [735, 675, 615, 345, 295].forEach((wy) => {
        ctx.fillStyle = 'rgba(212, 175, 106, 0.16)';
        ctx.beginPath();
        ctx.arc(740, wy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Scattered rubble & bone/stone fragments in shadowy corners
      const debrisSpots = [
        [135, 225],
        [148, 236],
        [1330, 220],
        [1352, 238],
        [140, 810],
        [1325, 805],
      ];
      debrisSpots.forEach(([dx, dy]) => {
        ctx.fillStyle = '#25211d';
        ctx.beginPath();
        ctx.arc(dx, dy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1a1714';
        ctx.fillRect(dx + 7, dy - 3, 9, 6);
      });

      canvasTex.refresh();
    }
  }

  private buildUndergroundArchitecture() {
    this.staticLights = [];
    this.candleFlames = [];

    // Base high-detail stone floor & elevation
    this.add.image(WORLD_W / 2, WORLD_H / 2, 'tex_sanctum_floor').setDepth(0);

    this.walls = this.physics.add.staticGroup();

    // Four Monumental Fluted Columns with Iron Torch Sconces
    const columnCoords: Array<[number, number]> = [
      [350, 415],
      [1130, 415],
      [350, 685],
      [1130, 685],
    ];
    columnCoords.forEach(([cx, cy], idx) => {
      const col = this.walls.create(cx, cy, 'tex_ancient_column') as Phaser.Physics.Arcade.Sprite;
      col.setDepth(14);
      col.body?.setSize(52, 52);

      this.spawnCandleCluster(cx, cy + 28, 3, idx);
      this.staticLights.push({
        x: cx,
        y: cy + 20,
        radius: 155,
        intensity: 0.85,
        phase: idx * 1.4,
      });
    });

    // Broken Ancient Statues in West & East Vaulted Alcoves
    const statueCoords: Array<[number, number]> = [
      [162, 545],
      [1318, 545],
    ];
    statueCoords.forEach(([sx, sy], idx) => {
      const st = this.walls.create(sx, sy, 'tex_broken_statue') as Phaser.Physics.Arcade.Sprite;
      st.setDepth(13);
      st.body?.setSize(48, 44);
      this.spawnCandleCluster(sx + (idx === 0 ? 28 : -28), sy + 26, 2, idx + 4);
      this.staticLights.push({
        x: sx,
        y: sy + 18,
        radius: 110,
        intensity: 0.55,
        phase: idx * 2.1,
      });
    });

    // Ritual Candle Clusters flanking Southern Entrance & Central Astrolabe
    this.spawnCandleCluster(648, 822, 3, 7);
    this.spawnCandleCluster(832, 822, 3, 8);
    this.staticLights.push({ x: 648, y: 820, radius: 115, intensity: 0.65, phase: 0.7 });
    this.staticLights.push({ x: 832, y: 820, radius: 115, intensity: 0.65, phase: 2.3 });

    // Mysterious Multi-Frame Veiled Ghost Apparition beside the Astrolabe
    this.ghostContainer = this.add.container(740, 442).setDepth(18);
    const ghostShadow = this.add.ellipse(0, 48, 44, 14, 0x000000, 0.52);
    const ghostMist = this.add
      .image(0, 0, 'tex_glow_ghost')
      .setDisplaySize(175, 175)
      .setAlpha(0.45)
      .setBlendMode(Phaser.BlendModes.ADD);

    this.ghostSprite = this.add
      .image(0, 0, 'tex_ghost_0')
      .setDisplaySize(96, 118);

    this.ghostContainer.add([ghostShadow, ghostMist, this.ghostSprite]);
    this.ghostContainer.setSize(76, 108);
    this.ghostContainer.setInteractive({ useHandCursor: true });
    this.ghostContainer.on('pointerdown', () => {
      if (!this.syncData?.inputLocked) this.callbacks.onInteractGhost();
    });

    this.tweens.add({
      targets: this.ghostContainer,
      y: 433,
      duration: 2400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.staticLights.push({
      x: 740,
      y: 445,
      radius: 135,
      intensity: 0.62,
      phase: 1.1,
    });

    // Unsealed Spiral Stone Staircase (appears when floor is resolved)
    this.stairsContainer = this.add.container(740, 595).setDepth(15).setVisible(false);
    const stairGlow = this.add
      .image(0, 0, 'tex_glow_gold')
      .setDisplaySize(150, 150)
      .setAlpha(0.55)
      .setBlendMode(Phaser.BlendModes.ADD);
    const stairArt = this.add.graphics();
    stairArt.fillStyle(0x090807, 0.96);
    stairArt.fillCircle(0, 0, 34);
    stairArt.lineStyle(2.5, 0xb8935e, 0.92);
    stairArt.strokeCircle(0, 0, 34);
    stairArt.lineStyle(1.4, 0x785c3a, 0.75);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      stairArt.lineBetween(0, 0, Math.cos(a) * 32, Math.sin(a) * 32);
    }
    stairArt.fillStyle(0x040405, 1);
    stairArt.fillCircle(0, 0, 12);
    this.stairsContainer.add([stairGlow, stairArt]);
    this.stairsContainer.setSize(72, 72);
    this.stairsContainer.setInteractive({ useHandCursor: true });
    this.stairsContainer.on('pointerdown', () => {
      if (!this.syncData?.inputLocked && this.syncData.session.phase === 'resolved') {
        this.callbacks.onInteractStairs();
      }
    });
  }

  private spawnCandleCluster(cx: number, cy: number, count: number, seedIdx: number) {
    const g = this.add.graphics().setDepth(15);
    for (let i = 0; i < count; i++) {
      const ox = (i - (count - 1) / 2) * 8 + (hash2d(seedIdx, i) - 0.5) * 3;
      const oy = (hash2d(i, seedIdx) - 0.5) * 5;
      const h = 7 + Math.floor(hash2d(seedIdx + i, 9) * 6);
      // Melted wax pool & tallow cylinder
      g.fillStyle(0x2a241e, 0.85);
      g.fillEllipse(cx + ox, cy + oy + 1, 7, 3);
      g.fillStyle(0xd5c7b2, 0.95);
      g.fillRect(cx + ox - 1.6, cy + oy - h, 3.2, h);

      const flame = this.add
        .circle(cx + ox, cy + oy - h - 2.2, 2.0, 0xfef3c7, 0.95)
        .setDepth(16);
      const halo = this.add
        .image(cx + ox, cy + oy - h - 2.2, 'tex_glow_amber')
        .setDisplaySize(42, 42)
        .setAlpha(0.42)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(16);
      this.candleFlames.push({ sprite: flame, baseY: cy + oy - h - 2.2, phase: seedIdx + i * 1.3 });
    }
  }

  private mapPickupCoords(p: ExplorePickup): { x: number; y: number } {
    if (p.kind === 'lore') return { x: 475, y: 660 };
    if (p.kind === 'chest') return { x: 1005, y: 660 };
    if (p.kind === 'shrine') return { x: 740, y: 705 };
    return {
      x: Math.round((p.x / 920) * WORLD_W),
      y: Math.round((p.y / 560) * WORLD_H),
    };
  }

  private rebuildRoomForLevel() {
    this.doorContainers.forEach((c) => c.destroy());
    this.doorContainers.clear();
    this.pickupContainers.forEach((entry) => entry.container.destroy());
    this.pickupContainers.clear();
    this.doorLightSources = [];

    const { doors, pickups } = this.syncData.session;
    const count = doors.length;
    const minX = count <= 3 ? 390 : count === 4 ? 310 : 255;
    const maxX = WORLD_W - minX;
    const stepX = count > 1 ? (maxX - minX) / (count - 1) : 0;

    doors.forEach((door, idx) => {
      const x = count === 1 ? WORLD_W / 2 : minX + door.position * stepX;
      const y = 148;
      const container = this.createArchitecturalDoor(door, x, y);
      this.doorContainers.set(door.door_id, container);
      this.doorLightSources.push({
        x,
        y: y + 36,
        radius: 138,
        intensity: 0.78,
        phase: idx * 1.1,
      });
    });

    pickups.forEach((p) => {
      const pos = this.mapPickupCoords(p);
      const container = this.createArtifactVisual(p, pos.x, pos.y);
      this.pickupContainers.set(p.pickup_id, { container, x: pos.x, y: pos.y });
    });

    this.refreshDynamicEntities();
  }

  private createArchitecturalDoor(
    door: PublicDoorState,
    x: number,
    y: number,
  ): Phaser.GameObjects.Container {
    const c = this.add.container(x, y).setDepth(12);
    const lower = door.title.toLowerCase();

    // Soft feathered threshold brazier glow (no hard circle edge)
    const glow = this.add
      .image(0, 14, 'tex_glow_amber')
      .setDisplaySize(165, 165)
      .setAlpha(0.32)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setName('glow');

    // Deep interior doorway void (visible when leaves swing open)
    const abyss = this.add.graphics().setName('abyss');
    abyss.fillStyle(0x040405, 1);
    abyss.fillRoundedRect(-38, -56, 76, 126, { tl: 36, tr: 36, bl: 2, br: 2 });

    // Outcome interior light/emblem inside doorway
    const interior = this.add.graphics().setName('interior').setAlpha(0);

    // Physical Left & Right Heavy Ancient Door Leaves
    const leftLeaf = this.add.container(-19, 8).setName('leftLeaf');
    const rightLeaf = this.add.container(19, 8).setName('rightLeaf');

    const drawLeaf = (isLeft: boolean) => {
      const lg = this.add.graphics();
      const baseWood = lower.includes('mirror')
        ? 0x16191d
        : lower.includes('bone')
        ? 0x26211c
        : 0x1c1511;
      lg.fillStyle(baseWood, 1);
      if (isLeft) {
        lg.fillRoundedRect(-19, -62, 38, 124, { tl: 32, tr: 0, bl: 0, br: 0 });
        lg.lineStyle(1.4, 0x5c4832, 0.9);
        lg.strokeRoundedRect(-19, -62, 38, 124, { tl: 32, tr: 0, bl: 0, br: 0 });
      } else {
        lg.fillRoundedRect(-19, -62, 38, 124, { tl: 0, tr: 32, bl: 0, br: 0 });
        lg.lineStyle(1.4, 0x5c4832, 0.9);
        lg.strokeRoundedRect(-19, -62, 38, 124, { tl: 0, tr: 32, bl: 0, br: 0 });
      }

      // Distinct per-door craftsmanship!
      if (lower.includes('ash')) {
        // Iron straps & ember cracks
        lg.fillStyle(0x2d241c, 1);
        lg.fillRect(-18, -22, 36, 6);
        lg.fillRect(-18, 28, 36, 6);
        lg.lineStyle(1, 0xd97706, 0.45);
        lg.lineBetween(-8, 42, -2, 58);
      } else if (lower.includes('mirror')) {
        // Obsidian mirror inset & diagonal sheen
        lg.fillStyle(0x111518, 1);
        lg.lineStyle(1.2, 0x9a784c, 0.8);
        lg.fillRect(-13, -38, 26, 86);
        lg.strokeRect(-13, -38, 26, 86);
        lg.lineStyle(1, 0xe4dccb, 0.22);
        lg.lineBetween(-9, -30, 9, 28);
      } else if (lower.includes('bone')) {
        // Carved ossuary ribs
        lg.lineStyle(1.6, 0xa89f8d, 0.55);
        [-28, -8, 12, 32].forEach((ry) => {
          lg.lineBetween(-14, ry, 14, ry + (isLeft ? 5 : -5));
        });
      } else {
        // Wrought bronze lattice
        lg.lineStyle(1.2, 0x8c6d46, 0.6);
        lg.lineBetween(-14, -36, 14, 42);
        lg.lineBetween(14, -36, -14, 42);
      }

      // Brass Ring Knocker near center seam
      lg.lineStyle(1.6, 0xd4af6a, 0.9);
      lg.strokeCircle(isLeft ? 10 : -10, 8, 4.2);
      return lg;
    };

    leftLeaf.add(drawLeaf(true));
    rightLeaf.add(drawLeaf(false));

    // Massive Chiseled Stone Archway Surround & Keystone (sits IN FRONT of door edges!)
    const stoneArch = this.add.graphics().setName('stoneArch');
    stoneArch.lineStyle(11, 0x26221e, 1);
    stoneArch.strokeRoundedRect(-43, -61, 86, 132, { tl: 40, tr: 40, bl: 2, br: 2 });
    stoneArch.lineStyle(2, 0x785c3a, 0.85);
    stoneArch.strokeRoundedRect(-48, -66, 96, 138, { tl: 44, tr: 44, bl: 3, br: 3 });
    stoneArch.lineStyle(1.5, 0x4a4138, 0.9);
    stoneArch.strokeRoundedRect(-38, -56, 76, 126, { tl: 36, tr: 36, bl: 2, br: 2 });

    // Keystone & Threshold Slab
    stoneArch.fillStyle(0x2f2924, 1);
    stoneArch.fillRect(-10, -72, 20, 15);
    stoneArch.lineStyle(1.4, 0xb8935e, 0.85);
    stoneArch.strokeRect(-10, -72, 20, 15);
    stoneArch.fillStyle(0x1f1b18, 1);
    stoneArch.fillRect(-54, 68, 108, 9);
    stoneArch.strokeRect(-54, 68, 108, 9);

    // Flanking Iron Candelabras on each Door Jamb
    [-54, 54].forEach((jx) => {
      stoneArch.fillStyle(0xcbbba0, 0.95);
      stoneArch.fillRect(jx - 1.5, 52, 3, 14);
      stoneArch.fillStyle(0xfbbf24, 1);
      stoneArch.fillCircle(jx, 49, 2.4);
    });

    // Roman Numeral carved into Keystone & Sigil Medallion on Door
    const numText = this.add
      .text(0, -65, door.numeral, {
        fontFamily: 'Cinzel, serif',
        fontSize: '11px',
        color: '#eed6a1',
        fontStyle: '700',
      })
      .setOrigin(0.5)
      .setName('numeral');

    const sigilText = this.add
      .text(0, -16, door.sigil, {
        fontFamily: 'Cinzel, serif',
        fontSize: '21px',
        color: '#d4af6a',
      })
      .setOrigin(0.5)
      .setName('sigil');

    const stateTag = this.add
      .text(0, 86, door.title, {
        fontFamily: '"Cormorant Garamond", Georgia, serif',
        fontSize: '13px',
        color: '#a89f8d',
        fontStyle: 'italic',
      })
      .setOrigin(0.5)
      .setName('tag');

    c.add([glow, abyss, interior, leftLeaf, rightLeaf, stoneArch, sigilText, numText, stateTag]);
    c.setSize(108, 152);
    c.setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => {
      if (!this.syncData?.inputLocked) {
        this.callbacks.onInteractDoor(door.door_id);
      }
    });

    return c;
  }

  private createArtifactVisual(
    p: ExplorePickup,
    x: number,
    y: number,
  ): Phaser.GameObjects.Container {
    const c = this.add.container(x, y).setDepth(14);
    const glowKey = p.kind === 'lore' ? 'tex_glow_ghost' : 'tex_glow_amber';
    const propKey =
      p.kind === 'lore'
        ? 'tex_prop_stele'
        : p.kind === 'chest'
        ? 'tex_prop_chest'
        : 'tex_prop_shrine';

    const aura = this.add
      .image(0, 4, glowKey)
      .setDisplaySize(120, 120)
      .setAlpha(0.38)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setName('aura');

    const monument = this.add
      .image(0, -6, propKey)
      .setDisplaySize(78, 82);

    // Subtle intuitive 1-word bronze hint label under uncollected items
    const shortHint =
      p.kind === 'chest' ? 'LOOT CHEST' : p.kind === 'shrine' ? 'HEAL' : 'CLUE';
    const hintText = this.add
      .text(0, 36, shortHint, {
        fontFamily: 'Cinzel, serif',
        fontSize: '10px',
        color: '#d4af6a',
      })
      .setOrigin(0.5)
      .setName('hintLabel');

    // Pulsing golden interaction ring so players instantly spot interactive props
    const ring = this.add.graphics().setName('ring');
    ring.lineStyle(1.2, 0xd4af6a, 0.45);
    ring.strokeCircle(0, 16, 26);

    c.add([aura, ring, monument, hintText]);
    c.setSize(68, 72);
    c.setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => {
      if (!this.syncData?.inputLocked && !p.collected) {
        this.callbacks.onInteractPickup(p.pickup_id);
      }
    });

    return c;
  }

  private refreshDynamicEntities() {
    const { doors, pickups, phase } = this.syncData.session;
    const count = doors.length;
    const minX = count <= 3 ? 390 : count === 4 ? 310 : 255;
    const maxX = WORLD_W - minX;
    const stepX = count > 1 ? (maxX - minX) / (count - 1) : 0;

    doors.forEach((door, idx) => {
      const c = this.doorContainers.get(door.door_id);
      if (!c) return;

      const targetX = count === 1 ? WORLD_W / 2 : minX + door.position * stepX;
      if (this.doorLightSources[idx]) {
        this.doorLightSources[idx].x = targetX;
      }

      this.tweens.add({
        targets: c,
        x: targetX,
        duration: 620,
        ease: 'Cubic.easeInOut',
      });

      const glow = c.getByName('glow') as Phaser.GameObjects.Image;
      const leftLeaf = c.getByName('leftLeaf') as Phaser.GameObjects.Container;
      const rightLeaf = c.getByName('rightLeaf') as Phaser.GameObjects.Container;
      const sigil = c.getByName('sigil') as Phaser.GameObjects.Text;
      const interior = c.getByName('interior') as Phaser.GameObjects.Graphics;
      const tag = c.getByName('tag') as Phaser.GameObjects.Text;

      interior.clear();

      if (door.is_opened) {
        this.tweens.add({ targets: leftLeaf, x: -31, scaleX: 0.24, duration: 480 });
        this.tweens.add({ targets: rightLeaf, x: 31, scaleX: 0.24, duration: 480 });
        sigil.setVisible(false);
        interior.setAlpha(1);

        if (door.outcome === 'prize') {
          interior.fillStyle(0xf3dfa8, 0.26);
          interior.fillCircle(0, 6, 26);
          interior.lineStyle(2, 0xeed6a1, 0.95);
          interior.strokeCircle(0, -6, 8);
          interior.lineBetween(0, 2, 0, 24);
          glow.setTexture('tex_glow_gold').setAlpha(0.65);
          tag.setText('Sanctuary Key').setColor('#f3dfa8');
        } else if (door.outcome === 'monster' || door.outcome === 'trap') {
          interior.fillStyle(0xb83239, 0.28);
          interior.fillCircle(0, 8, 24);
          interior.fillStyle(0xef4444, 1);
          interior.fillCircle(-8, 0, 2.5);
          interior.fillCircle(8, 0, 2.5);
          glow.setTexture('tex_glow_crimson').setAlpha(0.6);
          tag.setText(door.outcome === 'monster' ? 'Abyssal Beast' : 'Blood Snare').setColor('#e06c75');
        } else {
          glow.setTexture('tex_glow_amber').setAlpha(0.28);
          tag.setText(door.outcome === 'cache' ? 'Hidden Cache' : 'Hollow Ash').setColor('#a89f8d');
        }
      } else if (door.is_revealed) {
        this.tweens.add({ targets: leftLeaf, x: -29, scaleX: 0.3, duration: 440 });
        this.tweens.add({ targets: rightLeaf, x: 29, scaleX: 0.3, duration: 440 });
        sigil.setVisible(false);
        glow.setTexture('tex_glow_ghost').setAlpha(0.1);
        tag.setText('Beast Banished').setColor('#6e6659');
      } else if (door.revealed_hint) {
        leftLeaf.setPosition(-19, 8).setScale(1, 1);
        rightLeaf.setPosition(19, 8).setScale(1, 1);
        sigil.setVisible(true).setColor('#e06c75');
        glow.setTexture('tex_glow_crimson').setAlpha(0.45);
        tag.setText('Blood Omen — No Key').setColor('#e06c75');
      } else if (door.is_player_choice) {
        leftLeaf.setPosition(-19, 8).setScale(1, 1);
        rightLeaf.setPosition(19, 8).setScale(1, 1);
        sigil.setVisible(true).setColor('#f3dfa8');
        glow.setTexture('tex_glow_gold').setAlpha(0.52);
        tag.setText(`${door.title} · Marked`).setColor('#eed6a1');
      } else {
        leftLeaf.setPosition(-19, 8).setScale(1, 1);
        rightLeaf.setPosition(19, 8).setScale(1, 1);
        sigil.setVisible(true).setColor('#d4af6a');
        glow.setTexture('tex_glow_amber').setAlpha(0.32);
        tag.setText(door.title).setColor('#a89f8d');
      }
    });

    pickups.forEach((p) => {
      const entry = this.pickupContainers.get(p.pickup_id);
      if (!entry) return;
      entry.container.setAlpha(p.collected ? 0.28 : 1);
      const aura = entry.container.getByName('aura') as Phaser.GameObjects.Image;
      const hintLabel = entry.container.getByName('hintLabel') as Phaser.GameObjects.Text;
      const ring = entry.container.getByName('ring') as Phaser.GameObjects.Graphics;
      if (aura) aura.setVisible(!p.collected);
      if (hintLabel) hintLabel.setVisible(!p.collected);
      if (ring) ring.setVisible(!p.collected);
    });

    if (this.stairsContainer) {
      this.stairsContainer.setVisible(phase === 'resolved');
    }
  }

  private findNearestTarget(): InteractTarget | null {
    if (!this.player || !this.syncData) return null;
    const px = this.player.x;
    const py = this.player.y;
    let bestDist = Infinity;
    let bestTarget: InteractTarget | null = null;

    const consider = (dist: number, limit: number, target: InteractTarget) => {
      if (dist < limit && dist < bestDist) {
        bestDist = dist;
        bestTarget = target;
      }
    };

    // 1. Ancient Doors along Northern Dais
    this.syncData.session.doors.forEach((d) => {
      const c = this.doorContainers.get(d.door_id);
      if (!c) return;
      const dist = Phaser.Math.Distance.Between(px, py, c.x, c.y + 68);
      const label =
        this.syncData.session.phase === 'pick_initial'
          ? `Touch ${d.numeral} · ${d.title}`
          : `Stand Before ${d.numeral} · ${d.title}`;
      consider(dist, 98, { type: 'door', id: d.door_id, label });
    });

    // 2. The Ghost Apparition
    if (this.ghostContainer) {
      const dist = Phaser.Math.Distance.Between(
        px,
        py,
        this.ghostContainer.x,
        this.ghostContainer.y + 12,
      );
      consider(dist, 84, {
        type: 'ghost',
        id: 'ghost',
        label: 'Speak with the Apparition',
      });
    }

    // 3. Reliquaries, Steles & Braziers
    this.syncData.session.pickups.forEach((p) => {
      if (p.collected) return;
      const entry = this.pickupContainers.get(p.pickup_id);
      if (!entry) return;
      const dist = Phaser.Math.Distance.Between(px, py, entry.x, entry.y);
      consider(dist, 76, {
        type: 'pickup',
        id: p.pickup_id,
        label: `Examine ${p.name}`,
      });
    });

    // 4. Spiral Descent Staircase
    if (this.syncData.session.phase === 'resolved' && this.stairsContainer) {
      const dist = Phaser.Math.Distance.Between(
        px,
        py,
        this.stairsContainer.x,
        this.stairsContainer.y,
      );
      consider(dist, 86, {
        type: 'stairs',
        id: 'stairs',
        label: 'Descend the Spiral Stair',
      });
    }

    return bestTarget;
  }

  private renderPromptPlaque(label: string) {
    this.promptLabelText.setText(label);
    const textW = Math.max(150, this.promptLabelText.width + 52);
    const halfW = textW / 2;

    this.promptBg.clear();
    this.promptBg.fillStyle(0x0b0a09, 0.92);
    this.promptBg.fillRoundedRect(-halfW, -15, textW, 30, 4);
    this.promptBg.lineStyle(1.2, 0x9a784c, 0.78);
    this.promptBg.strokeRoundedRect(-halfW, -15, textW, 30, 4);

    // Small bronze keycap frame for 'E'
    this.promptBg.fillStyle(0x1f1a15, 1);
    this.promptBg.fillRoundedRect(-halfW + 7, -10, 20, 20, 3);
    this.promptBg.lineStyle(1, 0xd4af6a, 0.8);
    this.promptBg.strokeRoundedRect(-halfW + 7, -10, 20, 20, 3);

    this.promptKeyText.setPosition(-halfW + 17, 0);
    this.promptLabelText.setPosition(11, 0);
  }

  private updateDarknessLightmap(time: number) {
    const ctx = this.darknessTex.context;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(4, 4, 5, 0.82)';
    ctx.fillRect(0, 0, LIGHT_W, LIGHT_H);

    ctx.globalCompositeOperation = 'destination-out';

    const punchLight = (wx: number, wy: number, radius: number, alpha: number) => {
      const lx = wx / LIGHT_SCALE;
      const ly = wy / LIGHT_SCALE;
      const lr = radius / LIGHT_SCALE;
      const grad = ctx.createRadialGradient(lx, ly, lr * 0.08, lx, ly, lr);
      grad.addColorStop(0, `rgba(0, 0, 0, ${Math.min(1, alpha)})`);
      grad.addColorStop(0.55, `rgba(0, 0, 0, ${Math.min(1, alpha * 0.58)})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.fill();
    };

    // 1. Player's Reactive Oil Lantern Pool
    const flicker = Math.sin(time * 0.011) * 5 + Math.cos(time * 0.023) * 3;
    punchLight(this.lanternLagX, this.lanternLagY, 275 + flicker, 0.97);

    // 2. Static Chamber Braziers, Statues & Ghost
    for (const sl of this.staticLights) {
      const f = Math.sin(time * 0.006 + sl.phase) * 6;
      punchLight(sl.x, sl.y, sl.radius + f, sl.intensity);
    }

    // 3. Door Archway Candelabras
    for (const dl of this.doorLightSources) {
      const f = Math.cos(time * 0.007 + dl.phase) * 5;
      punchLight(dl.x, dl.y, dl.radius + f, dl.intensity);
    }

    // 4. Spiral Staircase Glow when Unsealed
    if (this.stairsContainer?.visible) {
      punchLight(this.stairsContainer.x, this.stairsContainer.y, 145, 0.85);
    }

    this.darknessTex.refresh();
  }

  update(time: number, delta: number) {
    if (!this.player || !this.cursors || !this.wasd) return;

    // Animate drifting fog ribbons
    for (const f of this.fogLayers) {
      f.sprite.x += (f.vx * delta) / 1000;
      if (f.sprite.x > WORLD_W + 220) f.sprite.x = -220;
      if (f.sprite.x < -220) f.sprite.x = WORLD_W + 220;
    }

    // Animate embers & dust motes
    for (const m of this.dustMotes) {
      m.sprite.x += (m.vx * delta) / 1000;
      m.sprite.y += (m.vy * delta) / 1000;
      m.sprite.setAlpha(m.baseAlpha + Math.sin(time * 0.003 + m.phase) * 0.08);
      if (m.sprite.y < 150) m.sprite.y = WORLD_H - 85;
      if (m.sprite.x < 100) m.sprite.x = WORLD_W - 100;
      if (m.sprite.x > WORLD_W - 100) m.sprite.x = 100;
    }

    // Subtle candle flame flicker
    for (const cf of this.candleFlames) {
      cf.sprite.y = cf.baseY + Math.sin(time * 0.015 + cf.phase) * 0.6;
    }

    // Cycle Ghost spectral drapery frames smoothly
    this.ghostAnimTimer += delta;
    if (this.ghostAnimTimer > 280) {
      this.ghostAnimTimer = 0;
      this.ghostFrameIdx = (this.ghostFrameIdx + 1) % 4;
      if (this.ghostSprite) {
        this.ghostSprite.setTexture(`tex_ghost_${this.ghostFrameIdx}`);
      }
    }

    if (this.syncData?.inputLocked) {
      this.player.setVelocity(0, 0);
      this.player.setRotation(0);
      this.player.setTexture('tex_pilgrim_0');
      this.promptContainer.setVisible(false);
      this.updateDarknessLightmap(time);
      return;
    }

    const speed = 230;
    let vx = 0;
    let vy = 0;

    if (this.cursors.left.isDown || this.wasd.A.isDown) vx -= 1;
    if (this.cursors.right.isDown || this.wasd.D.isDown) vx += 1;
    if (this.cursors.up.isDown || this.wasd.W.isDown) vy -= 1;
    if (this.cursors.down.isDown || this.wasd.S.isDown) vy += 1;

    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      const nx = vx / len;
      const ny = vy / len;
      this.player.setVelocity(nx * speed, ny * speed);
      if (vx < -0.1) this.player.setFlipX(true);
      else if (vx > 0.1) this.player.setFlipX(false);

      // Cycle 4-frame boot & cloak stride animation
      this.walkAnimTimer += delta;
      if (this.walkAnimTimer > 115) {
        this.walkAnimTimer = 0;
        this.walkFrameIdx = (this.walkFrameIdx + 1) % 4;
        this.player.setTexture(`tex_pilgrim_${this.walkFrameIdx}`);
      }

      if (time - this.lastStepTime > 290) {
        this.lastStepTime = time;
        sfx.playStep();
      }
    } else {
      this.player.setVelocity(0, 0);
      if (this.walkFrameIdx !== 0) {
        this.walkFrameIdx = 0;
        this.player.setTexture('tex_pilgrim_0');
      }
    }

    this.playerShadow.setPosition(this.player.x - 1, this.player.y + 24);

    // Reactive lantern light physics: casts from handheld lantern & lags organically
    const targetLanternX = this.player.x + (this.player.flipX ? -22 : 22);
    const targetLanternY = this.player.y + 2;
    this.lanternLagX = Phaser.Math.Linear(this.lanternLagX, targetLanternX, 0.16);
    this.lanternLagY = Phaser.Math.Linear(this.lanternLagY, targetLanternY, 0.16);

    const pulse = Math.sin(time * 0.009) * 14;
    this.lanternWarmGlow.setPosition(this.lanternLagX, this.lanternLagY);
    this.lanternWarmGlow.setDisplaySize(375 + pulse, 375 + pulse);
    this.lanternCoreGlow.setPosition(this.lanternLagX, this.lanternLagY);

    this.updateDarknessLightmap(time);

    // Single understated contextual prompt only when close to an entity
    const nearby = this.findNearestTarget();
    const nextKey = nearby ? `${nearby.type}:${nearby.id}:${nearby.label}` : '';
    if (nextKey !== this.lastNearbyKey) {
      this.lastNearbyKey = nextKey;
      this.callbacks.onNearbyChange?.(nearby);
      if (nearby) {
        this.renderPromptPlaque(nearby.label);
      }
    }

    if (nearby) {
      this.promptContainer.setPosition(
        Phaser.Math.Clamp(this.player.x, 210, WORLD_W - 210),
        Math.max(195, this.player.y - 46),
      );
      this.promptContainer.setVisible(true);
    } else {
      this.promptContainer.setVisible(false);
    }
  }
}

export const HollowCanvas: React.FC<HollowCanvasProps> = ({
  session,
  inputLocked,
  onInteractDoor,
  onInteractGhost,
  onInteractPickup,
  onInteractStairs,
  onTogglePause,
  onNearbyChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<HollowExploreScene | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);

  const callbacksRef = useRef({
    onInteractDoor,
    onInteractGhost,
    onInteractPickup,
    onInteractStairs,
    onTogglePause,
    onNearbyChange,
  });
  callbacksRef.current = {
    onInteractDoor,
    onInteractGhost,
    onInteractPickup,
    onInteractStairs,
    onTogglePause,
    onNearbyChange,
  };

  useEffect(() => {
    if (!containerRef.current || gameRef.current) return;

    const scene = new HollowExploreScene();
    scene.initBindings(
      { session, inputLocked },
      {
        onInteractDoor: (id) => callbacksRef.current.onInteractDoor(id),
        onInteractGhost: () => callbacksRef.current.onInteractGhost(),
        onInteractPickup: (id) => callbacksRef.current.onInteractPickup(id),
        onInteractStairs: () => callbacksRef.current.onInteractStairs(),
        onTogglePause: () => callbacksRef.current.onTogglePause(),
        onNearbyChange: (t) => callbacksRef.current.onNearbyChange?.(t),
      },
    );

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: '#050506',
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { x: 0, y: 0 },
          debug: false,
        },
      },
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [scene],
    });

    sceneRef.current = scene;
    gameRef.current = game;

    return () => {
      game.destroy(true);
      gameRef.current = null;
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.updateSyncData({ session, inputLocked });
  }, [session, inputLocked]);

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden bg-[#050506]">
      <div ref={containerRef} className="w-full h-full" />
      {/* Subtle atmospheric edge vignette framing the full-bleed underground world */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_center,transparent_58%,rgba(3,3,4,0.72)_100%)]" />
    </div>
  );
};
