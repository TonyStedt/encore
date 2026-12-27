import type { Sounds } from './audio/audio.ts';
import { DEMOS, FLOW } from './core/config.ts';
import type { HighScores } from './core/highscores.ts';
import type { MenuControls } from './core/input.ts';
import { Play } from './play.ts';
import { Autopilot } from './ui/autopilot.ts';
import { InitialsEntry } from './ui/entry.ts';
import { ENDING_FRAMES, STORY_FRAMES } from './ui/pages.ts';
import { BOSS_ROUND } from './world/rounds/index.ts';

/**
 * - `title`, `intro` (the story), `demo` and `scores` follow each other while nobody plays.
 * - `story`: the same story, at the start of a game.
 * - `play`: somebody's turn. The ending is part of it.
 * - `over`: GAME OVER.
 * - `entry`: initials for the high score table.
 * - `continue`: the countdown.
 */
export type Mode = 'title' | 'intro' | 'demo' | 'scores' | 'story' | 'play' | 'over' | 'entry' | 'continue';

const ATTRACT: readonly Mode[] = ['title', 'intro', 'demo', 'scores'];
const ATTRACT_FRAMES: Partial<Record<Mode, number>> = {
  title: FLOW.title,
  intro: STORY_FRAMES,
  demo: FLOW.demo,
  scores: FLOW.scores,
};

interface Player {
  /** Null until the turn begins, so that its tune plays then. */
  play: Play | null;
  /** The round that a new `play` starts in. */
  from: number;
  /** Out of the game. */
  out: boolean;
}

/** The arcade machine: what is on the screen, who plays, and what comes next. It draws nothing. */
export class Flow {
  mode: Mode = 'title';
  /** Frames since the mode began. */
  frames = 0;
  /** One or two, from the current game or the last one. */
  players: Player[] = [newPlayer()];
  active = 0;
  demo: Play | null = null;
  entry = new InitialsEntry();
  /** The place in the table that was just taken, or -1. */
  newRank = -1;
  credits = 0;
  /** Set by the debug keys. The scores of this game stay in this browser. */
  test = false;
  /** Set by the debug overlay: no craft is lost. Makes it a test. */
  safe = false;

  readonly highScores: HighScores;
  private readonly sounds: Sounds;
  private readonly seed: () => number;
  private autopilot = new Autopilot();
  private demos = 0;

  constructor(sounds: Sounds, highScores: HighScores, seed: () => number) {
    this.sounds = sounds;
    this.highScores = highScores;
    this.seed = seed;
  }

  /** Nobody plays. */
  get attract(): boolean {
    return ATTRACT.includes(this.mode);
  }

  /** The game on the screen, if there is one. */
  get play(): Play | null {
    if (this.attract) return this.mode === 'demo' ? this.demo : null;
    return this.mode === 'story' || this.mode === 'entry' ? null : this.players[this.active].play;
  }

  get highScore(): number {
    return Math.max(this.highScores.top(), ...this.players.map(scoreOf));
  }

  get secondsToContinue(): number {
    return Math.max(0, Math.ceil((FLOW.continue - this.frames) / 60) - 1);
  }

  update(controls: MenuControls): void {
    this.frames++;
    const go = controls.pressed('fire') || controls.pressed('start');
    if (controls.pressed('coin') && !FLOW.freePlay) this.credits = Math.min(this.credits + 1, 9);
    if (this.attract) {
      this.updateAttract(go, controls.pressed('start2'));
      return;
    }
    switch (this.mode) {
      case 'story':
        if (go || this.frames >= STORY_FRAMES) this.beginTurn();
        break;
      case 'play':
        this.updatePlay(controls);
        break;
      case 'over':
        if (this.frames >= FLOW.over || (go && this.frames > FLOW.guard)) this.recordScore();
        break;
      case 'entry':
        this.updateEntry(controls);
        break;
      case 'continue':
        if (go && this.pay(1)) this.goOn();
        else if (controls.pressed('pause') || controls.released || this.frames >= FLOW.continue) this.leave();
        break;
    }
  }

