/** The parts of the D1 binding the Workers use. */
export interface D1Database {
  prepare(sql: string): D1Statement;
  /** Runs them all, or none if one fails. */
  batch(statements: D1Statement[]): Promise<unknown>;
}

export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}
