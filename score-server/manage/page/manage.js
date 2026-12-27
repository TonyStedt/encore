/** The management page. Every change goes straight to the database (see ../handler.ts). */

/** @import { ListedGame } from '@encore/shared/listing' */

/**
 * @template {HTMLElement} T
 * @param {string} id
 * @returns {T}
 */
const element = (id) => /** @type {T} */ (document.getElementById(id));

const list = element('games');
const message = element('message');
const form = /** @type {HTMLFormElement} */ (element('form'));
const starter = element('starter');
const numbers = element('clip-numbers');
const pictures = {
  picture: /** @type {HTMLImageElement} */ (element('picture')),
  clip: /** @type {HTMLImageElement} */ (element('clip')),
};

/** @type {ListedGame[]} */
let games = [];
/** Id of the game in the form, '' for a new one, or null if the form is closed. @type {string | null} */
let open = null;
/** Id of the game whose removal is being asked about. @type {string | null} */
let asking = null;
let changed = false;
let withoutClip = false;
let busy = false;

/** @param {string} name */
const input = (name) => /** @type {HTMLInputElement} */ (form.elements.namedItem(name));
const current = () => games.find((game) => game.id === open) ?? null;

/**
 * Ask the server for something. It always answers with the list as it now is.
 * @param {string} method
 * @param {string} path
 * @param {BodyInit} [body]
 * @returns {Promise<boolean>} false if it failed; the reason is then on the page
 */
async function send(method, path, body) {
  if (busy) return false;
  busy = true;
  document.body.ariaBusy = 'true';
  try {
    const response = await fetch(`/api/${path}`, { method, body });
    const answer = await response.json();
    if (!response.ok) throw new Error(answer.error);
    games = answer;
    return true;
  } catch (err) {
    const lost = err instanceof TypeError || err instanceof SyntaxError;
    say(lost ? 'No answer. Is npm run manage still running?' : /** @type {Error} */ (err).message, true);
    return false;
  } finally {
    busy = false;
    document.body.ariaBusy = null;
  }
}

/**
 * @param {string} text
 * @param {boolean} [wrong]
 * @param {HTMLElement[]} buttons
 */
function say(text, wrong = false, ...buttons) {
  message.className = wrong ? 'wrong' : '';
  message.replaceChildren(text, ...buttons);
}

/**
 * @param {string} text
 * @param {string} label
 * @param {() => void} press
 */
function button(text, label, press) {
  const made = document.createElement('button');
  made.type = 'button';
  made.textContent = text;
  if (label !== text) made.ariaLabel = label;
  made.addEventListener('click', press);
  return made;
}

function drawList() {
  element('count').textContent = `${games.length} ${games.length === 1 ? 'game' : 'games'} in the arcade`;
  starter.hidden = games.length > 0;
  list.replaceChildren(
    ...games.map((game, i) => {
      const row = document.createElement('li');
      row.className = game.id === open ? 'open' : '';
      const picture = document.createElement('img');
      picture.src = game.picture;
      picture.alt = '';
      const text = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'tile';
      title.textContent = game.title;
      const line = document.createElement('small');
      line.textContent = game.line;
      text.append(title, line);
      const actions = document.createElement('div');
      actions.className = 'actions';
      if (asking === game.id) {
        const keep = button('No', `Keep ${game.title}`, () => ask(null));
        actions.append('Remove?', button('Yes', `Remove ${game.title}`, () => void remove(game)), keep);
      } else {
        const up = button('↑', `Move ${game.title} up`, () => void move(i, -1));
        const down = button('↓', `Move ${game.title} down`, () => void move(i, 1));
        up.disabled = i === 0;
        down.disabled = i === games.length - 1;
        actions.append(
          up,
          down,
          button('Edit', `Edit ${game.title}`, () => edit(game.id)),
          button('×', `Remove ${game.title}`, () => ask(game.id)),
        );
      }
      row.append(picture, text, actions);
      return row;
    }),
  );
}

