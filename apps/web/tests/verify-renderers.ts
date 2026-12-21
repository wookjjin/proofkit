import { globSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { build } from 'vite'

for (const mode of ['vapor', 'vdom']) {
  const expected = mode === 'vapor' ? 'defineVaporComponent' : 'defineComponent'
  const checked = new Set<string>()
  await build({
    mode,
    build: { write: false },
    plugins: [{
      name: 'verify-renderer',
      enforce: 'post',
      transform(code, id) {
        if (!id.includes('.vue?vue&type=script')) return
        const file = id.split('?')[0]
        const helper = code.match(/\bdefine(?:Vapor)?Component\b/)?.[0]
        assert.equal(helper, expected, file)
        console.log(mode, file, helper)
        checked.add(file)
      },
    }],
  })
  assert.deepEqual(checked, new Set(globSync('src/**/*.vue').map(file => resolve(file))))
}
