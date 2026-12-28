import 'fake-indexeddb/auto'

// jsdom ne fait pas défiler les pages. Chrome récent renvoie une promesse.
window.scrollTo = (() => Promise.resolve()) as typeof window.scrollTo
