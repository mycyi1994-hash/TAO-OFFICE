// Only a local Miniflare database. Never provisions remotely.
import './sites-env.mjs'
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import path from 'node:path'
const out = path.resolve('.sites-runtime', 'office-database')
mkdirSync(out, { recursive: true })
const config = path.join(out, 'wrangler.json')
const sql = path.join(out, 'schema.sql')
writeFileSync(
  config,
  JSON.stringify({
    name: 'tao-office-local',
    compatibility_date: '2026-05-15',
    d1_databases: [
      {
        binding: 'DB',
        database_name: 'site-creator-d1',
        database_id: '00000000-0000-4000-8000-000000000000',
      },
    ],
  }),
)
writeFileSync(
  sql,
  readFileSync('drizzle/0000_smooth_sugar_man.sql', 'utf8').replaceAll(
    'CREATE TABLE ',
    'CREATE TABLE IF NOT EXISTS ',
  ),
)
const r = spawnSync(
  process.execPath,
  [
    'node_modules/wrangler/bin/wrangler.js',
    'd1',
    'execute',
    'DB',
    '--config',
    config,
    '--local',
    '--persist-to',
    path.resolve('.wrangler/state'),
    '--file',
    sql,
  ],
  { env: { ...process.env, WRANGLER_SEND_METRICS: 'false' }, stdio: 'inherit' },
)
if (r.error) throw r.error
process.exitCode = r.status || 0