  private updateAttract(one: boolean, two: boolean): void {
    if (two && this.pay(2)) this.startGame(2);
    else if (one && this.pay(1)) this.startGame(1);
    else {
      if (this.mode === 'demo' && this.demo) {
        this.autopilot.think(this.demo);
        this.demo.update(this.autopilot);
      }
      const lost = this.mode === 'demo' && this.demo?.phase === 'wreck' && this.demo.phaseFrames > FLOW.guard;
      if (lost || this.frames >= ATTRACT_FRAMES[this.mode]!) this.enter(ATTRACT[(ATTRACT.indexOf(this.mode) + 1) % ATTRACT.length]);
    }
  }

  private updatePlay(controls: MenuControls): void {
    const play = this.players[this.active].play!;
    play.safe = this.safe;
    if (this.safe) this.test = true;
    if (play.phase === 'won') {
      this.updateEnding(play, controls);
      return;
    }
    const before = play.phase;
    play.update(controls);
    if (play.phase === 'over') this.enter('over');
    // A craft was lost, and the next one is ready.
    else if (before === 'wreck' && play.phase !== 'wreck') this.passTurn();
  }

  /** The first press skips to THE END, the next one goes on. */
  private updateEnding(play: Play, controls: MenuControls): void {
    play.update(controls);
    const pressed = play.phaseFrames > FLOW.guard && (controls.pressed('fire') || controls.pressed('start'));
    if (play.phaseFrames >= ENDING_FRAMES + FLOW.theEnd || (pressed && play.phaseFrames > ENDING_FRAMES)) {
      this.sounds.stopTune();
      this.recordScore();
    } else if (pressed) {
      this.sounds.stopTune();
      play.phaseFrames = ENDING_FRAMES;
    }
  }

  private updateEntry(controls: MenuControls): void {
    this.entry.update(controls);
    if (!this.entry.done) return;
    this.sounds.stopTune();
    const play = this.players[this.active].play!;
    const round = play.phase === 'won' ? 'ALL' : String(play.round);
    this.newRank = this.highScores.add({ initials: this.entry.initials, score: play.score, round }, !this.test);
    this.offerContinue();
  }

  private startGame(players: 1 | 2): void {
    this.players = Array.from({ length: players }, newPlayer);
    this.active = 0;
    this.newRank = -1;
    this.test = false;
    // Other people's scores, in time for the end of this game.
    this.highScores.refresh();
    this.enter('story');
  }

  private beginTurn(): void {
    const player = this.players[this.active];
    player.play ??= new Play(this.seed(), (name) => this.sounds.play(name), player.from);
    this.enter('play');
  }

  /** To the other player, if there is one left. Otherwise the same one goes on. */
  private passTurn(): void {
    const other = this.players.findIndex((player, i) => i !== this.active && !player.out);
    if (other >= 0) this.active = other;
    this.beginTurn();
  }

  /** The active player's game has ended. */
  private recordScore(): void {
    if (this.highScores.rank(scoreOf(this.players[this.active])) < 0) {
      this.offerContinue();
      return;
    }
    this.entry = new InitialsEntry();
    this.enter('entry');
    this.sounds.play('initials');
  }

  /** Not at the boss, and not after winning, which is the same round. */
  private offerContinue(): void {
    if (this.players[this.active].play!.round === BOSS_ROUND) this.leave();
    else this.enter('continue');
  }

  /** From the start of the same round, with new craft and no score. */
  private goOn(): void {
    const player = this.players[this.active];
    player.from = player.play!.round;
    player.play = null;
    this.passTurn();
  }

  private leave(): void {
    this.players[this.active].out = true;
    if (this.players.every(({ out }) => out)) this.enter('scores');
    else this.passTurn();
  }

  private pay(credits: number): boolean {
    if (FLOW.freePlay) return true;
    if (this.credits < credits) return false;
    this.credits -= credits;
    return true;
  }

  private enter(mode: Mode): void {
    this.mode = mode;
    this.frames = 0;
    if (mode === 'title') {
      this.newRank = -1;
      this.highScores.refresh();
    }
    if (mode === 'demo') {
      const { round, seed } = DEMOS[this.demos++ % DEMOS.length];
      this.demo = new Play(seed, undefined, round);
      this.autopilot = new Autopilot();
    }
  }
}

export function scoreOf({ play }: { readonly play: Play | null }): number {
  return play?.score ?? 0;
}

function newPlayer(): Player {
  return { play: null, from: 1, out: false };
}
