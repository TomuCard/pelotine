import 'fake-indexeddb/auto'

// jsdom ne fait pas défiler les pages. Chrome récent renvoie une promesse.
window.scrollTo = (() => Promise.resolve()) as typeof window.scrollTo

// jsdom ne sait pas ouvrir les fenêtres de dialogue.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true
}
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false
}
