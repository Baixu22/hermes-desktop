'use strict'

/**
 * prepare-bootstrap-cache.cjs
 *
 * CI-only script that pre-builds bootstrap artifacts for inclusion in the
 * packaged Electron app via extraResources.  These artifacts are extracted
 * at first-launch time (by electron/bootstrap-runner.cjs) to skip the
 * slowest install.ps1 stages.
 *
 * This script is NOT called during `npm run build` -- it runs as a
 * separate CI step when producing a "full" installer.
 *
 * Prerequisites:
 *   - uv on PATH (or UV_BIN env override)
 *   - git on PATH
 *   - Node.js >= 20
 *
 * Output structure (build/bootstrap-cache/):
 *   uv/uv.exe              -- portable uv binary
 *   venv.tar.gz            -- pre-built Python venv with all deps
 *   hermes-agent/          -- pre-cloned source tree (optional, large)
 *
 * Environment variables:
 *   HERMES_AGENT_COMMIT    -- pinned commit SHA (required)
 *   HERMES_AGENT_REPO      -- repo URL (default: https://github.com/NousResearch/hermes-agent.git)
 *   UV_BIN                 -- path to uv executable (default: uv on PATH)
 *   SKIP_VENV_CACHE        -- set to 1 to skip venv build (fast iteration)
 *   SKIP_SOURCE_CACHE      -- set to 1 to skip source tree copy
 */

const fs = require('node:fs')
const path = require('node:path')
const { spawn, execSync } = require('node:child_process')

const DESKTOP_ROOT = path.resolve(__dirname, '..')
const CACHE_ROOT = path.join(DESKTOP_ROOT, 'build', 'bootstrap-cache')

const HERMES_AGENT_REPO =
  process.env.HERMES_AGENT_REPO || 'https://github.com/NousResearch/hermes-agent.git'
const HERMES_AGENT_COMMIT = process.env.HERMES_AGENT_COMMIT

function rmrf(dir) {
  fs.rmSync(dir, { recursive: true, force: true })
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true })
}

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      stdio: 'inherit',
      ...opts
    })
    child.on('close', code => {
      if (code !== 0) reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}`))
      else resolve()
    })
    child.on('error', reject)
  })
}

async function stageUv() {
  const uvBin = process.env.UV_BIN || 'uv'
  const destDir = path.join(CACHE_ROOT, 'uv')
  ensureDir(destDir)
  const dest = path.join(destDir, 'uv.exe')

  // Try uv's own location, then PATH
  try {
    const which = process.platform === 'win32' ? 'where' : 'which'
    const found = execSync(`${which} ${uvBin}`, { encoding: 'utf8' }).trim().split(/\r?\n/)[0]
    if (found) {
      console.log(`[prepare-bootstrap-cache] copying uv from ${found}`)
      fs.copyFileSync(found, dest)
      return
    }
  } catch {}

  // Download from Astral's installer if not already present
  console.log('[prepare-bootstrap-cache] downloading uv from astral.sh...')
  const tmpPs1 = path.join(CACHE_ROOT, 'uv-install.ps1')
  await run('powershell', [
    '-NoProfile', '-Command',
    `Invoke-WebRequest -Uri https://astral.sh/uv/install.ps1 -OutFile "${tmpPs1}"; & "${tmpPs1}" -NoProfile`
  ])

  // The installer puts uv in ~/.cargo/bin or %USERPROFILE%\.cargo\bin
  const cargoBin = process.platform === 'win32'
    ? path.join(process.env.USERPROFILE, '.cargo', 'bin', 'uv.exe')
    : path.join(process.env.HOME, '.cargo', 'bin', 'uv')
  if (fs.existsSync(cargoBin)) {
    fs.copyFileSync(cargoBin, dest)
    console.log(`[prepare-bootstrap-cache] uv staged from ${cargoBin}`)
  }
}

