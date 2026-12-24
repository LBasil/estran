import { createApp } from 'vue'
import '@fontsource-variable/bricolage-grotesque'
import './style.css'
import App from './App.vue'
import { loadPack } from './engine/pack'
loadPack().then(() => createApp(App).mount('#app'))
