/**
 * The fullscreen switch: a button, and the F key.
 *
 * Browsers leave fullscreen on the way to another page, and only a key press or click may turn it on
 * again. So the switch is remembered, and the next page goes back at the first key press or click.
 */

const STORAGE_KEY = 'encore.fullscreen';

/** Not in every browser, and not in TypeScript's DOM types. */
type KeyboardLock = { lock?(codes: string[]): Promise<void> };

const STYLE = `
  position: fixed; right: 12px; top: 12px; z-index: 1; padding: 10px 14px; border: 0;
  background: #1b2050; box-shadow: inset 0 -4px 0 #0c0f2c; color: #fff;
  font: bold 16px/20px monospace; cursor: pointer;
  user-select: none; -webkit-user-select: none;
`;

export class FullscreenSwitch {
  private readonly button: HTMLButtonElement;
  private readonly inGame: boolean;
  /** The switch is on. The page may still be waiting for a key press or click. */
  private on = false;
  /** The browser is on its way to another page. */
  private leaving = false;

  /** Takes over the page's own button. Without one it makes a button in the corner, for a game. */
  constructor(button?: HTMLButtonElement) {
    this.inGame = !button;
    this.button = button ?? makeButton();
    this.button.hidden = true;
    if (!document.fullscreenEnabled) return;
    this.button.hidden = this.inGame;
    this.read();

    this.button.addEventListener('click', (e) => {
      // Not for the listener below, which would turn it straight back on.
      e.stopPropagation();
      this.toggle();
      // Or the next Enter or Space would press the button again.
      if (this.inGame) this.button.blur();
    });
    window.addEventListener('click', (e) => {
      // A link leads to another page, which would end it again.
      if (!(e.target as Element | null)?.closest?.('a')) this.resume();
    });
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'f' && !this.button.hidden) this.toggle();
      // Esc can't turn it on, and Q leaves the game. On the button, Enter and Space press it.
      else if (key !== 'escape' && key !== 'q' && e.target !== this.button) this.resume();
    });

    document.addEventListener('fullscreenchange', () => {
      // Left with Esc or in the browser's own way: that turns the switch off.
      if (!document.fullscreenElement && !this.leaving) this.set(false);
    });
    window.addEventListener('beforeunload', () => (this.leaving = true));
    window.addEventListener('pagehide', () => (this.leaving = true));
    // The browser may bring the page back as it was left.
    window.addEventListener('pageshow', () => {
      this.leaving = false;
      this.read();
    });
  }

  /** For a game: call every frame. Hide it while somebody plays; F does nothing then. */
  show(visible: boolean): void {
    this.button.hidden = !visible || !document.fullscreenEnabled;
  }

  private toggle(): void {
    this.set(!this.on);
    if (this.on) this.resume();
    else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }

  /** Go to fullscreen if the switch is on. Only works during a key press or click. */
  private resume(): void {
    if (!this.on || document.fullscreenElement) return;
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(
      () => {
        // Where the browser allows it, Esc still pauses a game, and holding it leaves fullscreen.
        const { keyboard } = navigator as Navigator & { keyboard?: KeyboardLock };
        if (this.inGame) keyboard?.lock?.(['Escape']).catch(() => {});
      },
      // Refused: the next key press or click asks again.
      () => {},
    );
  }

  private read(): void {
    try {
      this.on = localStorage.getItem(STORAGE_KEY) === 'on';
    } catch {
      // Storage is blocked: the switch works, but only on this page.
    }
    this.label();
  }

  private set(on: boolean): void {
    this.on = on;
    try {
      localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
    } catch {
      // As above.
    }
    this.label();
  }

  private label(): void {
    // The arcade page hides what is about keys on a phone.
    const key = document.createElement('span');
    key.className = 'keys';
    key.textContent = ' (F)';
    this.button.replaceChildren(`FULLSCREEN ${this.on ? 'ON' : 'OFF'}`, key);
    this.button.ariaLabel = 'Fullscreen';
    this.button.ariaPressed = String(this.on);
  }
}

function makeButton(): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.style.cssText = STYLE;
  // The game must not take a press on the button as its own.
  button.addEventListener('mousedown', (e) => e.stopPropagation());
  button.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
  });
  document.body.append(button);
  return button;
}
