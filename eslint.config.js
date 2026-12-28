import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist', 'scripts', 'public/pdfjs'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    // Le français met une espace insécable dans les guillemets et avant « : ».
    rules: { 'no-irregular-whitespace': ['error', { skipJSXText: true, skipStrings: true, skipTemplates: true }] },
  },
)
