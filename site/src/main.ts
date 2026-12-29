/** The arcade page: choosing a game with keys, mouse or touch, and showing its score. */
import { FullscreenSwitch } from '@encore/shared/fullscreen';
import type { ListedGame } from '@encore/shared/listing';
import { browserStorage, GameList } from './games.ts';
import { Room } from './room/room.ts';
import { Turntable } from './room/turntable.ts';
import { STARTER } from './starter.ts';

type Scores = 'loading' | 'ready' | 'unavailable';

/** A finger or mouse that moves further than this is dragging, not clicking. CSS pixels. */
const DRAG_FROM = 8;
/** A click this soon after the pointer lifts has been dealt with already, ms. */
const SAME_PRESS = 400;
const CHOSEN_KEY = 'encore.chosen';

const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const arcade = element('arcade');
const nav = element('games');
const note = element('note');
const line = element('line');
const score = element('score');
const playButton = element<HTMLButtonElement>('play');

const list = new GameList(import.meta.env.VITE_GAMES_URL ?? null, STARTER, browserStorage('localStorage'));
const visit = browserStorage('sessionStorage');

let games: readonly ListedGame[] = [];
let scores: Scores = 'loading';
let chosen = 0;
let links: HTMLAnchorElement[] = [];
let room: Room | null = openRoom();
let entering = false;
/** Set while our own click goes through to the browser. */
let leaving = false;
let press: { x: number; lastX: number; dragged: boolean; on: number; was: number } | null = null;
let releasedAt = 0;

new FullscreenSwitch(element<HTMLButtonElement>('fullscreen'));
showGames(list.saved(), true);
void refresh();

async function refresh(): Promise<void> {
  scores = 'loading';
  update();
  try {
    const latest = await list.load();
    scores = 'ready';
    showGames(latest);
  } catch (err) {
    console.warn(err);
    scores = 'unavailable';
    update();
  }
}

function openRoom(): Room | null {
  try {
    return new Room(element<HTMLCanvasElement>('room'), {
      onPlace(index, { x, y, width, height, rank, front }) {
        const link = links[index];
        if (!link) return;
        link.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        link.style.width = `${width.toFixed(1)}px`;
        link.style.height = `${height.toFixed(1)}px`;
        link.style.zIndex = String(rank);
        link.style.pointerEvents = front ? 'auto' : 'none';
      },
      onLost: flatten,
    });
  } catch (err) {
    console.warn('Showing the page without 3D.', err);
    arcade.classList.add('flat');
    return null;
  }
}

function flatten(): void {
  room = null;
  entering = false;
  arcade.classList.remove('diving');
  arcade.classList.add('flat');
  for (const link of links) {
    for (const name of ['transform', 'width', 'height', 'z-index', 'pointer-events']) link.style.removeProperty(name);
  }
}

/** Show a list of games, keeping the chosen one if it is still there. */
function showGames(next: readonly ListedGame[], first = false): void {
  const id = first ? visit?.getItem(CHOSEN_KEY) : games[chosen]?.id;
  const sameOrder = next.length === games.length && next.every((game, i) => game.id === games[i].id);
  games = next;
  if (!sameOrder) {
    const focused = links.includes(document.activeElement as HTMLAnchorElement);
    links = games.map(makeLink);
    nav.replaceChildren(...links);
    chosen = Math.max(0, games.findIndex((game) => game.id === id));
    if (focused) links[chosen].focus({ preventScroll: true });
  }
  update();
  if (!sameOrder) room?.select(chosen, true);
}

function makeLink(_: ListedGame, index: number): HTMLAnchorElement {
  const link = document.createElement('a');
  link.className = 'game';
  link.draggable = false;
  link.append(document.createElement('span'), document.createElement('img'));
  link.addEventListener('focus', () => {
    if (!press) choose(index);
  });
  link.addEventListener('click', (e) => onClick(e, index));
  return link;
}

/** Bring everything on the page in line with the games, the scores and the choice. */
function update(): void {
  games.forEach((game, i) => {
    const link = links[i];
    const [name, picture] = link.children as unknown as [HTMLSpanElement, HTMLImageElement];
    link.href = game.play;
    link.style.setProperty('--colour', game.colours[0]);
    link.ariaLabel = `${game.title}. ${game.line} ${spokenScore(game)}. Play.`;
    link.ariaCurrent = i === chosen ? 'true' : null;
    name.textContent = game.title;
    if (picture.getAttribute('src') !== game.picture) picture.src = game.picture;
    picture.alt = '';
  });
  room?.setGames(games.map((game) => ({ ...game, scoreboard: scoreboard(game) })));

  const game = games[chosen];
  line.textContent = game.line;
  playButton.ariaLabel = `Play ${game.title}`;
  score.replaceChildren();
  if (scores === 'ready' && game.best) {
    const initials = document.createElement('i');
    initials.textContent = game.best.initials;
    score.append(initials, ` ${game.best.score}`);
  } else {
    score.textContent = scoreboard(game);
  }
  note.hidden = scores !== 'unavailable';
}

