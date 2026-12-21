// Tiny ESM loader so scripts can import "@/..." paths: node --import ./scripts/alias-loader.mjs ...
import { register } from "node:module";

register("./alias-hooks.mjs", import.meta.url);
