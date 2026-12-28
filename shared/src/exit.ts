/** The way out of a game, back to the arcade page: a button in the corner, and the Q key. */

const STYLE = `
  position: fixed; left: 12px; top: 12px; z-index: 1; padding: 10px 14px;
  background: #1b2050; box-shadow: inset 0 -4px 0 #0c0f2c; color: #fff;
  font: bold 16px/20px monospace; text-decoration: none; cursor: pointer;
  user-select: none; -webkit-user-select: none;
`;

export class ExitButton {
  private readonly link: HTMLAnchorElement | null = null;

  /** `url` is the arcade page's address. Without one, as in a game published on its own, there is no way out to show. */
  constructor(url: string | null | undefined) {
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.textContent = '← EXIT (Q)';
    link.ariaLabel = 'Exit to the arcade';
    link.style.cssText = STYLE;
    link.hidden = true;
    // The game must not take a press on the button as its own.
    link.addEventListener('mousedown', (e) => e.stopPropagation());
    link.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') e.stopPropagation();
    });
    window.addEventListener('keydown', (e) => {
      if (link.hidden || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() === 'q') link.click();
    });
    document.body.append(link);
    this.link = link;
  }

  /** Call every frame. Hide it while somebody plays, so that nobody leaves by accident. */
  show(visible: boolean): void {
    if (this.link) this.link.hidden = !visible;
  }
}