async function stageVenv() {
  if (process.env.SKIP_VENV_CACHE === '1') {
    console.log('[prepare-bootstrap-cache] SKIP_VENV_CACHE=1, skipping venv build')
    return
  }
  if (!HERMES_AGENT_COMMIT) {
    console.warn('[prepare-bootstrap-cache] no HERMES_AGENT_COMMIT, skipping venv build')
    return
  }

  const workDir = path.join(CACHE_ROOT, '_work')
  rmrf(workDir)
  ensureDir(workDir)

  // Clone hermes-agent at the pinned commit
  console.log(`[prepare-bootstrap-cache] cloning hermes-agent@${HERMES_AGENT_COMMIT.slice(0, 12)}...`)
  await run('git', ['clone', '--depth', '1', '--branch', HERMES_AGENT_COMMIT, HERMES_AGENT_REPO, workDir])

  // Create venv and install deps
  const uvBin = process.env.UV_BIN || 'uv'
  console.log('[prepare-bootstrap-cache] running uv sync...')
  await run(uvBin, ['sync', '--extra', 'all', '--locked'], {
    cwd: workDir,
    env: { ...process.env, UV_PROJECT_ENVIRONMENT: path.join(workDir, '.venv') }
  })

  // Create tar.gz of .venv
  const venvDir = path.join(workDir, '.venv')
  const destArchive = path.join(CACHE_ROOT, 'venv.tar.gz')
  console.log(`[prepare-bootstrap-cache] creating ${destArchive}...`)

  if (process.platform === 'win32') {
    // Windows: use tar (available since Win10 17063)
    await run('tar', ['-czf', destArchive, '-C', workDir, '.venv'])
  } else {
    await run('tar', ['-czf', destArchive, '-C', workDir, '.venv'])
  }

  const stat = fs.statSync(destArchive)
  console.log(`[prepare-bootstrap-cache] venv.tar.gz: ${(stat.size / 1024 / 1024).toFixed(1)} MB`)

  // Cleanup work dir
  rmrf(workDir)
}

async function stageSourceTree() {
  if (process.env.SKIP_SOURCE_CACHE === '1') {
    console.log('[prepare-bootstrap-cache] SKIP_SOURCE_CACHE=1, skipping source tree copy')
    return
  }
  if (!HERMES_AGENT_COMMIT) {
    console.warn('[prepare-bootstrap-cache] no HERMES_AGENT_COMMIT, skipping source tree copy')
    return
  }

  const workDir = path.join(CACHE_ROOT, '_work_src')
  const destDir = path.join(CACHE_ROOT, 'hermes-agent')
  rmrf(workDir)
  rmrf(destDir)
  ensureDir(destDir)

  console.log(`[prepare-bootstrap-cache] cloning hermes-agent source tree@${HERMES_AGENT_COMMIT.slice(0, 12)}...`)
  await run('git', ['clone', '--depth', '1', '--branch', HERMES_AGENT_COMMIT, HERMES_AGENT_REPO, workDir])

  // Copy essential directories, skip .git and heavy node_modules
  console.log('[prepare-bootstrap-cache] copying source tree...')
  if (process.platform === 'win32') {
    await run('robocopy', [workDir, destDir, '/E', '/NFL', '/NDL', '/NJH', '/NJS', '/nc', '/ns', '/np',
      '/XD', '.git', 'node_modules', '.venv', 'venv', '__pycache__', '.pytest_cache'])
  } else {
    await run('rsync', ['-a', '--exclude=.git', '--exclude=node_modules', '--exclude=.venv',
      '--exclude=venv', '--exclude=__pycache__', workDir + '/', destDir + '/'])
  }

  rmrf(workDir)
  console.log('[prepare-bootstrap-cache] source tree staged')
}

async function main() {
  console.log('[prepare-bootstrap-cache] === starting ===')
  rmrf(CACHE_ROOT)
  ensureDir(CACHE_ROOT)

  await stageUv()
  await stageVenv()
  // Source tree is large (~150 MB) and the git clone stage is relatively fast.
  // Only stage it when explicitly requested (CI full builds).
  if (process.env.STAGE_SOURCE_TREE === '1') {
    await stageSourceTree()
  }

  // List what we built
  console.log('[prepare-bootstrap-cache] === built contents ===')
  walk(CACHE_ROOT).forEach(f => {
    const rel = path.relative(CACHE_ROOT, f)
    const size = fs.statSync(f).size
    console.log(`  ${rel} (${(size / 1024).toFixed(0)} KB)`)
  })
  console.log('[prepare-bootstrap-cache] === done ===')
}

function walk(root) {
  const results = []
  const stack = [root]
  while (stack.length) {
    const current = stack.pop()
    let entries
    try { entries = fs.readdirSync(current, { withFileTypes: true }) } catch { continue }
    for (const entry of entries) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) stack.push(full)
      else results.push(full)
    }
  }
  return results.sort()
}

main().catch(err => {
  console.error(`[prepare-bootstrap-cache] ERROR: ${err.message}`)
  process.exit(1)
})
