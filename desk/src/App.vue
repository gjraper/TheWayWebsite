<script setup lang="ts">
/** The frame around every screen: sign in, the top bar, the bar with what is not published yet. */
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AskDialog from './parts/AskDialog.vue'
import LiveNote from './parts/LiveNote.vue'
import { signInLink } from './api'
import { signInAgain, signOut, start, state, waiting } from './store'
import { goTo } from './form'

const route = useRoute(), router = useRouter()
const again = ref<HTMLDialogElement>(), trouble = ref('')
const signIn = computed(() => signInLink(route.fullPath))
router.isReady().then(start)

/** A new screen: say its name, then put the cursor where the link pointed, or on the title. */
watch([() => route.path, () => route.query.at, () => state.phase], async () => {
  await nextTick()
  const title = document.querySelector<HTMLElement>('h1')
  document.title = `${title?.textContent?.trim() || 'The Desk'} · The Desk`
  if (route.query.at) goTo(String(route.query.at).split('.'))
  else if (state.phase === 'ready') title?.focus({ preventScroll: true })
}, { flush: 'post' })
watch(() => state.expired, e => e && again.value?.showModal(), { flush: 'post' })

async function leave() {
  trouble.value = ''
  try { await signOut() } catch (e) { trouble.value = (e as Error).message }
}
</script>

<template>
  <main v-if="state.phase !== 'ready'" class="door">
    <img src="/the-way.svg" alt="The Way" width="900" height="548" class="door__logo">
    <template v-if="state.phase === 'signed-out'">
      <h1 tabindex="-1">The Desk</h1>
      <p class="lead">Here you change the words on the church website, write for the blog and keep the calendar.</p>
      <p><a class="button" :href="signIn">{{ state.local ? 'Try it on this computer' : 'Sign in with Google' }}</a></p>
    </template>
    <template v-else-if="state.phase === 'failed'">
      <h1 tabindex="-1">The Desk could not open</h1>
      <p class="lead" role="alert">{{ state.why }}</p>
      <p><button type="button" class="button" @click="start">Try again</button></p>
    </template>
    <p v-else class="lead" role="status">One moment…</p>
  </main>

  <template v-else>
    <a class="skip" href="#main">Skip to the page</a>
    <header class="top">
      <RouterLink to="/" class="top__home"><img src="/the-way.svg" alt="The Way" width="900" height="548"><span>The Desk</span></RouterLink>
      <p class="top__who"><span>{{ state.user!.name }}</span><button type="button" class="link" @click="leave">Sign out</button></p>
    </header>
    <p v-if="trouble" class="problem sheet" role="alert">{{ trouble }}</p>
    <main id="main" class="sheet">
      <LiveNote v-if="route.path !== '/review' || state.live?.state === 'going'" :full="route.path === '/'" />
      <RouterView :key="route.path + state.turn" />
    </main>
    <aside v-if="waiting && route.path !== '/review'" class="bar" data-tone="night" aria-label="Not published yet">
      <p>
        <strong>{{ waiting === 1 ? '1 change' : `${waiting} changes` }} not published yet</strong>
        <span v-if="state.unsaved" class="bar__warn">This browser is not letting us keep your work. Please publish before you close it.</span>
        <span v-else>Kept on this device until you publish.</span>
      </p>
      <RouterLink to="/review" class="button button--publish">Review</RouterLink>
    </aside>
  </template>

  <AskDialog />
  <dialog ref="again" class="ask" aria-labelledby="again-title" @cancel.prevent>
    <h2 id="again-title">Please sign in again</h2>
    <p>You were signed out because some time has passed. Everything you wrote is kept on this device, and you come back to this same screen.</p>
    <p class="ask__do"><button type="button" class="button" @click="signInAgain">{{ state.local ? 'Go on, on this computer' : 'Sign in with Google' }}</button></p>
  </dialog>
</template>
