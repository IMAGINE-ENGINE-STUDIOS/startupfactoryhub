import path from "path";
import type { Plugin } from "vite";

const BRAND = path.resolve(__dirname, "src/components/icons/brandIcon.ts");
const FACTORY = /createLucideIcon(\.js)?$/;
const fromLucide = (importer?: string) => !!importer && importer.replace(/\\/g, "/").includes("/lucide-react/");

/** Draws every lucide-react icon with src/components/icons/brandIcon.ts. */
export function brandIcons(): Plugin {
  let applied = false;
  let building = false;
  return {
    name: "sfh-brand-icons",
    enforce: "pre",
    configResolved(config) {
      building = config.command === "build";
    },
    resolveId(source, importer) {
      if (!FACTORY.test(source) || !fromLucide(importer)) return null;
      applied = true;
      return BRAND;
    },
    buildEnd() {
      if (building && !applied) this.warn("lucide-react changed its layout: the icons are not in the brand style.");
    },
  };
}

/** The same for the dev server, which bundles lucide-react with esbuild. */
export const brandIconsEsbuild = {
  name: "sfh-brand-icons",
  setup(build: { onResolve: (o: { filter: RegExp }, cb: (a: { importer: string }) => { path: string } | undefined) => void }) {
    build.onResolve({ filter: FACTORY }, ({ importer }) => (fromLucide(importer) ? { path: BRAND } : undefined));
  },
};