function scoreboard({ best }: ListedGame): string {
  if (scores === 'loading') return 'LOADING';
  if (scores === 'unavailable') return '- - - - - -';
  return best ? `${best.initials} ${best.score}` : 'NO SCORE YET';
}

function spokenScore({ best }: ListedGame): string {
  if (scores !== 'ready') return 'Top score not available';
  return best ? `Top score ${best.score} by ${best.initials.split('').join(' ')}` : 'No score yet';
}

function choose(index: number): void {
  if (index === chosen || entering) return;
  chosen = index;
  room?.select(index);
  update();
}

/** Choose and move the keyboard focus along. */
function moveTo(index: number): void {
  choose(index);
  links[index].focus({ preventScroll: room !== null });
}

/** The game this many steps away. */
const beside = (steps: number) => new Turntable(games.length).at(chosen + steps);

function play(index: number): void {
  if (entering) return;
  choose(index);
  visit?.setItem(CHOSEN_KEY, games[index].id);
  const link = links[index];
  const leave = () => {
    leaving = true;
    link.click();
    leaving = false;
    // Only seen if the game opened somewhere else.
    setTimeout(comeBack, 900);
  };
  if (!room) return leave();
  entering = true;
  arcade.classList.add('diving');
  room.enter(leave);
}

function comeBack(): void {
  entering = false;
  arcade.classList.remove('diving');
}

function onClick(e: MouseEvent, index: number): void {
  // Leave a click for a new tab to the browser.
  if (leaving || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  // A mouse or finger was dealt with in pointerup, so this is Enter or a screen reader.
  if (Date.now() - releasedAt > SAME_PRESS) play(index);
}

const gameAt = (target: EventTarget | null) =>
  links.indexOf((target as Element | null)?.closest?.<HTMLAnchorElement>('.game') as HTMLAnchorElement);
const onButton = (target: EventTarget | null) => !!(target as Element | null)?.closest?.('button');

arcade.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Enter' && e.target === arcade) return play(chosen);
  const to = {
    ArrowRight: () => beside(1),
    ArrowDown: () => beside(1),
    ArrowLeft: () => beside(-1),
    ArrowUp: () => beside(-1),
    Home: () => 0,
    End: () => games.length - 1,
  }[e.key];
  if (!to) return;
  e.preventDefault();
  if (!entering) moveTo(to());
});

arcade.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !e.isPrimary || entering || onButton(e.target)) return;
  press = { x: e.clientX, lastX: e.clientX, dragged: false, on: gameAt(e.target), was: chosen };
});

arcade.addEventListener('pointermove', (e) => {
  if (!room) return;
  if (e.pointerType === 'mouse') {
    const box = arcade.getBoundingClientRect();
    room.point(((e.clientX - box.left) / box.width) * 2 - 1, ((e.clientY - box.top) / box.height) * 2 - 1);
    room.hover = gameAt(e.target);
  }
  if (!press || !e.isPrimary) return;
  if (!press.dragged && Math.abs(e.clientX - press.x) > DRAG_FROM) {
    press.dragged = true;
    arcade.setPointerCapture(e.pointerId);
  }
  if (press.dragged) {
    room.drag(e.clientX - press.lastX);
    press.lastX = e.clientX;
  }
});

arcade.addEventListener('pointerup', (e) => {
  if (!press || !e.isPrimary) return;
  const { dragged, on, was } = press;
  press = null;
  releasedAt = Date.now();
  if (dragged && room) moveTo(room.release());
  else if (on >= 0 && on === was) play(on);
  else if (on >= 0) moveTo(on);
});

arcade.addEventListener('pointercancel', () => {
  if (press?.dragged && room) choose(room.release());
  press = null;
});

arcade.addEventListener('dragstart', (e) => e.preventDefault());
element('previous').addEventListener('click', () => choose(beside(-1)));
element('next').addEventListener('click', () => choose(beside(1)));
playButton.addEventListener('click', () => play(chosen));
element('retry').addEventListener('click', () => void refresh());

// The browser may bring the page back as it was left: inside a screen, with the old scores.
window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  comeBack();
  room?.reset();
  void refresh();
});

arcade.focus({ preventScroll: true });
