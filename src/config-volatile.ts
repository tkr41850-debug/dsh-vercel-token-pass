/**
 * Helpers for DSH's volatile profile-config references.
 *
 * The loader marks supported settings fields volatile and hands them to the
 * plugin as frozen `{ get() }` references that are written in place. Reading a
 * fresh plain value for every request lets saved settings reach the next model
 * call without restarting the plugin.
 */

export function markVolatile<S>(schema: S): S {
  return (schema as S & { volatile(): S }).volatile()
}

export function markVolatileFields<D extends Record<string, unknown>>(
  fields: D,
  skip: readonly string[] = [],
): D {
  return Object.fromEntries(
    Object.entries(fields).map(([name, schema]) => [name, skip.includes(name) ? schema : markVolatile(schema)]),
  ) as D
}

export interface VolatileRef {
  get(): unknown
}

export function isVolatileRef(value: unknown): value is VolatileRef {
  return typeof value === 'object'
    && value !== null
    && !Array.isArray(value)
    && Object.isFrozen(value)
    && typeof (value as VolatileRef).get === 'function'
}

/** Read every top-level field, resolving volatile references to fresh plain values. */
export function unwrapVolatileConfig<C>(config: C): C {
  if (typeof config !== 'object' || config === null) return config
  const plain: Record<string, unknown> = {}
  for (const [field, value] of Object.entries(config as Record<string, unknown>)) {
    plain[field] = isVolatileRef(value) ? value.get() : value
  }
  return plain as C
}
