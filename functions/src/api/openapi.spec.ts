import type { FastifyInstance } from 'fastify'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mockFirebaseAdminApp } from '../testUtils/firestoreMock'

// The website builds its API page and llms.txt from this file, without
// installing the functions. After a change of the API, update it with
// `npx vitest run src/api/openapi.spec.ts -u` from functions/.
const WEBSITE_OPENAPI = '../../../website/src/data/openapi.json'

describe('OpenAPI description', () => {
    let fastify: FastifyInstance

    beforeEach(async () => {
        mockFirebaseAdminApp({})
        const { createFastifyAPI } = await import('./api')
        fastify = await createFastifyAPI()
        await fastify.ready()
    })

    afterEach(() => fastify.close())

    it('is the one the website publishes', async () => {
        await expect(
            `${JSON.stringify(fastify.swagger(), null, 4)}\n`
        ).toMatchFileSnapshot(WEBSITE_OPENAPI)
    })
})
