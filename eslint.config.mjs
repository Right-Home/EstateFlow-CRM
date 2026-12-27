import { FlatCompat } from "@eslint/eslintrc";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
const compat = new FlatCompat({baseDirectory:dirname(fileURLToPath(import.meta.url))});
const config = [
  {ignores:["public/website/leaflet.js",".next/**","out/**","build/**","next-env.d.ts","node_modules/**","coverage/**"]},
  ...compat.extends("next/core-web-vitals","next/typescript"),
];

export default config;
