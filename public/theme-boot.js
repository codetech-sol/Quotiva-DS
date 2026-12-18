try {
  var theme = localStorage.getItem('codetech.theme')
  var systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  if (theme === 'dark' || (theme !== 'light' && systemDark)) {
    document.documentElement.classList.add('dark')
  }
} catch (error) {
  /* Theme defaults to light when storage is unavailable. */
}
