import { defineConfig } from 'vite';

// `npm run build:server` : regroupe l'arbitre (src/server + src/engine) en un seul fichier JavaScript
// pour la fonction Supabase `match`. Le fichier produit est versionné : la CI vérifie qu'il est à jour.
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'supabase/functions/match',
    emptyOutDir: false,
    minify: false,
    target: 'es2022',
    reportCompressedSize: false,
    lib: { entry: 'src/server/index.ts', formats: ['es'], fileName: () => 'core.js' },
    rollupOptions: { output: { banner: '// Fichier généré par `npm run build:server` depuis src/server et src/engine : ne pas modifier à la main.' } },
  },
});
