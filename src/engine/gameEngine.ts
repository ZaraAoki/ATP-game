import { DIFFICULTIES, RESPIRATION_STAGES } from '../data/respirationStages';
import {
  DifficultyId,
  HudSnapshot,
  SavedProgress,
  StageIndex,
  StageObjective,
  StageSummaryData,
} from '../types/game';
import { soundEngine } from '../utils/sound';

export const WORLD_W = 960;
export const WORLD_H = 600;

type ItemKind = 'o2' | 'co2_waste' | 'airflow' | 'cytoplasm_spark' | 'atp_orb';

interface WorldItem {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
}

interface Hazard {
  id: number;
  kind: 'dust' | 'mucus' | 'plaque' | 'stress';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
}

interface RedBloodCell {
  id: number;
  x: number;
  y: number;
  vx: number;
  hasO2: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
  color: string;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onStageComplete: (summary: StageSummaryData) => void;
  onGameOver: (summary: StageSummaryData) => void;
  onVictory: (summary: StageSummaryData) => void;
}

export class RespirationGameEngine {
  private callbacks: EngineCallbacks;
  private difficulty: DifficultyId = 'standard';
  private stageIndex: StageIndex = 0;
  private reducedMotion = false;

  // Player state
  private px = 140;
  private py = 300;
  private pvx = 0;
  private pvy = 0;
  private pRadius = 21;
  private invulnTimer = 0;
  private dashTimer = 0;
  private actionCooldown = 0;
  private trail: Array<{ x: number; y: number }> = [];

  // Input state
  private keys = new Set<string>();
  private pointerActive = false;
  private pointerX = 0;
  private pointerY = 0;
  private manualInhaleHeld = false;

  // Run & stage metrics
  private atpCount = 0;
  private atpStageStart = 0;
  private score = 0;
  private scoreStageStart = 0;
  private o2DeliveredTotal = 0;
  private co2ClearedTotal = 0;
  private h2oMadeTotal = 0;
  private integrity = 100;
  private combo = 1;
  private comboTimer = 0;
  private totalElapsed = 0;
  private stageElapsed = 0;
  private statusNote = 'Hold Space or drag the diaphragm down to inhale fresh O₂.';

  // Stage 0: Breathing In
  private diaphragmPull = 15; // 0..100
  private airVolumeGoal = 0; // 0..100
  private s0O2Inhaled = 0;
  private inhaleSoundTimer = 0;

  // Stage 1: Bronchi & Bronchioles
  private s1O2Collected = 0;

  // Stage 2: Alveoli Gas Exchange
  private carryingO2 = false;
  private s2O2Loaded = 0;
  private s2Co2Cleared = 0;
  private rbcs: RedBloodCell[] = [];
  private rbcSpawnTimer = 0;

  // Stage 3: Bloodstream Delivery
  private heartbeatPhase = 0; // 0..1 cycle
  private heartbeatWindowActive = false;
  private s3CheckpointsPassed = 0;
  private s3CheckpointsX = [310, 520, 720];
  private heartbeatSoundPlayed = false;

  // Stage 4: Cellular Respiration (Glucose + Oxygen)
  private s4SparkCollected = false;
  private s4O2Collected = 0;
  private s4MitoReactions = 0; // 0..3

  // Exit portal
  private portalReady = false;
  private portalX = 860;
  private portalY = 300;

