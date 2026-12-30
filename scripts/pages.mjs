// Turns the build into a GitHub Pages site and, with "publish", pushes it to the gh-pages branch.
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { OUT } from './out.mjs'
for (const d of ['host', 'screen']) { mkdirSync(join(OUT, d), { recursive: true }); copyFileSync(join(OUT, 'index.html'), join(OUT, d, 'index.html')) }
writeFileSync(join(OUT, '.nojekyll'), '')
if (process.argv[2] === 'publish') {
  const index = join(OUT, '../pages-index'), env = { ...process.env, GIT_INDEX_FILE: index, GIT_WORK_TREE: OUT, GIT_DIR: execFileSync('git', ['rev-parse', '--absolute-git-dir'], { encoding: 'utf8' }).trim() }
  const git = (...a) => execFileSync('git', a, { cwd: OUT, env, encoding: 'utf8' }).trim()
  rmSync(index, { force: true }); git('add', '-A', '-f', '.')
  const sha = git('commit-tree', git('write-tree'), '-m', 'Publish site'); rmSync(index, { force: true })
  git('push', '-f', 'origin', `${sha}:refs/heads/gh-pages`); console.log('Pushed', sha.slice(0, 7), 'to gh-pages')
}
