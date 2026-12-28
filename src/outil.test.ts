import { expect, test } from 'vitest'
import { ecrireOutil, lireOutil } from './outil'

test('le choix et la taille se lisent dans la phrase', () => {
  expect(lireOutil('Crochet 4 mm')).toEqual({ type: 'Crochet', taille: '4 mm' })
  expect(lireOutil('aiguilles')).toEqual({ type: 'Aiguilles', taille: '' })
  expect(lireOutil('')).toEqual({ type: null, taille: '' })
})

test('un texte libre déjà saisi n’est jamais perdu', () => {
  for (const phrase of [
    '3,5',
    'Crochets 3 et 4',
    'Aiguille 4 mm',
    'Crochet 4 et aiguilles 5',
    'Aiguilles circulaires 4 mm',
  ]) {
    expect(ecrireOutil(lireOutil(phrase))).toBe(phrase)
  }
})
