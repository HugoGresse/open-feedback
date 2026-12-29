import description from '../data/openapi.json' with { type: 'json' }

// The description the API makes of itself, from the schemas of its routes
// (functions/src/api). functions/src/api/openapi.spec.ts fails when this file
// is not up to date.

export interface Schema {
    type?: string
    description?: string
    format?: string
    pattern?: string
    enum?: string[]
    anyOf?: Schema[]
    items?: Schema
    properties?: Record<string, Schema>
    required?: string[]
    nullable?: boolean
    default?: string
    minLength?: number
    maxLength?: number
    minItems?: number
    maxItems?: number
    uniqueItems?: boolean
    minProperties?: number
}

interface Content {
    content?: { 'application/json': { schema: Schema; example?: unknown } }
}

export interface Parameter {
    name: string
    in: 'path' | 'query'
    required?: boolean
    description?: string
    schema: Schema
}

export interface Operation {
    tags: string[]
    description: string
    parameters?: Parameter[]
    requestBody?: Content
    responses: Record<string, Content & { description: string }>
}

export interface Endpoint {
    /** `GET /events/me`: names the endpoint everywhere. */
    name: string
    method: string
    path: string
    operation: Operation
}

const [server] = description.servers
if (!server) {
    throw new Error('openapi.json has no server')
}
export const BASE_URL = server.url.replace(/\/$/, '')

/** The path without the slash the router accepts at its end as well. */
const toPath = (path: string) => path.replace(/(.)\/$/, '$1')

export const endpoints: Endpoint[] = Object.entries(
    description.paths as unknown as Record<string, Record<string, Operation>>
).flatMap(([path, operations]) =>
    Object.entries(operations).map(([method, operation]) => ({
        name: `${method.toUpperCase()} ${toPath(path)}`,
        method: method.toUpperCase(),
        path: toPath(path),
        operation,
    }))
)

export const bodyOf = (content: Content | undefined) =>
    content?.content?.['application/json']
