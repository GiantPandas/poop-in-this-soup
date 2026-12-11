// game.js — gameplay state machine: scoring, combos, the nausea/gag meter,
// ingredient spawning, and the soup-eating scoop interaction.
import * as THREE from 'three';
import { VEG_WEIGHTS } from './soup.js';

const ROUND_TIME = 30;          // seconds per round
const TARGET_POP = 16;          // ingredients floating at once
const MAX_POOP = 5;             // never more than this on screen
const NAUSEA_PER_POOP = 26;     // how much one poop fills the gag meter
const NAUSEA_DECAY = 3.2;       // per second
const SCOOP_COOLDOWN = 0.22;    // seconds between scoops

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const GROSS_WORDS = ['YUCK!', 'BLEHH!', 'BLEURGH!', 'ARGH!', 'EW!!', 'PTOOEY!', 'BLEARGH!'];

function weightedPick(weights) {
  let total = 0;
  for (const k in weights) total += weights[k];
  let r = Math.random() * total;
  for (const k in weights) {
    r -= weights[k];
    if (r <= 0) return k;
  }
  return Object.keys(weights)[0];
}

// A gentle opening spread so the first seconds feel abundant, not accidental.
function pickSeedType(i) {
  if (i === 0) return 'meat';
  if (i === 1) return 'bone';
  if (i % 6 === 5) return 'poop';
  return weightedPick(VEG_WEIGHTS);
}

export class Game {
  // deps: { soup, audio, camera, dom, effects }
  constructor(deps) {
    this.soup = deps.soup;
    this.audio = deps.audio;
    this.camera = deps.camera;
    this.dom = deps.dom;
    this.effects = deps.effects; // { shake(strength), flash() }

    this.state = 'title';       // title | playing | over
    this.score = 0;
    this.combo = 0;
    this.mult = 1;
    this.nausea = 0;
    this.timeLeft = ROUND_TIME;
    this.elapsed = 0;
    this.bestCombo = 0;
    this.stats = { veg: 0, meat: 0, poop: 0 };
    this.cooldown = 0;
    this.respawnQueue = [];
    this.spawnTimer = 0;
    this.lastTickSecond = -1;
    this.best = Number(localStorage.getItem('poopSoupBest') || 0);

    this._v = new THREE.Vector3();
  }

  // ------------------------------------------------------------- lifecycle
  start() {
    this.state = 'playing';
    this.score = 0;
    this.combo = 0;
    this.mult = 1;
    this.nausea = 0;
    this.timeLeft = ROUND_TIME;
    this.elapsed = 0;
    this.bestCombo = 0;
    this.stats = { veg: 0, meat: 0, poop: 0 };
    this.cooldown = 0;
    this.respawnQueue.length = 0;
    this.spawnTimer = 0;
    this.lastTickSecond = -1;

    // fresh bowl for every round
    this.soup.clearItems();
    // seed the bowl
    for (let i = 0; i < TARGET_POP; i++) this.soup.spawn(pickSeedType(i));
    this.syncHud();
  }

  end(reason) {
    if (this.state !== 'playing') return;
    this.state = 'over';
    this.soup.setSpoonTarget(0, 0, false);
    const isBest = this.score > this.best;
    if (isBest) {
      this.best = this.score;
      localStorage.setItem('poopSoupBest', String(this.best));
    }
    this.audio.gameOver();
    if (isBest) setTimeout(() => this.audio.newBest(), 950);
    this.dom.showGameOver({
      reason,
      score: this.score,
      best: this.best,
      isBest,
      stats: this.stats,
      bestCombo: this.bestCombo,
    });
  }

  // ------------------------------------------------------------- per-frame
  update(dt) {
    if (this.state !== 'playing') return;

    this.elapsed += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);

