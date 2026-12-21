/** The public web app's own address, without a trailing slash (robots, sitemap, canonical links). */
export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:4000").replace(
  /\/$/,
  "",
);
