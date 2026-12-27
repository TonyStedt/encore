/** Wrangler hands these over as bytes (see wrangler.manage.toml). */
declare module '*.png' {
  const data: ArrayBuffer;
  export default data;
}
