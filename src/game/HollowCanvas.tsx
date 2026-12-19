import React, { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { ExplorePickup, PublicDoorState, PublicGameSession } from '../types';
import { sfx } from '../audio';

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

class HollowExploreScene extends Phaser.Scene {
  private player!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private playerLantern!: Phaser.GameObjects.Arc;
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

  private doorContainers: Map<string, Phaser.GameObjects.Container> = new Map();
  private pickupContainers: Map<string, Phaser.GameObjects.Container> = new Map();
  private ghostContainer!: Phaser.GameObjects.Container;
  private stairsContainer!: Phaser.GameObjects.Container;
  private promptBox!: Phaser.GameObjects.Container;
  private promptText!: Phaser.GameObjects.Text;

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
    callbacks: HollowExploreScene['callbacks']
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
      // Reset player spawn at bottom ritual entrance on new floor
      if (this.player) {
        this.player.setPosition(460, 485);
      }
    } else {
      this.refreshDynamicEntities();
    }
  }

  create() {
    this.createProceduralTextures();
    this.buildStaticArchitecture();

    // Player Lantern Halo
    this.playerLantern = this.add
      .circle(460, 485, 135, 0xf59e0b, 0.08)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(4);

    this.tweens.add({
      targets: this.playerLantern,
      radius: { from: 128, to: 144 },
      alpha: { from: 0.065, to: 0.1 },
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Player Sprite
    this.player = this.physics.add.sprite(460, 485, 'tex_player');
    this.player.setDepth(20);
    this.player.setCollideWorldBounds(true);
    this.player.body.setSize(22, 22);
    this.player.body.setOffset(9, 14);

    this.physics.add.collider(this.player, this.walls);

    // Floating dust motes
    for (let i = 0; i < 26; i++) {
      const mote = this.add
        .circle(
          Phaser.Math.Between(80, 840),
          Phaser.Math.Between(90, 500),
          Phaser.Math.FloatBetween(1, 2.2),
          i % 2 === 0 ? 0xc4b5fd : 0xfde68a,
          Phaser.Math.FloatBetween(0.12, 0.32)
        )
        .setDepth(25);
      this.tweens.add({
        targets: mote,
        y: mote.y - Phaser.Math.Between(20, 55),
        x: mote.x + Phaser.Math.Between(-20, 20),
        alpha: { from: 0.08, to: 0.34 },
        duration: Phaser.Math.Between(2600, 5200),
        yoyo: true,
        repeat: -1,
      });
    }

    // Floating interaction prompt above player/target
    this.promptBox = this.add.container(460, 440).setDepth(50).setVisible(false);
    const bg = this.add
      .rectangle(0, 0, 270, 28, 0x090910, 0.9)
      .setStrokeStyle(1, 0x8b5cf6, 0.8);
    this.promptText = this.add
      .text(0, 0, '[E] Interact', {
        fontFamily: 'Inter, sans-serif',
        fontSize: '12px',
        color: '#e2e8f0',
        fontStyle: '600',
      })
      .setOrigin(0.5);
    this.promptBox.add([bg, this.promptText]);

    // Input setup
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
        const target = this.findNearestTarget();
        if (!target) return;
        if (target.type === 'door') this.callbacks.onInteractDoor(target.id);
        else if (target.type === 'ghost') this.callbacks.onInteractGhost();
        else if (target.type === 'pickup') this.callbacks.onInteractPickup(target.id);
        else if (target.type === 'stairs') this.callbacks.onInteractStairs();
      });

      this.wasd.ESC.on('down', () => {
        this.callbacks.onTogglePause();
      });
    }

    this.currentLevelNum = this.syncData.session.level.level_number;
    this.rebuildRoomForLevel();
  }

  private createProceduralTextures() {
    if (this.textures.exists('tex_player')) return;

    // Player texture (cloaked pilgrim with glowing amber lantern)
    const pg = this.make.graphics({ x: 0, y: 0 });
    pg.fillStyle(0x050509, 0.55);
    pg.fillEllipse(20, 35, 24, 10);
    // Cloak
    pg.fillStyle(0x312e81, 1);
    pg.fillTriangle(20, 6, 8, 34, 32, 34);
    pg.lineStyle(1.5, 0xa78bfa, 0.9);
    pg.strokeTriangle(20, 6, 8, 34, 32, 34);
    // Hood
    pg.fillStyle(0x1e1b4b, 1);
    pg.fillCircle(20, 12, 7);
    pg.fillStyle(0xe2e8f0, 0.9);
    pg.fillCircle(18, 12, 1.3);
    pg.fillCircle(22, 12, 1.3);
    // Lantern
    pg.fillStyle(0xf59e0b, 1);
    pg.fillCircle(31, 23, 4);
    pg.fillStyle(0xfef3c7, 1);
    pg.fillCircle(31, 23, 2);
    pg.generateTexture('tex_player', 40, 40);
    pg.destroy();

    // Wall block texture
    const wg = this.make.graphics({ x: 0, y: 0 });
    wg.fillStyle(0x12111c, 1);
    wg.fillRect(0, 0, 40, 40);
    wg.lineStyle(1, 0x27243d, 1);
    wg.strokeRect(1, 1, 38, 38);
    wg.fillStyle(0x1b192b, 1);
    wg.fillRect(4, 4, 14, 14);
    wg.fillRect(22, 20, 14, 14);
    wg.generateTexture('tex_wall', 40, 40);
    wg.destroy();

    // Pillar texture
    const pil = this.make.graphics({ x: 0, y: 0 });
    pil.fillStyle(0x191729, 1);
    pil.fillRoundedRect(0, 0, 44, 44, 6);
    pil.lineStyle(2, 0x3b3559, 1);
    pil.strokeRoundedRect(1, 1, 42, 42, 6);
    pil.lineStyle(1, 0x7c3aed, 0.35);
    pil.strokeCircle(22, 22, 11);
    pil.generateTexture('tex_pillar', 44, 44);
    pil.destroy();
  }

  private buildStaticArchitecture() {
    // Deep flagstone floor
    const floor = this.add.graphics().setDepth(0);
    floor.fillStyle(0x0b0b12, 1);
    floor.fillRect(0, 0, 920, 560);

    // Subtle stone tiles
    floor.lineStyle(1, 0x161524, 0.85);
    for (let x = 40; x < 880; x += 44) {
      floor.lineBetween(x, 60, x, 520);
    }
    for (let y = 60; y < 520; y += 44) {
      floor.lineBetween(40, y, 880, y);
    }

    // Central ritual carpet & arcane circle
    floor.fillStyle(0x1d1433, 0.65);
    floor.fillRect(412, 145, 96, 365);
    floor.lineStyle(1.5, 0x6d28d9, 0.4);
    floor.strokeRect(412, 145, 96, 365);

    floor.lineStyle(1.5, 0x7c3aed, 0.32);
    floor.strokeCircle(460, 295, 76);
    floor.strokeCircle(460, 295, 54);

    this.walls = this.physics.add.staticGroup();

    // Top sanctuary wall (thick for grand doors)
    for (let x = 20; x <= 900; x += 40) {
      this.walls.create(x, 20, 'tex_wall');
      this.walls.create(x, 60, 'tex_wall');
      this.walls.create(x, 540, 'tex_wall');
    }
    // Left and right corridor walls
    for (let y = 100; y <= 500; y += 40) {
      this.walls.create(20, y, 'tex_wall');
      this.walls.create(900, y, 'tex_wall');
    }

    // Four atmospheric corridor pillars with collision
    const pillarCoords = [
      [200, 250],
      [720, 250],
      [200, 385],
      [720, 385],
    ];
    pillarCoords.forEach(([px, py]) => {
      const p = this.walls.create(px, py, 'tex_pillar');
      p.setDepth(10);
      // Wall sconce torch glow on each pillar
      const sconce = this.add
        .circle(px, py - 10, 42, 0xf59e0b, 0.08)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(3);
      this.add.circle(px, py - 10, 4, 0xfbbf24, 0.95).setDepth(12);
      this.tweens.add({
        targets: sconce,
        alpha: { from: 0.05, to: 0.12 },
        scale: { from: 0.92, to: 1.08 },
        duration: 900 + Math.random() * 400,
        yoyo: true,
        repeat: -1,
      });
    });

    // Ghost Apparition NPC near central circle
    this.ghostContainer = this.add.container(460, 265).setDepth(18);
    const ghostAura = this.add
      .circle(0, 0, 30, 0xa855f7, 0.18)
      .setBlendMode(Phaser.BlendModes.ADD);
    const ghostBody = this.add.graphics();
    ghostBody.fillStyle(0x1e1b4b, 0.92);
    ghostBody.fillTriangle(0, -22, -15, 18, 15, 18);
    ghostBody.lineStyle(1.5, 0xc4b5fd, 0.85);
    ghostBody.strokeTriangle(0, -22, -15, 18, 15, 18);
    ghostBody.fillStyle(0xe9d5ff, 1);
    ghostBody.fillCircle(-4, -8, 2);
    ghostBody.fillCircle(4, -8, 2);
    const ghostLabel = this.add
      .text(0, -32, 'THE GHOST', {
        fontFamily: 'Cinzel, serif',
        fontSize: '10px',
        color: '#d8b4fe',
      })
      .setOrigin(0.5);
    this.ghostContainer.add([ghostAura, ghostBody, ghostLabel]);

    this.tweens.add({
      targets: this.ghostContainer,
      y: 259,
      duration: 1600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Descent Stairway Portal (shown when floor is resolved)
    this.stairsContainer = this.add.container(460, 360).setDepth(15).setVisible(false);
    const stairGlow = this.add
      .circle(0, 0, 36, 0x10b981, 0.22)
      .setBlendMode(Phaser.BlendModes.ADD);
    const stairGraphic = this.add.graphics();
    stairGraphic.fillStyle(0x064e3b, 0.9);
    stairGraphic.fillCircle(0, 0, 24);
    stairGraphic.lineStyle(2, 0x34d399, 0.95);
    stairGraphic.strokeCircle(0, 0, 24);
    stairGraphic.strokeCircle(0, 0, 15);
    const stairLabel = this.add
      .text(0, 33, 'SPIRAL DESCENT', {
        fontFamily: 'Cinzel, serif',
        fontSize: '10px',
        color: '#6ee7b7',
      })
      .setOrigin(0.5);
    this.stairsContainer.add([stairGlow, stairGraphic, stairLabel]);
  }

  private rebuildRoomForLevel() {
    this.doorContainers.forEach((c) => c.destroy());
    this.doorContainers.clear();
    this.pickupContainers.forEach((c) => c.destroy());
    this.pickupContainers.clear();

    const { doors, pickups } = this.syncData.session;
    const count = doors.length;
    const minX = 155;
    const maxX = 765;
    const stepX = count > 1 ? (maxX - minX) / (count - 1) : 0;

    doors.forEach((door) => {
      const x = count === 1 ? 460 : minX + door.position * stepX;
      const y = 92;
      const container = this.createDoorVisual(door, x, y);
      this.doorContainers.set(door.door_id, container);
    });

    pickups.forEach((p) => {
      const container = this.createPickupVisual(p);
      this.pickupContainers.set(p.pickup_id, container);
    });

    this.refreshDynamicEntities();
  }

  private createDoorVisual(door: PublicDoorState, x: number, y: number): Phaser.GameObjects.Container {
    const c = this.add.container(x, y).setDepth(14);
    const glow = this.add
      .circle(0, 6, 38, 0x8b5cf6, 0.14)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setName('glow');

    const frame = this.add.graphics().setName('frame');
    const leftLeaf = this.add.rectangle(-12, 4, 23, 52, 0x1e1b2e).setStrokeStyle(1.5, 0x64748b).setName('leftLeaf');
    const rightLeaf = this.add.rectangle(12, 4, 23, 52, 0x1e1b2e).setStrokeStyle(1.5, 0x64748b).setName('rightLeaf');

    frame.lineStyle(3, 0x94a3b8, 0.85);
    frame.strokeRoundedRect(-26, -24, 52, 56, 8);

    const sigilText = this.add
      .text(0, 0, door.sigil, {
        fontFamily: 'serif',
        fontSize: '20px',
        color: '#e9d5ff',
      })
      .setOrigin(0.5)
      .setName('sigil');

    const numText = this.add
      .text(0, -34, `${door.numeral}`, {
        fontFamily: 'Cinzel, serif',
        fontSize: '12px',
        color: '#cbd5e1',
        fontStyle: '700',
      })
      .setOrigin(0.5)
      .setName('numeral');

    const stateTag = this.add
      .text(0, 38, door.title.replace('Door of ', ''), {
        fontFamily: 'Inter, sans-serif',
        fontSize: '10px',
        color: '#94a3b8',
      })
      .setOrigin(0.5)
      .setName('tag');

    c.add([glow, leftLeaf, rightLeaf, frame, sigilText, numText, stateTag]);
    return c;
  }

  private createPickupVisual(p: ExplorePickup): Phaser.GameObjects.Container {
    const c = this.add.container(p.x, p.y).setDepth(13);
    const color =
      p.kind === 'chest' ? 0xf59e0b : p.kind === 'shrine' ? 0x38bdf8 : 0xa78bfa;
    const aura = this.add
      .circle(0, 0, 22, color, 0.16)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setName('aura');
    const box = this.add
      .rectangle(0, 0, 24, 20, 0x181826)
      .setStrokeStyle(1.5, color, 0.9);
    const icon = this.add
      .text(0, 0, p.kind === 'chest' ? '❖' : p.kind === 'shrine' ? '✦' : '§', {
        fontFamily: 'serif',
        fontSize: '14px',
        color: '#f8fafc',
      })
      .setOrigin(0.5);
    const lbl = this.add
      .text(0, 19, p.name, {
        fontFamily: 'Inter, sans-serif',
        fontSize: '9px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);
    c.add([aura, box, icon, lbl]);
    return c;
  }

  private refreshDynamicEntities() {
    const { doors, pickups, phase } = this.syncData.session;
    const count = doors.length;
    const minX = 155;
    const maxX = 765;
    const stepX = count > 1 ? (maxX - minX) / (count - 1) : 0;

    doors.forEach((door) => {
      const c = this.doorContainers.get(door.door_id);
      if (!c) return;

      const targetX = count === 1 ? 460 : minX + door.position * stepX;
      // Smoothly animate moving doors right inside Phaser corridor too!
      this.tweens.add({
        targets: c,
        x: targetX,
        duration: 550,
        ease: 'Cubic.easeInOut',
      });

      const glow = c.getByName('glow') as Phaser.GameObjects.Arc;
      const leftLeaf = c.getByName('leftLeaf') as Phaser.GameObjects.Rectangle;
      const rightLeaf = c.getByName('rightLeaf') as Phaser.GameObjects.Rectangle;
      const tag = c.getByName('tag') as Phaser.GameObjects.Text;

      if (door.is_opened) {
        // Animate door leaves swinging open
        this.tweens.add({
          targets: leftLeaf,
          x: -22,
          scaleX: 0.25,
          duration: 380,
        });
        this.tweens.add({
          targets: rightLeaf,
          x: 22,
          scaleX: 0.25,
          duration: 380,
        });
        const winColor =
          door.outcome === 'prize'
            ? 0xfbbf24
            : door.outcome === 'monster'
            ? 0xef4444
            : 0x94a3b8;
        glow.setFillStyle(winColor, 0.34);
        tag.setText(door.outcome ? door.outcome.toUpperCase() : 'OPENED');
        tag.setColor('#fde68a');
      } else if (door.is_revealed) {
        this.tweens.add({
          targets: leftLeaf,
          x: -20,
          scaleX: 0.35,
          duration: 350,
        });
        this.tweens.add({
          targets: rightLeaf,
          x: 20,
          scaleX: 0.35,
          duration: 350,
        });
        glow.setFillStyle(0x475569, 0.08);
        tag.setText('VOID REVEALED');
        tag.setColor('#64748b');
      } else if (door.is_player_choice) {
        leftLeaf.setPosition(-12, 4).setScale(1, 1);
        rightLeaf.setPosition(12, 4).setScale(1, 1);
        glow.setFillStyle(0xf59e0b, 0.3);
        tag.setText('YOUR CHOICE');
        tag.setColor('#fbbf24');
      } else {
        leftLeaf.setPosition(-12, 4).setScale(1, 1);
        rightLeaf.setPosition(12, 4).setScale(1, 1);
        glow.setFillStyle(0x8b5cf6, 0.15);
        tag.setText(door.title.replace('Door of ', ''));
        tag.setColor('#94a3b8');
      }
    });

    pickups.forEach((p) => {
      const c = this.pickupContainers.get(p.pickup_id);
      if (!c) return;
      c.setAlpha(p.collected ? 0.25 : 1);
      const aura = c.getByName('aura') as Phaser.GameObjects.Arc;
      if (aura) aura.setVisible(!p.collected);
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

    // Check doors
    this.syncData.session.doors.forEach((d) => {
      const c = this.doorContainers.get(d.door_id);
      if (!c) return;
      const dist = Phaser.Math.Distance.Between(px, py, c.x, c.y + 28);
      const verb =
        this.syncData.session.phase === 'pick_initial'
          ? `Claim ${d.numeral} · ${d.title}`
          : `Inspect Trial (${d.numeral} · ${d.title})`;
      consider(dist, 72, { type: 'door', id: d.door_id, label: `[E] ${verb}` });
    });

    // Check Ghost
    if (this.ghostContainer) {
      const dist = Phaser.Math.Distance.Between(
        px,
        py,
        this.ghostContainer.x,
        this.ghostContainer.y
      );
      consider(dist, 68, {
        type: 'ghost',
        id: 'ghost',
        label: '[E] Commune with The Ghost',
      });
    }

    // Check Pickups
    this.syncData.session.pickups.forEach((p) => {
      if (p.collected) return;
      const dist = Phaser.Math.Distance.Between(px, py, p.x, p.y);
      consider(dist, 58, {
        type: 'pickup',
        id: p.pickup_id,
        label: `[E] Examine ${p.name}`,
      });
    });

    // Check Stairs when resolved
    if (this.syncData.session.phase === 'resolved' && this.stairsContainer) {
      const dist = Phaser.Math.Distance.Between(
        px,
        py,
        this.stairsContainer.x,
        this.stairsContainer.y
      );
      consider(dist, 68, {
        type: 'stairs',
        id: 'stairs',
        label: '[E] Descend to Next Depth',
      });
    }

    return bestTarget;
  }

  update(time: number) {
    if (!this.player || !this.cursors || !this.wasd) return;

    if (this.syncData?.inputLocked) {
      this.player.setVelocity(0, 0);
      this.promptBox.setVisible(false);
      return;
    }

    const speed = 175;
    let vx = 0;
    let vy = 0;

    if (this.cursors.left.isDown || this.wasd.A.isDown) vx -= 1;
    if (this.cursors.right.isDown || this.wasd.D.isDown) vx += 1;
    if (this.cursors.up.isDown || this.wasd.W.isDown) vy -= 1;
    if (this.cursors.down.isDown || this.wasd.S.isDown) vy += 1;

    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      this.player.setVelocity((vx / len) * speed, (vy / len) * speed);
      if (time - this.lastStepTime > 290) {
        this.lastStepTime = time;
        sfx.playStep();
      }
    } else {
      this.player.setVelocity(0, 0);
    }

    this.playerLantern.setPosition(this.player.x, this.player.y);

    const nearby = this.findNearestTarget();
    const nextKey = nearby ? `${nearby.type}:${nearby.id}:${nearby.label}` : '';
    if (nextKey !== this.lastNearbyKey) {
      this.lastNearbyKey = nextKey;
      this.callbacks.onNearbyChange?.(nearby);
    }

    if (nearby) {
      this.promptText.setText(nearby.label);
      this.promptBox.setPosition(
        Phaser.Math.Clamp(this.player.x, 155, 765),
        Math.max(45, this.player.y - 38)
      );
      this.promptBox.setVisible(true);
    } else {
      this.promptBox.setVisible(false);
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
      }
    );

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: 920,
      height: 560,
      backgroundColor: '#07070b',
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { x: 0, y: 0 },
          debug: false,
        },
      },
      scale: {
        mode: Phaser.Scale.FIT,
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
    <div className="relative w-full h-full flex items-center justify-center">
      <div
        ref={containerRef}
        className="w-full max-w-[960px] aspect-[920/560] rounded-xl overflow-hidden border border-purple-950/70 shadow-[0_0_60px_rgba(88,28,135,0.22)]"
      />
      {/* Subtle radial vignette overlay */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_52%,rgba(5,5,9,0.78)_100%)]" />
    </div>
  );
};
