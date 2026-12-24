import { existsSync, readdirSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

/** Expose à l'éditeur la liste des images présentes dans public/pack. */
const packImages = (): Plugin => ({
  name: 'pack-images',
  resolveId: id => id === 'virtual:pack-images' ? '\0' + id : undefined,
  load: id => id === '\0virtual:pack-images'
    ? `export default ${JSON.stringify(existsSync('public/pack') ? readdirSync('public/pack').filter(f => /\.(png|jpe?g|webp|gif|svg)$/i.test(f)).sort() : [])}`
    : undefined,
})
export default defineConfig({
  plugins: [vue(), packImages()],
  build: { rolldownOptions: { input: ['index.html', 'editeur.html'] } },
})
