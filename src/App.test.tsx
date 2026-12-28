import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { App } from './App'

afterEach(cleanup)

test("explique l'installation et mène à la politique de confidentialité", () => {
  render(<App />)
  expect(screen.getByText('Sur iPhone, avec Safari')).toBeTruthy()
  expect(screen.queryByRole('button')).toBeNull()
  expect(screen.getByText('Confidentialité').getAttribute('href')).toMatch(/confidentialite\.html$/)
})

test("propose un bouton quand le navigateur sait installer l'app", () => {
  render(<App />)
  const prompt = vi.fn().mockResolvedValue(undefined)
  act(() => void window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt })))
  fireEvent.click(screen.getByRole('button', { name: "Installer l'app" }))
  expect(prompt).toHaveBeenCalledTimes(1)

  act(() => void window.dispatchEvent(new Event('appinstalled')))
  expect(screen.getByText("L'app est installée")).toBeTruthy()
})
