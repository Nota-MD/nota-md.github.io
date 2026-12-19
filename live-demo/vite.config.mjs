import { fileURLToPath, URL } from "node:url";
import { resolve } from "node:path";

const demoRoot = fileURLToPath(new URL(".", import.meta.url));
const coreDirectory = resolve(
  process.env.NOTA_CORE_DIR ??
    fileURLToPath(new URL("../../Nota-win-latex/packages/nota-core", import.meta.url)),
);

export default {
  root: demoRoot,
  base: "./",
  resolve: {
    alias: [
      {
        find: /^@nota-md\/core$/,
        replacement: resolve(coreDirectory, "dist/nota-core.js"),
      },
      {
        find: /^@nota-md\/core\/styles\.css$/,
        replacement: resolve(coreDirectory, "dist/nota-core.css"),
      },
    ],
  },
  build: {
    outDir: fileURLToPath(new URL("../assets/demo", import.meta.url)),
    emptyOutDir: true,
    target: "es2021",
    modulePreload: false,
    cssCodeSplit: false,
    rollupOptions: {
      input: {
        en: fileURLToPath(new URL("./index.html", import.meta.url)),
        zh: fileURLToPath(new URL("./zh-CN.html", import.meta.url)),
      },
      output: {
        entryFileNames: "nota-demo-[hash].js",
        chunkFileNames: "chunks/[name]-[hash].js",
        assetFileNames: (asset) =>
          asset.names?.some((name) => name.endsWith(".css"))
            ? "nota-demo-[hash][extname]"
            : "assets/[name]-[hash][extname]",
      },
    },
  },
};