/** Fill the form from the game that is open. */
function drawForm() {
  const game = current();
  form.hidden = open === null;
  changed = false;
  withoutClip = false;
  form.reset();
  element('id-field').hidden = open !== '';
  input('id').value = game?.id ?? '';
  input('title').value = game?.title ?? '';
  input('line').value = game?.line ?? '';
  input('play').value = game?.play ?? 'https://';
  input('colour1').value = game?.colours[0] ?? '#5b2a86';
  input('colour2').value = game?.colours[1] ?? '#ffb03a';
  input('frames').value = String(game?.clip?.frames ?? 36);
  input('across').value = String(game?.clip?.across ?? 6);
  input('fps').value = String(game?.clip?.fps ?? 12);
  show('picture', game?.picture);
  show('clip', game?.clip?.sheet);
  drawCounts();
}

/**
 * @param {'picture' | 'clip'} which
 * @param {string | undefined} url
 */
function show(which, url) {
  const image = pictures[which];
  if (image.src.startsWith('blob:')) URL.revokeObjectURL(image.src);
  if (url) image.src = url;
  else image.removeAttribute('src');
}

function drawCounts() {
  element('left').textContent = `${60 - input('line').value.length} left`;
  const hasClip = !!input('clip').files?.length || (!withoutClip && !!current()?.clip);
  numbers.hidden = !hasClip;
}

/** Nothing typed is lost without asking. */
const mayLeave = () => !changed || confirm('Discard the changes you have not saved?');

/** @param {string} id */
function edit(id) {
  if (!mayLeave()) return;
  open = id;
  asking = null;
  say('');
  drawList();
  drawForm();
  input(id ? 'title' : 'id').focus();
}

/** @param {string | null} id */
function ask(id) {
  asking = id;
  drawList();
}

/**
 * @param {number} i
 * @param {-1 | 1} by
 */
async function move(i, by) {
  const ids = games.map((game) => game.id);
  [ids[i], ids[i + by]] = [ids[i + by], ids[i]];
  if (await send('POST', 'order', JSON.stringify(ids))) say('Order saved.');
  drawList();
}

/** @param {ListedGame} game */
async function remove(game) {
  asking = null;
  if (await send('DELETE', `listings/${game.id}`)) {
    if (open === game.id) {
      open = null;
      drawForm();
    }
    const undo = button('Undo', `Put ${game.title} back`, async () => {
      if (await send('POST', `listings/${game.id}/restore`)) say(`${game.title} is back.`);
      drawList();
    });
    say(`${game.title} is off the arcade page. Its scores are kept.`, false, undo);
  }
  drawList();
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = open || input('id').value.trim().toLowerCase();
  if (!open && games.some((game) => game.id === id)) return say(`There is already a game with the id ${id}.`, true);
  if (!id) return say('Give the game an id, such as sortie.', true);
  const data = new FormData(form);
  data.set('title', input('title').value.toUpperCase());
  if (withoutClip && !input('clip').files?.length) data.set('noclip', '1');
  if (!(await send('PUT', `listings/${encodeURIComponent(id)}`, data))) return;
  open = id;
  drawList();
  drawForm();
  say(`${current()?.title} is saved. The arcade shows it the next time it is opened.`);
});

form.addEventListener('input', (e) => {
  changed = true;
  const { name, files } = /** @type {HTMLInputElement} */ (e.target);
  if (name === 'picture' || name === 'clip') {
    const saved = name === 'picture' ? current()?.picture : current()?.clip?.sheet;
    show(name, files?.length ? URL.createObjectURL(files[0]) : saved);
    if (name === 'clip') withoutClip = false;
  }
  drawCounts();
});

element('noclip').addEventListener('click', () => {
  changed = true;
  withoutClip = true;
  input('clip').value = '';
  show('clip', undefined);
  drawCounts();
});

element('discard').addEventListener('click', () => {
  if (!mayLeave()) return;
  if (open === '') open = null;
  say('');
  drawForm();
  drawList();
});

element('add').addEventListener('click', () => edit(''));

starter.addEventListener('click', async () => {
  say('Adding the games.');
  if (await send('POST', 'starter')) say('Sortie and Escapade are in the arcade.');
  drawList();
});

window.addEventListener('beforeunload', (e) => {
  if (changed) e.preventDefault();
});

say('Loading.');
if (await send('GET', 'listings')) say('');
drawList();

// Marks this file as a module for the type checker.
export {};
