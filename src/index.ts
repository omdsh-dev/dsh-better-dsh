/**
 * Better DSH's single host row owns its minimal row settings and the one-time
 * old-config migration into the independent dsh-better-subagent /
 * dsh-better-compact / dsh-better-ask-user rows. Presets are still delivered by
 * bundle patches. Browser code is an esbuild-bundled closure factory. The PTC
 * deadline exemption is owned by the independent dsh-better-ptc singleton row.
 *
 * The bundled workflow skills were removed: this row registers no
 * skill provider and the package ships no `skills/` tree.
 */

import type { Context } from '@deepseek-ai/cordis'
import { mountMigration } from './migrate.js'
import { mountMigrationAdmission } from './admission.js'
import { mountSettings } from './settings.js'
export { Config } from './config.js'
export type { BetterDshConfig } from './config.js'

/** Cordis plugin name (the profile row id is `apollo-skills`). */
export const name = 'apollo-skills'

/** Mount the row settings and the one-time old-config migration. */
export function apply(ctx: Context, config?: unknown): void {
  if (typeof ctx.inject === 'function') {
    const onResult = typeof ctx.on === 'function' ? mountMigrationAdmission(ctx as unknown as Parameters<typeof mountMigrationAdmission>[0]) : undefined
    const settings = mountSettings(ctx as unknown as Parameters<typeof mountSettings>[0], config)
    mountMigration(ctx as unknown as Parameters<typeof mountMigration>[0], config, { legacyImport: settings.legacyImport, onResult })
  }
}
