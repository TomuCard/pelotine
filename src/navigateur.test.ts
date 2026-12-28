import { expect, test } from 'vitest'
import { lireNavigateur } from './navigateur'

const ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko)'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15'

test.each([
  [`${ANDROID} Chrome/143.0.0.0 Mobile Safari/537.36`, 5, 'chrome'],
  ['Mozilla/5.0 (Android 16; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0', 5, 'firefox'],
  [`${ANDROID} SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36`, 5, 'samsung'],
  [`${IPHONE} Version/26.0 Mobile/15E148 Safari/604.1`, 5, 'iphone'],
  [`${IPHONE} Mobile/15E148 Instagram 400.0`, 5, 'integre'],
  [MAC, 5, 'iphone'],
  [MAC, 0, 'ordinateur'],
  ['Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0', 0, 'ordinateur'],
])('%s', (agent, doigts, attendu) => {
  expect(lireNavigateur(agent, doigts)).toBe(attendu)
})
