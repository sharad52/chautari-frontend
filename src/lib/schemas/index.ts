/**
 * Zod schemas for every entity and request in docs/api/openapi.yaml, with the
 * TypeScript types inferred from them. Shared by server and client code: they
 * hold rules, never secrets. Inputs use z.input (defaults optional), responses
 * z.infer.
 */
export * from './common';
export * from './catalog';
export * from './content';
export * from './people';
export * from './auth';
export * from './booking';
export * from './system';
