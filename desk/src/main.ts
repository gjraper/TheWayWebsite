import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import { grow } from './form'
import Start from './screens/Start.vue'
import Pages from './screens/Pages.vue'
import PageEdit from './screens/PageEdit.vue'
import Calendar from './screens/Calendar.vue'
import EventEdit from './screens/EventEdit.vue'
import Blog from './screens/Blog.vue'
import PostEdit from './screens/PostEdit.vue'
import Review from './screens/Review.vue'
import '../../src/assets/styles/fonts.css'
import '../../src/assets/styles/tokens.css'
import './desk.css'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: Start },
    { path: '/pages', component: Pages },
    { path: '/page/:id', component: PageEdit, props: true },
    { path: '/calendar', component: Calendar },
    { path: '/calendar/:id', component: EventEdit, props: true },
    { path: '/blog', component: Blog },
    { path: '/blog/:id', component: PostEdit, props: true },
    { path: '/review', component: Review },
    { path: '/:rest(.*)', redirect: '/' },
  ],
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
})

createApp(App).use(router).directive('grow', grow).mount('#app')
