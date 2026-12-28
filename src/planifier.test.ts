import { afterEach, expect, test, vi } from 'vitest'
import { planifier } from './planifier'

function changerVisibilite(etat: DocumentVisibilityState) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(etat)
  document.dispatchEvent(new Event('visibilitychange'))
}

afterEach(() => vi.restoreAllMocks())

test("attend l'arrière-plan pour installer, et n'installe qu'une fois", () => {
  const installer = vi.fn()
  changerVisibilite('visible')
  planifier(installer)
  expect(installer).not.toHaveBeenCalled()

  changerVisibilite('hidden')
  changerVisibilite('visible')
  changerVisibilite('hidden')
  expect(installer).toHaveBeenCalledTimes(1)
})

test("installe tout de suite si l'app est déjà en arrière-plan", () => {
  const installer = vi.fn()
  changerVisibilite('hidden')
  planifier(installer)
  expect(installer).toHaveBeenCalledTimes(1)
})

test("n'efface pas une saisie : prendre une photo met l'app en arrière-plan", () => {
  const installer = vi.fn()
  let occupe = true
  changerVisibilite('visible')
  planifier(installer, () => occupe)
  changerVisibilite('hidden')
  expect(installer).not.toHaveBeenCalled()

  occupe = false
  changerVisibilite('visible')
  changerVisibilite('hidden')
  expect(installer).toHaveBeenCalledTimes(1)
})
