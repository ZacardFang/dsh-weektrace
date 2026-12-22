import os from 'node:os'
import path from 'node:path'
import { WeektraceStore } from './src/store.js'
import { createWorkbench } from './src/workbench.js'
import { ALL_SOURCE_IDS } from './src/sources/index.js'

export const inject = ['sessionQuery', 'webServer']

/**
 * Weektrace host half: a local store, one same-origin HTTP endpoint, and a
 * lightweight weekly timer. Discovery is deterministic; no model is called.
 * Locally detected agents (DSH, OpenCode, Codex, Pi, Antigravity and others)
 * are read through the source registry.
 */
export function apply(ctx, config = {}) {
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  const dataDir = typeof config.dataDir === 'string' && config.dataDir.trim()
    ? path.resolve(config.dataDir)
    : path.join(home, 'weektrace')
  const log = (message) => {
    try {
      ctx.logger?.info?.(message)
    } catch {
      // Logging must never break a scheduled discovery.
    }
  }
  const store = new WeektraceStore({
    dataDir,
    sessionQuery: ctx.sessionQuery,
    now: () => Date.now(),
    config: {
      enabled: config.enabled,
      dayOfWeek: config.dayOfWeek ?? config.weekday,
      time: config.time,
      timezone: config.timezone,
      maxCatchUpWeeks: config.maxCatchUpWeeks,
    },
    homeDir: os.homedir(),
    sources: Array.isArray(config.sources) ? config.sources.filter((id) => ALL_SOURCE_IDS.includes(id)) : ALL_SOURCE_IDS,
    roots: config.roots && typeof config.roots === 'object' ? config.roots : {},
    // One-time copy from the previous release name; the old file is left untouched.
    legacyFiles: [path.join(home, 'weekfold', 'weekfold.json')],
    log,
  })
  const workbench = createWorkbench({ store })
  ctx.effect(
    () => ctx.webServer.register({
      kind: 'prefix',
      path: workbench.routePrefix,
      handler: workbench.handle,
    }),
    'weektrace.http',
  )

  ctx.effect(() => {
    let stopped = false
    let timer = null
    const tick = async () => {
      try {
        const result = await store.tick()
        if (result?.created) log(`weektrace: auto-published ${result.created} weekly draft(s)`)
      } catch (error) {
        log(`weektrace: scheduled pass failed: ${String(error?.message ?? error)}`)
      }
    }
    void (async () => {
      try {
        await store.init()
        const upgraded = await store.autoUpgradeSources()
        if (upgraded?.upgraded) log(`weektrace: merged new sources into ${upgraded.upgraded} draft(s), added ${upgraded.added} item(s)`)
        await tick()
      } catch (error) {
        log(`weektrace: initialisation failed: ${String(error?.message ?? error)}`)
      }
      if (stopped) return
      timer = setInterval(() => { void tick() }, 30_000)
      timer.unref?.()
    })()
    return () => {
      stopped = true
      if (timer) clearInterval(timer)
    }
  }, 'weektrace.scheduler')
}