    // timer + countdown beeps
    this.timeLeft -= dt;
    const sec = Math.ceil(this.timeLeft);
    if (sec !== this.lastTickSecond && sec <= 5 && sec > 0) {
      this.lastTickSecond = sec;
      this.audio.countdownBeep(false);
    }
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.syncHud();
      this.end('time');
      return;
    }

    // nausea decays so a couple of mistakes aren't instantly fatal
    this.nausea = clamp(this.nausea - NAUSEA_DECAY * dt, 0, 100);
    if (this.nausea >= 100) {
      this.syncHud();
      this.end('sick');
      return;
    }

    // process respawns
    for (let i = this.respawnQueue.length - 1; i >= 0; i--) {
      this.respawnQueue[i].t -= dt;
      if (this.respawnQueue[i].t <= 0) {
        this.soup.spawn(this.pickType());
        this.respawnQueue.splice(i, 1);
      }
    }

    // keep the bowl populated
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.soup.items.length < TARGET_POP) {
      this.soup.spawn(this.pickType());
      this.spawnTimer = 0.35;
    }

    this.syncHud();
  }

  pickType() {
    const progress = clamp(this.elapsed / ROUND_TIME, 0, 1);
    const poopChance = 0.14 + progress * 0.22;
    const meatChance = 0.16;
    const meatType = () => (Math.random() < 0.25 ? 'bone' : 'meat');
    // don't let the bowl become a toilet
    if (this.soup.countKind('poop') >= MAX_POOP) {
      return Math.random() < meatChance ? meatType() : weightedPick(VEG_WEIGHTS);
    }
    const r = Math.random();
    if (r < poopChance) return 'poop';
    if (r < poopChance + meatChance) return meatType();
    return weightedPick(VEG_WEIGHTS);
  }

  // ------------------------------------------------------------- interaction
  // localPoint: Vector3 in soup-local space on the soup surface.
  tryScoop(localPoint) {
    if (this.state !== 'playing' || this.cooldown > 0) return;
    this.cooldown = SCOOP_COOLDOWN;

    this.soup.scoopDip();
    this.soup.addRipple(localPoint.x, localPoint.z, 0.6);

    const item = this.soup.pickAt(localPoint.x, localPoint.z);

    if (!item) {
      // missed everything — just a little splash
      this.audio.splash();
      this._v.set(localPoint.x, this.soup.surfaceLocalY + 0.005, localPoint.z);
      this.soup.burst(this._v, 0xd9a24a, 8, 0.5);
      return;
    }

    const kind = item.def.kind;
    item.mesh.getWorldPosition(this._v);          // world pos for the popup…
    const localForBurst = this.soup.group.worldToLocal(this._v.clone());

    if (kind === 'poop') {
      this.stats.poop++;
      this.score = Math.max(0, this.score + item.def.points); // lose points
      this.combo = 0;
      this.mult = 1;
      this.nausea = clamp(this.nausea + NAUSEA_PER_POOP, 0, 100);
      this.audio.gag();
      this.audio.duckMusic(0.15, 0.6);
      this.effects.shake(1.0);
      this.effects.flash();
      const word = GROSS_WORDS[(Math.random() * GROSS_WORDS.length) | 0];
      this.dom.popup(this._v, `${word} ${item.def.points}`, 'bad', this.camera);
      this.soup.burst(localForBurst, 0x6b8e23, 26, 1.3); // sickly green spray
      this.soup.burst(localForBurst, 0x4a2d15, 12, 0.8); // and a bit of… well
      this.soup.eatItem(item, this.soup.spoonLocalPos());
    } else {
      const gained = item.def.points * this.mult;
      this.score += gained;
      this.combo++;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.mult = 1 + Math.floor(this.combo / 4); // every 4 in a row bumps the multiplier
      if (kind === 'meat') {
        this.stats.meat++;
        this.audio.chomp();
        if (item.type === 'bone') this.audio.meatReward();
        this.dom.popup(this._v, '+' + gained, 'meat', this.camera);
        this.soup.burst(localForBurst, 0xc96a3a, 16, 0.9);
      } else {
        this.stats.veg++;
        this.audio.scoop();
        this.audio.gulp();
        this.dom.popup(this._v, '+' + gained, 'good', this.camera);
        this.soup.burst(localForBurst, 0x8fce5a, 12, 0.7);
      }
      if (this.combo % 4 === 0) this.audio.combo(this.mult);
      this.soup.eatItem(item, this.soup.spoonLocalPos());
      this.respawnQueue.push({ t: 0.5 + Math.random() * 0.9 });
    }
    this.syncHud();
  }

  // ------------------------------------------------------------- HUD
  syncHud() {
    this.dom.setScore(this.score);
    this.dom.setBest(this.best);
    this.dom.setTimer(Math.ceil(this.timeLeft));
    this.dom.setCombo(this.combo, this.mult);
    this.dom.setNausea(this.nausea);
  }
}