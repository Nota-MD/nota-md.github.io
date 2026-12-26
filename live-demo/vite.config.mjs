import { fileURLToPath, URL } from "node:url";

const demoRoot = fileURLToPath(new URL(".", import.meta.url));

export default {
  root: demoRoot,
  base: "./",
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
