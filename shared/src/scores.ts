/** Give up on a request after this long, ms. */
const TIMEOUT_MS = 8000;

/** An entry as the score server has it. */
export interface ScoreRow {
  readonly initials: string;
  readonly score: number;
  /** Only for games with a `details` rule (see score-server/). */
  readonly details?: string;
}

/** How a game's entries are written as the server's rows. */
export interface RowFormat<E> {
  toRow(entry: E): ScoreRow;
  /** Null for anything that isn't a valid row. */
  fromRow(row: unknown): E | null;
}

/** Where a shared table is kept. */
export interface ScoreSource<E> {
  /** The shared table, best first. Throws if it can't be reached. */
  top(): Promise<E[]>;
  /**
   * Send one entry. Resolves once it has been taken, or refused as invalid so
   * that it is no use sending it again. Throws if it should be retried.
   */
  submit(entry: E): Promise<void>;
}

/** Client for one game's table on the score server in score-server/. */
export class ScoreServer<E> implements ScoreSource<E> {
  private readonly url: string;
  private readonly format: RowFormat<E>;

  constructor(url: string, format: RowFormat<E>) {
    this.url = url;
    this.format = format;
  }

  async top(): Promise<E[]> {
    const res = await fetch(this.url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`Score server: HTTP ${res.status}`);
    const rows: unknown = await res.json();
    if (!Array.isArray(rows)) throw new Error('Score server: not a table');
    return rows.map((row) => this.format.fromRow(row)).filter((entry) => entry !== null);
  }

  async submit(entry: E): Promise<void> {
    const res = await fetch(this.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(this.format.toRow(entry)),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok && res.status !== 400) throw new Error(`Score server: HTTP ${res.status}`);
  }
}

export interface BoardOptions<E> {
  /** localStorage key of the table as last seen. Changing it loses the players' tables. */
  readonly key: string;
  /** localStorage key of the entries the server hasn't taken yet. Changing it loses those. */
  readonly unsentKey: string;
  /** Rows in the table. */
  readonly size: number;
  /** The table before anyone has played, best first. It also fills up a short one. */
  readonly house: readonly E[];
  /** An entry read from localStorage, or null if it isn't one. */
  parse(value: unknown): E | null;
  /**
   * For a game that was played before it had a score server: which of the saved
   * entries were really played. They are sent the first time, and entries made
   * without a server are queued for when there is one. Leave it out to keep
   * such entries in this browser.
   */
  played?(entry: E): boolean;
}

/**
 * A game's high-score table, kept in the browser.
 *
 * With a score server the table is shared by everyone. That happens in the
 * background and the game never waits for it: `refresh()` fetches the table, and
 * new entries are queued in the browser until the server has taken them. Without
 * a connection the last table seen is used.
 */
export class ScoreBoard<E extends { readonly score: number }> {
  private readonly options: BoardOptions<E>;
  private readonly server: ScoreSource<E> | null;
  private readonly queues: boolean;
  private readonly unsent: E[];
  private table: readonly E[];
  /** Counts entries added, so that a table fetched before one doesn't overwrite it. */
  private added = 0;
  private sending: Promise<void> | null = null;

  constructor(options: BoardOptions<E>, server: ScoreSource<E> | null = null) {
    this.options = options;
    this.server = server;
    this.queues = server !== null || options.played !== undefined;
    const saved = this.load(options.key);
    this.table = (saved?.length ? saved : options.house).slice(0, options.size);
    const unsent = this.queues ? this.load(options.unsentKey) : null;
    this.unsent = unsent ?? (saved ?? []).filter((entry) => options.played?.(entry));
    if (!unsent && options.played) save(options.unsentKey, this.unsent);
    this.refresh();
  }

  /** Best first. A new array each time the table changes. */
  get entries(): readonly E[] {
    return this.table;
  }

  /** The best score. */
  top(): number {
    return this.table[0]?.score ?? 0;
  }

  /** The place a score would get, from 0, or -1 if it is too low. On a tie the older one stays ahead. */
  rank(score: number): number {
    if (score <= 0) return -1;
    const place = this.table.filter((e) => e.score >= score).length;
    return place < this.options.size ? place : -1;
  }

  /**
   * @param share false keeps the entry out of the shared table
   * @returns the place it got, from 0, or -1 if it is too low for the table
   */
  add(entry: E, share = true): number {
    const place = this.rank(entry.score);
    if (place < 0) return place;
    this.table = [...this.table.slice(0, place), entry, ...this.table.slice(place)].slice(0, this.options.size);
    this.added++;
    save(this.options.key, this.table);
    if (share && this.queues) {
      this.unsent.push(entry);
      save(this.options.unsentKey, this.unsent);
      void this.send();
    }
    return place;
  }

  /**
   * Send what is waiting and fetch the shared table, in the background. Call it
   * when the table isn't on screen, or a highlighted row may turn into another.
   */
  refresh(): void {
    if (this.server) void this.fetchTable(this.server);
  }

  private async fetchTable(server: ScoreSource<E>): Promise<void> {
    await this.send();
    const { added } = this;
    try {
      const shared = await server.top();
      // An entry was added meanwhile: the next refresh will have it.
      if (added !== this.added) return;
      // The sort is stable, so on a tie the shared one stays ahead.
      this.table = [...shared, ...this.unsent, ...this.options.house]
        .sort((a, b) => b.score - a.score)
        .slice(0, this.options.size);
      save(this.options.key, this.table);
    } catch {
      // No connection, or the server is down: keep the table we have.
    }
  }

  private send(): Promise<void> {
    if (!this.server) return Promise.resolve();
    this.sending ??= this.sendAll(this.server).finally(() => (this.sending = null));
    return this.sending;
  }

  /** In order, until one fails. The rest wait for the next refresh. */
  private async sendAll(server: ScoreSource<E>): Promise<void> {
    try {
      while (this.unsent.length > 0) {
        await server.submit(this.unsent[0]);
        this.unsent.shift();
        save(this.options.unsentKey, this.unsent);
      }
    } catch {
      // Still queued.
    }
  }

  /** The valid entries saved under a key, or null if there is no list there. */
  private load(key: string): E[] | null {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (!Array.isArray(saved)) return null;
      return saved.map((value) => this.options.parse(value)).filter((entry) => entry !== null);
    } catch {
      return null;
    }
  }
}

function save(key: string, entries: readonly unknown[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(entries));
  } catch {
    // No storage (private mode): scores last until the page is closed.
  }
}
