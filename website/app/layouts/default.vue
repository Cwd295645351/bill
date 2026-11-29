<template>
  <div class="shell">
    <SiteHeader />
    <main id="main-content" class="shell__main">
      <slot />
    </main>
    <SiteFooter />
  </div>
</template>

<style scoped>
.shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.shell__main {
  flex: 1 0 auto;
}
</style>