  // Entities
  private nextId = 1;
  private items: WorldItem[] = [];
  private hazards: Hazard[] = [];
  private particles: Particle[] = [];
  private labels: FloatingText[] = [];
  private spawnTimer = 0;
  private hudEmitTimer = 0;
  private animTime = 0;
  private finishedStage = false;

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
  }

  public setReducedMotion(enabled: boolean) {
    this.reducedMotion = enabled;
  }

  public startNewRun(difficulty: DifficultyId) {
    this.startAtStage(0, difficulty);
  }

  public startAtStage(stage: StageIndex, difficulty: DifficultyId) {
    this.difficulty = difficulty;
    this.atpCount = 0;
    this.score = 0;
    this.o2DeliveredTotal = 0;
    this.co2ClearedTotal = 0;
    this.h2oMadeTotal = 0;
    this.integrity = 100;
    this.combo = 1;
    this.comboTimer = 0;
    this.totalElapsed = 0;
    this.setupStage(stage);
  }

  public restoreFromSaved(saved: SavedProgress) {
    this.difficulty = saved.difficulty;
    this.atpCount = saved.atpCount;
    this.score = saved.score;
    this.o2DeliveredTotal = saved.o2Delivered;
    this.co2ClearedTotal = saved.co2Cleared;
    this.h2oMadeTotal = saved.h2oMade;
    this.integrity = 100;
    this.combo = 1;
    this.comboTimer = 0;
    this.totalElapsed = saved.elapsedSeconds;
    this.setupStage(saved.stageIndex);
  }

  public getProgressSnapshot(): SavedProgress {
    return {
      stageIndex: this.stageIndex,
      difficulty: this.difficulty,
      atpCount: this.atpCount,
      score: this.score,
      o2Delivered: this.o2DeliveredTotal,
      co2Cleared: this.co2ClearedTotal,
      h2oMade: this.h2oMadeTotal,
      elapsedSeconds: Math.round(this.totalElapsed),
      updatedAtIso: new Date().toISOString(),
    };
  }

  public retryCurrentStage() {
    this.integrity = 100;
    this.atpCount = this.atpStageStart;
    this.score = this.scoreStageStart;
    this.setupStage(this.stageIndex);
  }

  public advanceToStage(nextStage: StageIndex) {
    this.setupStage(nextStage);
  }

  private setupStage(stage: StageIndex) {
    this.stageIndex = stage;
    this.atpStageStart = this.atpCount;
    this.scoreStageStart = this.score;
    this.stageElapsed = 0;
    this.finishedStage = false;
    this.portalReady = false;
    this.items = [];
    this.hazards = [];
    this.rbcs = [];
    this.particles = [];
    this.labels = [];
    this.trail = [];
    this.pvx = 0;
    this.pvy = 0;
    this.invulnTimer = 0.8;
    this.dashTimer = 0;
    this.actionCooldown = 0;
    this.manualInhaleHeld = false;

    const diff = DIFFICULTIES[this.difficulty];

    if (stage === 0) {
      // Stage 1: Breathing In (Diaphragm & Trachea)
      this.px = 480;
      this.py = 310;
      this.diaphragmPull = 15;
      this.airVolumeGoal = 0;
      this.s0O2Inhaled = 0;
      this.portalX = 480;
      this.portalY = 445;
      this.statusNote =
        'Hold Space or hold "Inhale" to pull the diaphragm down and catch 6 O₂!';

      for (let i = 0; i < 3; i++) {
        this.spawnItem('o2', 320 + i * 160, 180 + (i % 2) * 80, 0, 55);
      }
      this.spawnHazard('dust', 360, 240, 85 * diff.hazardSpeedMult, 45 * diff.hazardSpeedMult, 16);
      this.spawnHazard('dust', 600, 320, -90 * diff.hazardSpeedMult, 50 * diff.hazardSpeedMult, 16);
    } else if (stage === 1) {
      // Stage 2: Bronchi & Bronchioles
      this.px = 95;
      this.py = 300;
      this.s1O2Collected = 0;
      this.portalX = 875;
      this.portalY = 175;
      this.statusNote =
        'Steer O₂ through the splitting bronchi and bronchioles! Collect 6 O₂.';

      this.spawnItem('o2', 240, 250, 0, 0);
      this.spawnItem('o2', 390, 175, 0, 0);
      this.spawnItem('o2', 410, 420, 0, 0);
      this.spawnItem('o2', 595, 145, 0, 0);
      this.spawnItem('o2', 625, 445, 0, 0);
      this.spawnItem('o2', 755, 220, 0, 0);
      this.spawnItem('airflow', 310, 295, 0, 0);
      this.spawnItem('airflow', 640, 195, 0, 0);

      this.spawnHazard('mucus', 330, 200, 0, 85 * diff.hazardSpeedMult, 20);
      this.spawnHazard('mucus', 520, 390, 65 * diff.hazardSpeedMult, -70 * diff.hazardSpeedMult, 20);
      this.spawnHazard('mucus', 710, 300, -55 * diff.hazardSpeedMult, 85 * diff.hazardSpeedMult, 19);
    } else if (stage === 2) {
      // Stage 3: Alveoli Gas Exchange
      this.px = 480;
      this.py = 210;
      this.carryingO2 = false;
      this.s2O2Loaded = 0;
      this.s2Co2Cleared = 0;
      this.portalX = 870;
      this.portalY = 470;
      this.statusNote =
        'Grab O₂ in the Alveolus and drop it onto Red Blood Cells below! Clear CO₂ bubbles too.';

      for (let i = 0; i < 4; i++) {
        this.spawnItem('o2', 220 + i * 170, 150 + (i % 2) * 70, 18, 10);
      }
      for (let i = 0; i < 3; i++) {
        this.spawnItem('co2_waste', 250 + i * 210, 360, (i - 1) * 14, -18);
      }
      for (let i = 0; i < 3; i++) {
        this.rbcs.push({
          id: this.nextId++,
          x: 150 + i * 280,
          y: 470,
          vx: 88,
          hasO2: false,
        });
      }
    } else if (stage === 3) {
      // Stage 4: Bloodstream Delivery
      this.px = 100;
      this.py = 300;
      this.s3CheckpointsPassed = 0;
      this.heartbeatPhase = 0;
      this.portalX = 875;
      this.portalY = 300;
      this.statusNote =
        'Surf the bloodstream! Press Space on the glowing Heartbeat Pulse to surge forward.';

      for (let i = 0; i < 3; i++) {
        this.spawnItem('o2', 230 + i * 215, 220 + (i % 2) * 160, 0, 0);
      }
      this.spawnHazard('plaque', 260, 185, 0, 95 * diff.hazardSpeedMult, 21);
      this.spawnHazard('plaque', 450, 410, 0, -105 * diff.hazardSpeedMult, 22);
      this.spawnHazard('plaque', 630, 215, 0, 110 * diff.hazardSpeedMult, 21);
      this.spawnHazard('plaque', 760, 390, 0, -95 * diff.hazardSpeedMult, 19);
    } else {
      // Stage 5: Cellular Respiration (YOU ARE GLUCOSE!)
      this.px = 140;
      this.py = 300;
      this.s4SparkCollected = false;
      this.s4O2Collected = 0;
      this.s4MitoReactions = 0;
      this.portalX = 760;
      this.portalY = 300;
      this.statusNote =
        'You are Glucose! Grab the Cytoplasm Spark (+2 ATP) and collect 6 O₂ for the Mitochondria.';

      this.spawnItem('cytoplasm_spark', 280, 185, 0, 0);
      for (let i = 0; i < 6; i++) {
        this.spawnItem(
          'o2',
          150 + (i % 3) * 130,
          140 + Math.floor(i / 3) * 280,
          18,
          18
        );
      }
      this.spawnHazard('stress', 390, 280, 75 * diff.hazardSpeedMult, 115 * diff.hazardSpeedMult, 18);
      this.spawnHazard('stress', 610, 190, -85 * diff.hazardSpeedMult, 120 * diff.hazardSpeedMult, 18);
      this.spawnHazard('stress', 710, 420, 90 * diff.hazardSpeedMult, -95 * diff.hazardSpeedMult, 18);
    }

    this.emitHud();
  }

  public setKey(code: string, down: boolean) {
    if (down) {
      this.keys.add(code);
      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
        if (this.stageIndex !== 0) {
          this.triggerStageAction();
        }
      }
    } else {
      this.keys.delete(code);
    }
  }

  public setInhaleHeld(held: boolean) {
    this.manualInhaleHeld = held;
  }

  public setPointer(active: boolean, x = 0, y = 0) {
    this.pointerActive = active;
    this.pointerX = x;
    this.pointerY = y;
  }

  public triggerStageAction() {
    if (this.finishedStage) return;

    if (this.stageIndex === 0) {
      // Quick inhale pulse if clicked once
      this.diaphragmPull = Math.min(100, this.diaphragmPull + 24);
      soundEngine.playInhale();
      return;
    }

    if (this.stageIndex === 3) {
      // Heartbeat Pulse Surge
      if (this.actionCooldown <= 0) {
        const onBeat = this.heartbeatWindowActive;
        this.dashTimer = onBeat ? 0.34 : 0.18;
        this.actionCooldown = 1.05;
        this.invulnTimer = Math.max(this.invulnTimer, 0.32);
        this.pvx += onBeat ? 420 : 220;
        soundEngine.playHeartbeat();
        this.burstParticles(this.px, this.py, onBeat ? '#FBBF24' : '#38BDF8', 16);
        if (onBeat) {
          const pts = Math.round(90 * DIFFICULTIES[this.difficulty].scoreMult);
          this.score += pts;
          this.addFloatingLabel(this.px, this.py - 20, `Heartbeat Surge! +${pts}`, '#FDE047');
        }
      }
      return;
    }

    if (this.actionCooldown <= 0) {
      this.dashTimer = 0.22;
      this.actionCooldown = 1.65;
      this.invulnTimer = Math.max(this.invulnTimer, 0.28);
      soundEngine.playDash();
      this.burstParticles(
        this.px,
        this.py,
        this.stageIndex === 4 ? '#10B981' : '#38BDF8',
        12
      );
    }
  }

  private spawnItem(kind: ItemKind, x: number, y: number, vx = 0, vy = 0) {
    this.items.push({
      id: this.nextId++,
      kind,
      x,
      y,
      vx,
      vy,
      radius: kind === 'o2' ? 14 : 16,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private spawnHazard(
    kind: Hazard['kind'],
    x: number,
    y: number,
    vx: number,
    vy: number,
    radius: number
  ) {
    this.hazards.push({
      id: this.nextId++,
      kind,
      x,
      y,
      vx,
      vy,
      radius,
      angle: Math.random() * Math.PI * 2,
    });
  }

  private burstParticles(x: number, y: number, color: string, count = 14) {
    const actualCount = this.reducedMotion ? Math.min(4, count) : count;
    for (let i = 0; i < actualCount; i++) {
      const ang = (Math.PI * 2 * i) / actualCount + Math.random() * 0.4;
      const spd = (this.reducedMotion ? 25 : 45) + Math.random() * (this.reducedMotion ? 50 : 130);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        radius: 2.2 + Math.random() * 3,
        color,
      });
    }
  }

  private addFloatingLabel(x: number, y: number, text: string, color: string) {
    this.labels.push({
      x,
      y,
      text,
      color,
      life: 1.1,
      maxLife: 1.1,
    });
  }

  public update(dt: number) {
    if (this.finishedStage) return;
    const clampedDt = Math.min(dt, 0.05);
    this.animTime += clampedDt;
    this.totalElapsed += clampedDt;
    this.stageElapsed += clampedDt;

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - clampedDt);
    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - clampedDt);
    if (this.actionCooldown > 0) this.actionCooldown = Math.max(0, this.actionCooldown - clampedDt);
    if (this.comboTimer > 0) {
      this.comboTimer -= clampedDt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    // Movement vector from keys or pointer
    let ix = 0;
    let iy = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) ix -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) ix += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) iy -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) iy += 1;

    const pointerPullingDiaphragm =
      this.stageIndex === 0 && this.pointerActive && this.pointerY > 455;

    if (ix === 0 && iy === 0 && this.pointerActive && !pointerPullingDiaphragm) {
      const dx = this.pointerX - this.px;
      const dy = this.pointerY - this.py;
      const dist = Math.hypot(dx, dy);
      if (dist > 10) {
        ix = dx / dist;
        iy = dy / dist;
      }
    } else if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
    }

    const baseSpeed = this.dashTimer > 0 ? 560 : 290;
    const accel = this.dashTimer > 0 ? 20 : 11;
    this.pvx += (ix * baseSpeed - this.pvx) * Math.min(1, accel * clampedDt);
    this.pvy += (iy * baseSpeed - this.pvy) * Math.min(1, accel * clampedDt);

    this.px += this.pvx * clampedDt;
    this.py += this.pvy * clampedDt;

    // Stage-specific boundary clamping & mechanics
    this.updateStageSpecific(clampedDt, pointerPullingDiaphragm);

    this.trail.unshift({ x: this.px, y: this.py });
    if (this.trail.length > 13) this.trail.pop();

    // Update collectible items
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.phase += clampedDt * 2.5;
      item.x += item.vx * clampedDt;
      item.y += (item.vy + Math.sin(item.phase) * 12) * clampedDt;

      if (this.stageIndex === 0) {
        // Wrap or bounce O2 inside lung cavity
        if (item.y > 460) {
          item.y = 95;
          item.x = 260 + Math.random() * 440;
        }
        if (item.x < 190 || item.x > 770) item.vx *= -1;
      } else {
        if (item.x < 55 || item.x > WORLD_W - 55) item.vx *= -1;
        if (item.y < 60 || item.y > WORLD_H - 55) item.vy *= -1;
      }

      const hitRadius = this.pRadius + item.radius + 6;
      if (Math.hypot(item.x - this.px, item.y - this.py) < hitRadius) {
        this.handleItemPickup(item, i);
      }
    }

    // Update hazards
    for (const h of this.hazards) {
      h.angle += 2.2 * clampedDt;
      h.x += h.vx * clampedDt;
      h.y += h.vy * clampedDt;

      if (this.stageIndex === 0) {
        if (h.x < 210 || h.x > 750) h.vx *= -1;
        if (h.y < 140 || h.y > 455) h.vy *= -1;
      } else {
        if (h.x < 60 || h.x > WORLD_W - 60) h.vx *= -1;
        if (h.y < 70 || h.y > WORLD_H - 60) h.vy *= -1;
      }

      if (
        Math.hypot(h.x - this.px, h.y - this.py) < this.pRadius + h.radius - 3 &&
        this.invulnTimer <= 0
      ) {
        this.handleHazardHit(h);
      }
    }

    // Particles & floating text
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= clampedDt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.labels.length - 1; i >= 0; i--) {
      const l = this.labels[i];
      l.y -= 28 * clampedDt;
      l.life -= clampedDt;
      if (l.life <= 0) this.labels.splice(i, 1);
    }

    if (this.integrity <= 0) {
      this.integrity = 0;
      this.finishedStage = true;
      this.emitHud();
      this.callbacks.onGameOver(this.buildSummary());
      return;
    }

    this.hudEmitTimer += clampedDt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateStageSpecific(dt: number, pointerPullingDiaphragm: boolean) {
    const diff = DIFFICULTIES[this.difficulty];

    if (this.stageIndex === 0) {
      // Stage 1: Breathing In (Diaphragm & Trachea)
      this.px = Math.max(195, Math.min(765, this.px));
      this.py = Math.max(115, Math.min(460, this.py));

      const inhaling =
        this.keys.has('Space') || this.manualInhaleHeld || pointerPullingDiaphragm;

      if (inhaling) {
        this.diaphragmPull = Math.min(100, this.diaphragmPull + 58 * dt);
        this.airVolumeGoal = Math.min(100, this.airVolumeGoal + 24 * dt);
        this.inhaleSoundTimer -= dt;
        if (this.inhaleSoundTimer <= 0) {
          this.inhaleSoundTimer = 0.38;
          soundEngine.playInhale();
        }
      } else {
        this.diaphragmPull = Math.max(12, this.diaphragmPull - 22 * dt);
      }

      // Spawn fresh O2 down the trachea faster when inhaling
      this.spawnTimer += dt * (inhaling ? 2.1 : 0.7);
      const activeO2 = this.items.filter((it) => it.kind === 'o2').length;
      if (this.spawnTimer >= 1.25 && activeO2 < 6) {
        this.spawnTimer = 0;
        const speedY = inhaling ? 115 : 55;
        this.spawnItem('o2', 415 + Math.random() * 130, 82, (Math.random() - 0.5) * 90, speedY);
      }

      if (this.airVolumeGoal >= 100 && this.s0O2Inhaled >= 6 && !this.portalReady) {
        this.portalReady = true;
        soundEngine.playStageClear();
        this.statusNote = 'Lungs filled with fresh O₂! Enter the Bronchi Gateway below.';
      }
      if (this.portalReady && Math.hypot(this.px - this.portalX, this.py - this.portalY) < 44) {
        this.completeStage(false);
      }
    } else if (this.stageIndex === 1) {
      // Stage 2: Bronchi & Bronchioles
      // Airway narrowing floor/ceiling envelope
      const progress = Math.max(0, Math.min(1, (this.px - 60) / 820));
      const topWall = 60 + progress * 35;
      const botWall = 540 - progress * 35;
      this.px = Math.max(45, Math.min(WORLD_W - 45, this.px));
      this.py = Math.max(topWall, Math.min(botWall, this.py));

      // Central cartilage divider wall splitting into upper/lower bronchus
      if (this.px > 260 && this.px < 520 && Math.abs(this.py - 300) < 34) {
        this.py = this.py < 300 ? 266 : 334;
        this.pvy *= -0.3;
      }

      this.spawnTimer += dt;
      const activeO2 = this.items.filter((it) => it.kind === 'o2').length;
      if (this.spawnTimer >= 2.2 && this.s1O2Collected < 6 && activeO2 < 3) {
        this.spawnTimer = 0;
        this.spawnItem('o2', 260 + Math.random() * 520, 140 + Math.random() * 300, 0, 0);
      }

      if (this.s1O2Collected >= 6 && !this.portalReady) {
        this.portalReady = true;
        soundEngine.playStageClear();
        this.statusNote = 'Airways cleared! Guide O₂ into the Alveoli Air Sac on the right.';
      }
      if (this.portalReady && Math.hypot(this.px - this.portalX, this.py - this.portalY) < 46) {
        this.completeStage(false);
      }
    } else if (this.stageIndex === 2) {
      // Stage 3: Alveoli Gas Exchange
      this.px = Math.max(55, Math.min(WORLD_W - 55, this.px));
      this.py = Math.max(70, Math.min(525, this.py));

      // Move Red Blood Cells along bottom capillary (y = 475)
      for (let i = this.rbcs.length - 1; i >= 0; i--) {
        const rbc = this.rbcs[i];
        rbc.x += rbc.vx * dt;
        if (rbc.x > WORLD_W + 60) {
          this.rbcs.splice(i, 1);
          continue;
        }
        // Check O2 hand-off onto passing Red Blood Cell
        if (this.carryingO2 && !rbc.hasO2 && Math.hypot(this.px - rbc.x, this.py - rbc.y) < 48) {
          this.carryingO2 = false;
          rbc.hasO2 = true;
          this.s2O2Loaded += 1;
          this.o2DeliveredTotal += 1;
          const pts = Math.round(160 * diff.scoreMult);
          this.score += pts;
          soundEngine.playOxygen();
          this.burstParticles(rbc.x, rbc.y, '#38BDF8', 16);
          this.addFloatingLabel(rbc.x, rbc.y - 24, `O₂ Loaded! (${this.s2O2Loaded}/6)`, '#38BDF8');
        }
      }

      this.rbcSpawnTimer += dt;
      if (this.rbcSpawnTimer >= 2.1 && this.rbcs.length < 4) {
        this.rbcSpawnTimer = 0;
        this.rbcs.push({
          id: this.nextId++,
          x: -45,
          y: 472,
          vx: 90,
          hasO2: false,
        });
      }

      this.spawnTimer += dt;
      if (this.spawnTimer >= 1.8) {
        this.spawnTimer = 0;
        const o2Count = this.items.filter((it) => it.kind === 'o2').length;
        const co2Count = this.items.filter((it) => it.kind === 'co2_waste').length;
        if (o2Count < 4 && this.s2O2Loaded < 6) {
          this.spawnItem('o2', 160 + Math.random() * 640, 120 + Math.random() * 180, 15, 10);
        }
        if (co2Count < 3 && this.s2Co2Cleared < 4) {
          this.spawnItem('co2_waste', 160 + Math.random() * 640, 345, (Math.random() - 0.5) * 28, -22);
        }
      }

      if (this.s2O2Loaded >= 6 && this.s2Co2Cleared >= 4 && !this.portalReady) {
        this.portalReady = true;
        soundEngine.playStageClear();
        this.statusNote = 'Gas exchange complete! Enter the Bloodstream Capillary on the bottom right.';
      }
      if (this.portalReady && Math.hypot(this.px - this.portalX, this.py - this.portalY) < 48) {
        this.completeStage(false);
      }
    } else if (this.stageIndex === 3) {
      // Stage 4: Bloodstream Delivery
      this.px = Math.max(45, Math.min(WORLD_W - 45, this.px));
      this.py = Math.max(105, Math.min(495, this.py));

      // Gentle blood flow pushing right
      this.px += 38 * dt;

      // Heartbeat rhythm (~1.6s per beat)
      this.heartbeatPhase = (this.heartbeatPhase + dt * 0.62) % 1;
      this.heartbeatWindowActive = this.heartbeatPhase >= 0.72;
      if (this.heartbeatPhase >= 0.72 && !this.heartbeatSoundPlayed) {
        this.heartbeatSoundPlayed = true;
      } else if (this.heartbeatPhase < 0.5) {
        this.heartbeatSoundPlayed = false;
      }

      // Checkpoints across capillary
      if (
        this.s3CheckpointsPassed < 3 &&
        this.px >= this.s3CheckpointsX[this.s3CheckpointsPassed]
      ) {
        this.s3CheckpointsPassed += 1;
        soundEngine.playCheckpoint();
        const pts = Math.round(140 * diff.scoreMult);
        this.score += pts;
        this.addFloatingLabel(this.px, this.py - 24, `Capillary Checkpoint ${this.s3CheckpointsPassed}/3`, '#FBBF24');
      }

      if (this.s3CheckpointsPassed >= 3 && !this.portalReady) {
        this.portalReady = true;
        soundEngine.playStageClear();
        this.statusNote = 'Body cell reached! Dock at the waiting Cell Membrane on the right.';
      }
      if (this.portalReady && Math.hypot(this.px - this.portalX, this.py - this.portalY) < 52) {
        this.completeStage(false);
      }
    } else {
      // Stage 5: Cellular Respiration (YOU ARE GLUCOSE!)
      this.px = Math.max(45, Math.min(WORLD_W - 45, this.px));
      this.py = Math.max(60, Math.min(WORLD_H - 50, this.py));

      this.spawnTimer += dt;
      const o2Count = this.items.filter((it) => it.kind === 'o2').length;
      if (this.spawnTimer >= 1.8 && this.s4O2Collected < 6 && o2Count < 4) {
        this.spawnTimer = 0;
        this.spawnItem('o2', 110 + Math.random() * 340, 110 + Math.random() * 380, 16, 16);
      }

      // Mitochondrial reaction nodes once player has Spark + 6 O2
      if (this.s4SparkCollected && this.s4O2Collected >= 6 && !this.portalReady) {
        const mitoNodes = [
          { x: 560, y: 190 },
          { x: 760, y: 205 },
          { x: 675, y: 415 },
        ];
        if (this.s4MitoReactions < 3) {
          const target = mitoNodes[this.s4MitoReactions];
          if (Math.hypot(this.px - target.x, this.py - target.y) < 42) {
            this.s4MitoReactions += 1;
            this.atpCount += 10;
            this.co2ClearedTotal += 2;
            this.h2oMadeTotal += 2;
            const pts = Math.round(280 * diff.scoreMult);
            this.score += pts;
            soundEngine.playAtp();
            this.burstParticles(target.x, target.y, '#FBBF24', 22);
            this.addFloatingLabel(
              target.x,
              target.y - 16,
              `+10 ATP · +2 CO₂ · +2 H₂O!`,
              '#FDE047'
            );

            if (this.s4MitoReactions >= 3) {
              this.portalReady = true;
              soundEngine.playStageClear();
              this.statusNote =
                'Mitochondria charged! Enter the ATP Power Core to finish all 38 ATP!';
            }
          }
        }
      }

      if (this.portalReady && Math.hypot(this.px - this.portalX, this.py - this.portalY) < 48) {
        const finalBonusAtp = 38 - this.atpCount; // reaches full 38 ATP!
        this.atpCount += Math.max(0, finalBonusAtp);
        this.score += Math.round(600 * diff.scoreMult + this.integrity * 4);
        this.completeStage(true);
      }
    }
  }

  private handleItemPickup(item: WorldItem, idx: number) {
    const diff = DIFFICULTIES[this.difficulty];
    this.items.splice(idx, 1);

    if (item.kind === 'o2') {
      this.combo = Math.min(5, this.combo + 1);
      this.comboTimer = 5.0;
      const pts = Math.round(65 * this.combo * diff.scoreMult);
      this.score += pts;
      soundEngine.playOxygen();
      this.burstParticles(item.x, item.y, '#38BDF8', 14);

      if (this.stageIndex === 0) {
        this.s0O2Inhaled += 1;
        this.o2DeliveredTotal += 1;
        this.addFloatingLabel(item.x, item.y, `+O₂ (${this.s0O2Inhaled}/6)`, '#38BDF8');
      } else if (this.stageIndex === 1) {
        this.s1O2Collected += 1;
        this.o2DeliveredTotal += 1;
        this.addFloatingLabel(item.x, item.y, `+O₂ (${this.s1O2Collected}/6)`, '#38BDF8');
      } else if (this.stageIndex === 2) {
        this.carryingO2 = true;
        this.addFloatingLabel(item.x, item.y, 'Carrying O₂ → Deliver to Blood!', '#38BDF8');
      } else if (this.stageIndex === 3) {
        this.o2DeliveredTotal += 1;
        this.addFloatingLabel(item.x, item.y, `Bonus O₂ +${pts}`, '#38BDF8');
      } else {
        this.s4O2Collected += 1;
        this.o2DeliveredTotal += 1;
        this.addFloatingLabel(item.x, item.y, `O₂ Paired (${this.s4O2Collected}/6)`, '#38BDF8');
        if (this.s4SparkCollected && this.s4O2Collected >= 6) {
          this.statusNote =
            'Glucose + 6 O₂ ready! Enter the amber Mitochondrion and hit the 3 Power Nodes!';
        }
      }
    } else if (item.kind === 'co2_waste') {
      this.s2Co2Cleared += 1;
      this.co2ClearedTotal += 1;
      const pts = Math.round(110 * diff.scoreMult);
      this.score += pts;
      soundEngine.playBubbleClear();
      this.burstParticles(item.x, item.y, '#CBD5E1', 12);
      this.addFloatingLabel(item.x, item.y, `CO₂ Exhaled! (${this.s2Co2Cleared}/4)`, '#E2E8F0');
    } else if (item.kind === 'airflow') {
      this.dashTimer = 0.35;
      const pts = Math.round(90 * diff.scoreMult);
      this.score += pts;
      soundEngine.playDash();
      this.burstParticles(item.x, item.y, '#2DD4BF', 14);
      this.addFloatingLabel(item.x, item.y, 'Airflow Boost!', '#5EEAD4');
    } else if (item.kind === 'cytoplasm_spark') {
      this.s4SparkCollected = true;
      this.atpCount += 2;
      const pts = Math.round(180 * diff.scoreMult);
      this.score += pts;
      soundEngine.playAtp();
      this.burstParticles(item.x, item.y, '#FBBF24', 18);
      this.addFloatingLabel(item.x, item.y, 'Cytoplasm: +2 ATP!', '#FDE047');
      if (this.s4O2Collected >= 6) {
        this.statusNote =
          'Glucose + 6 O₂ ready! Enter the amber Mitochondrion and hit the 3 Power Nodes!';
      }
    }
  }

  private handleHazardHit(h: Hazard) {
    const diff = DIFFICULTIES[this.difficulty];
    const baseDmg = h.kind === 'dust' ? 14 : h.kind === 'mucus' ? 16 : 18;
    const dmg = Math.round(baseDmg * diff.damageMult);
    this.integrity = Math.max(0, this.integrity - dmg);
    this.combo = 1;
    this.invulnTimer = 1.05;
    soundEngine.playHit();
    this.burstParticles(this.px, this.py, '#EF4444', 16);

    const text =
      h.kind === 'dust'
        ? `Dust Speck! -${dmg}%`
        : h.kind === 'mucus'
        ? `Sticky Mucus! -${dmg}%`
        : h.kind === 'plaque'
        ? `Narrow Vessel! -${dmg}%`
        : `Cell Stress! -${dmg}%`;
    this.addFloatingLabel(this.px, this.py - 14, text, '#FCA5A5');
  }

  private completeStage(isVictory: boolean) {
    if (this.finishedStage) return;
    this.finishedStage = true;
    const diff = DIFFICULTIES[this.difficulty];
    this.score += Math.round((220 + this.integrity * 2) * diff.scoreMult);
    this.burstParticles(this.portalX, this.portalY, '#FBBF24', 30);

    if (isVictory) {
      soundEngine.playVictory();
    } else {
      soundEngine.playAtp();
    }

    const summary = this.buildSummary();
    this.emitHud();
    if (isVictory) {
      this.callbacks.onVictory(summary);
    } else {
      this.callbacks.onStageComplete(summary);
    }
  }

  private buildSummary(): StageSummaryData {
    return {
      stageIndex: this.stageIndex,
      stageName: RESPIRATION_STAGES[this.stageIndex].name,
      atpEarnedThisStage: this.atpCount - this.atpStageStart,
      totalAtp: this.atpCount,
      o2Delivered: this.o2DeliveredTotal,
      co2Cleared: this.co2ClearedTotal,
      h2oMade: this.h2oMadeTotal,
      stageScore: this.score - this.scoreStageStart,
      totalScore: this.score,
      integrity: Math.round(this.integrity),
      timeSeconds: Math.round(this.stageElapsed),
    };
  }

  public getObjectives(): StageObjective[] {
    if (this.stageIndex === 0) {
      return [
        {
          id: 'inhale',
          label: 'Fill Lungs (Pull Diaphragm)',
          current: Math.round(this.airVolumeGoal),
          target: 100,
          completed: this.airVolumeGoal >= 100,
        },
        {
          id: 'o2_in',
          label: 'Clean O₂ Inhaled',
          current: Math.min(6, this.s0O2Inhaled),
          target: 6,
          completed: this.s0O2Inhaled >= 6,
        },
      ];
    }
    if (this.stageIndex === 1) {
      return [
        {
          id: 'bronchi_o2',
          label: 'O₂ Gathered in Airways',
          current: Math.min(6, this.s1O2Collected),
          target: 6,
          completed: this.s1O2Collected >= 6,
        },
      ];
    }
    if (this.stageIndex === 2) {
      return [
        {
          id: 'o2_rbc',
          label: 'Load O₂ onto Red Blood Cells',
          current: Math.min(6, this.s2O2Loaded),
          target: 6,
          completed: this.s2O2Loaded >= 6,
        },
        {
          id: 'co2_out',
          label: 'Clear CO₂ Waste Bubbles',
          current: Math.min(4, this.s2Co2Cleared),
          target: 4,
          completed: this.s2Co2Cleared >= 4,
        },
      ];
    }
    if (this.stageIndex === 3) {
      return [
        {
          id: 'capillaries',
          label: 'Capillary Checkpoints',
          current: this.s3CheckpointsPassed,
          target: 3,
          completed: this.s3CheckpointsPassed >= 3,
        },
      ];
    }
    return [
      {
        id: 'spark',
        label: 'Cytoplasm Kickstart (+2 ATP)',
        current: this.s4SparkCollected ? 1 : 0,
        target: 1,
        completed: this.s4SparkCollected,
      },
      {
        id: 'pair_o2',
        label: 'Gather Delivered O₂',
        current: Math.min(6, this.s4O2Collected),
        target: 6,
        completed: this.s4O2Collected >= 6,
      },
      {
        id: 'mito',
        label: 'Mitochondria Energy Reactions',
        current: this.s4MitoReactions,
        target: 3,
        completed: this.s4MitoReactions >= 3,
      },
    ];
  }

  public getTotalTimeSeconds(): number {
    return Math.round(this.totalElapsed);
  }

  private emitHud() {
    const meta = RESPIRATION_STAGES[this.stageIndex];
    const actionButtonLabel =
      this.stageIndex === 0
        ? 'Inhale (Hold Space)'
        : this.stageIndex === 3
        ? 'Heartbeat Boost (Space)'
        : 'Dash (Space)';

    this.callbacks.onHudUpdate({
      stageIndex: this.stageIndex,
      playerRole: meta.playerRole,
      atpCount: this.atpCount,
      score: this.score,
      o2Delivered: this.o2DeliveredTotal,
      co2Cleared: this.co2ClearedTotal,
      h2oMade: this.h2oMadeTotal,
      integrity: Math.round(this.integrity),
      diaphragmPull: Math.round(this.diaphragmPull),
      heartbeatCharge: Math.round(this.heartbeatPhase * 100),
      actionCooldownRatio: Math.min(1, this.actionCooldown / 1.65),
      actionButtonLabel,
      combo: this.combo,
      statusNote: this.statusNote,
      objectives: this.getObjectives(),
      elapsedSeconds: Math.round(this.totalElapsed),
    });
  }

  // ==================== RENDERING ====================
  public render(ctx: CanvasRenderingContext2D) {
    ctx.save();
    this.drawStageBackdrop(ctx);
    this.drawItems(ctx);
    this.drawHazards(ctx);
    this.drawPortal(ctx);
    this.drawPlayer(ctx);
    this.drawParticlesAndLabels(ctx);
    ctx.restore();
  }

  private drawStageBackdrop(ctx: CanvasRenderingContext2D) {
    // Deep anatomical backdrop per stage
    const grad = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
    if (this.stageIndex <= 1) {
      grad.addColorStop(0, '#0C1F2E');
      grad.addColorStop(1, '#08111F');
    } else if (this.stageIndex === 2) {
      grad.addColorStop(0, '#0F2233');
      grad.addColorStop(0.65, '#1D1827');
      grad.addColorStop(1, '#26131D');
    } else if (this.stageIndex === 3) {
      grad.addColorStop(0, '#27111A');
      grad.addColorStop(1, '#120D1A');
    } else {
      grad.addColorStop(0, '#0D2622');
      grad.addColorStop(0.5, '#0E1C26');
      grad.addColorStop(1, '#261C12');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    if (this.stageIndex === 0) {
      // Trachea tube at top
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.lineWidth = 3;
      ctx.fillRect(405, 0, 150, 125);
      ctx.strokeRect(405, -2, 150, 127);

      // Ribcage / lung sac outline expanding with diaphragmPull
      const expand = (this.diaphragmPull / 100) * 35;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(175 - expand * 0.4, 118, 610 + expand * 0.8, 360 + expand * 0.35, 64);
      ctx.stroke();

      ctx.fillStyle = 'rgba(226, 232, 240, 0.65)';
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TRACHEA (AIRWAY)', 480, 32);

      // Interactive Diaphragm Muscle at bottom
      const dipY = 495 + (this.diaphragmPull / 100) * 48;
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(190, 505);
      ctx.quadraticCurveTo(480, dipY, 770, 505);
      ctx.stroke();

      ctx.fillStyle = '#A7F3D0';
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        `DIAPHRAGM (${Math.round(this.airVolumeGoal)}% INHALED) — HOLD SPACE OR DRAG DOWN`,
        480,
        575
      );
    } else if (this.stageIndex === 1) {
      // Branching Bronchi & Bronchioles tunnel lines
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(20, 60);
      ctx.lineTo(940, 95);
      ctx.moveTo(20, 540);
      ctx.lineTo(940, 505);
      ctx.stroke();

      // Central cartilage split
      ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(265, 272, 250, 56, 24);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('BRONCHI BRANCHING', 390, 304);
      ctx.fillText('BRONCHIOLE TUNNELS →', 720, 52);
    } else if (this.stageIndex === 2) {
      // Alveolus top zone + Capillary bottom zone
      ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.fillRect(0, 0, WORLD_W, 355);

      ctx.fillStyle = 'rgba(220, 38, 38, 0.16)';
      ctx.fillRect(0, 365, WORLD_W, 235);

      // Thin Alveolar-Capillary Membrane
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(30, 360);
      ctx.lineTo(930, 360);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('ALVEOLUS AIR SAC (O₂ IN · CO₂ OUT)', 32, 34);
      ctx.fillText('THIN CAPILLARY MEMBRANE', 32, 348);

      // Draw passing Red Blood Cells in the capillary
      for (const rbc of this.rbcs) {
        ctx.save();
        ctx.translate(rbc.x, rbc.y);
        ctx.fillStyle = rbc.hasO2 ? '#EF4444' : '#991B1B';
        ctx.strokeStyle = rbc.hasO2 ? '#FCA5A5' : '#7F1D1D';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, 30, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = rbc.hasO2 ? '#38BDF8' : '#E2E8F0';
        ctx.font = '700 10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(rbc.hasO2 ? 'RBC + O₂' : 'RBC (Needs O₂)', 0, 4);
        ctx.restore();
      }
    } else if (this.stageIndex === 3) {
      // Blood vessel walls
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 92);
      ctx.lineTo(WORLD_W, 92);
      ctx.moveTo(0, 508);
      ctx.lineTo(WORLD_W, 508);
      ctx.stroke();

      // Checkpoints
      this.s3CheckpointsX.forEach((cx, idx) => {
        const passed = idx < this.s3CheckpointsPassed;
        ctx.strokeStyle = passed ? 'rgba(16, 185, 129, 0.55)' : 'rgba(251, 191, 36, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(cx, 95);
        ctx.lineTo(cx, 505);
        ctx.stroke();
        ctx.setLineDash([]);
      });

      // Heartbeat rhythm indicator top-left
      const pulseR = 16 + (this.heartbeatWindowActive ? 6 : 0);
      ctx.beginPath();
      ctx.arc(62, 48, pulseR, 0, Math.PI * 2);
      ctx.fillStyle = this.heartbeatWindowActive
        ? 'rgba(251, 191, 36, 0.85)'
        : 'rgba(239, 68, 68, 0.35)';
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        this.heartbeatWindowActive ? 'HEARTBEAT PULSE! PRESS SPACE' : 'WAIT FOR BEAT…',
        94,
        52
      );
    } else {
      // Stage 5: Cytoplasm (Left) & Mitochondrion (Right)
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.3)';
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, WORLD_W - 48, WORLD_H - 48);

      ctx.fillStyle = 'rgba(167, 243, 208, 0.72)';
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('CYTOPLASM (CELL FLUID)', 46, 54);

      // Mitochondrion organelle shell
      ctx.fillStyle = 'rgba(217, 119, 6, 0.16)';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(455, 105, 455, 390, 145);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FDE68A';
      ctx.textAlign = 'center';
      ctx.fillText('MITOCHONDRION (CELL POWERHOUSE)', 682, 136);

      // 3 Mitochondrial Reaction Nodes when Glucose + 6 O2 ready
      if (this.s4SparkCollected && this.s4O2Collected >= 6 && !this.portalReady) {
        const mitoNodes = [
          { x: 560, y: 190 },
          { x: 760, y: 205 },
          { x: 675, y: 415 },
        ];
        mitoNodes.forEach((node, idx) => {
          const isNext = idx === this.s4MitoReactions;
          const done = idx < this.s4MitoReactions;
          ctx.beginPath();
          ctx.arc(node.x, node.y, isNext ? 26 + Math.sin(this.animTime * 6) * 3 : 18, 0, Math.PI * 2);
          ctx.fillStyle = isNext
            ? 'rgba(251, 191, 36, 0.9)'
            : done
            ? 'rgba(16, 185, 129, 0.5)'
            : 'rgba(30, 41, 59, 0.85)';
          ctx.fill();
          ctx.strokeStyle = isNext ? '#FEF08A' : '#64748B';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = isNext ? '#0F172A' : '#E2E8F0';
          ctx.font = '700 11px "IBM Plex Mono", monospace';
          ctx.fillText(`ATP ${idx + 1}`, node.x, node.y + 4);
        });
      }
    }
  }

  private drawItems(ctx: CanvasRenderingContext2D) {
    for (const item of this.items) {
      ctx.save();
      ctx.translate(item.x, item.y);

      if (item.kind === 'o2') {
        ctx.shadowColor = '#38BDF8';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#0EA5E9';
        ctx.strokeStyle = '#BAE6FD';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(-5, 0, 7.5, 0, Math.PI * 2);
        ctx.arc(5, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#F0F9FF';
        ctx.font = '600 10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('O₂', 0, -13);
      } else if (item.kind === 'co2_waste') {
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#F8FAFC';
        ctx.font = '600 10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('CO₂', 0, 4);
      } else if (item.kind === 'airflow') {
        ctx.strokeStyle = '#2DD4BF';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#99F6E4';
        ctx.font = '600 10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('AIR BOOST', 0, -22);
      } else if (item.kind === 'cytoplasm_spark') {
        ctx.shadowColor = '#FBBF24';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2;
        this.drawStar(ctx, 0, 0, 6, 16, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FEF3C7';
        ctx.font = '600 10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('+2 ATP SPARK', 0, -21);
      }
      ctx.restore();
    }
  }

  private drawHazards(ctx: CanvasRenderingContext2D) {
    for (const h of this.hazards) {
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.angle);
      ctx.fillStyle = h.kind === 'mucus' ? '#A16207' : '#DC2626';
      ctx.strokeStyle = h.kind === 'mucus' ? '#FDE047' : '#FCA5A5';
      ctx.lineWidth = 2;
      this.drawStar(ctx, 0, 0, 7, h.radius + 3, h.radius - 5);
      ctx.fill();
      ctx.stroke();

      ctx.rotate(-h.angle);
      ctx.fillStyle = '#FEF2F2';
      ctx.font = '600 9px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      const lbl =
        h.kind === 'dust'
          ? 'DUST'
          : h.kind === 'mucus'
          ? 'MUCUS'
          : h.kind === 'plaque'
          ? 'NARROW'
          : 'STRESS';
      ctx.fillText(lbl, 0, 3);
      ctx.restore();
    }
  }

  private drawPortal(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(this.portalX, this.portalY);
    const pulse = this.portalReady ? Math.sin(this.animTime * 6) * 4 : 0;

    ctx.beginPath();
    ctx.arc(0, 0, 34 + pulse, 0, Math.PI * 2);
    ctx.fillStyle = this.portalReady
      ? 'rgba(16, 185, 129, 0.28)'
      : 'rgba(30, 41, 59, 0.55)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = this.portalReady ? '#34D399' : '#64748B';
    ctx.stroke();

    ctx.fillStyle = this.portalReady ? '#ECFDF5' : '#94A3B8';
    ctx.font = '700 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    const names = ['BRONCHI', 'ALVEOLI', 'BLOOD', 'BODY CELL', '38 ATP CORE'];
    ctx.fillText(this.portalReady ? 'ENTER' : 'LOCKED', 0, -3);
    ctx.fillText(names[this.stageIndex], 0, 11);
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D) {
    for (let i = 1; i < this.trail.length; i++) {
      const t = this.trail[i];
      const alpha = (1 - i / this.trail.length) * 0.28;
      ctx.fillStyle =
        this.stageIndex === 4
          ? `rgba(16, 185, 129, ${alpha})`
          : this.stageIndex === 3
          ? `rgba(239, 68, 68, ${alpha})`
          : `rgba(56, 189, 248, ${alpha})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, Math.max(3, this.pRadius * (1 - i / 16)), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(this.px, this.py);
    if (this.invulnTimer > 0 && Math.floor(this.animTime * 16) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    if (this.stageIndex === 4) {
      // YOU ARE GLUCOSE! Glowing 6-sided Glucose molecule
      ctx.shadowColor = '#10B981';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#059669';
      ctx.strokeStyle = '#6EE7B7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + this.animTime * 0.5;
        const vx = Math.cos(a) * this.pRadius;
        const vy = Math.sin(a) * this.pRadius;
        if (i === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ECFDF5';
      ctx.font = '700 9px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('GLUCOSE', 0, 3);

      // Orbiting collected O2 partners!
      for (let s = 0; s < Math.min(6, this.s4O2Collected); s++) {
        const ang = this.animTime * 2.8 + (s * Math.PI * 2) / Math.max(1, this.s4O2Collected);
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 32, Math.sin(ang) * 32, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (this.stageIndex === 3) {
      // Red Blood Cell carrying Oxygen
      ctx.shadowColor = '#EF4444';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#FCA5A5';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#38BDF8';
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('RBC + O₂', 0, 4);
    } else {
      // Oxygen Molecule Player (Stages 1, 2, 3)
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#0284C7';
      ctx.strokeStyle = '#BAE6FD';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-7, 0, 13, 0, Math.PI * 2);
      ctx.arc(7, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F0F9FF';
      ctx.font = '700 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(this.carryingO2 ? 'O₂ READY' : 'O₂', 0, 4);
    }

    ctx.restore();
  }

  private drawParticlesAndLabels(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const l of this.labels) {
      ctx.globalAlpha = Math.max(0, l.life / l.maxLife);
      ctx.fillStyle = l.color;
      ctx.font = '700 13px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(l.text, l.x, l.y);
    }
    ctx.globalAlpha = 1;
  }

  private drawStar(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    spikes: number,
    outerR: number,
    innerR: number
  ) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
  }
}
