import fs from 'node:fs'
import path from 'node:path'
import {
    initializeTestEnvironment,
    type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'

export type TokenOptions = NonNullable<
    Parameters<RulesTestEnvironment['authenticatedContext']>[1]
>

export const emailToken = (email_verified: boolean): TokenOptions => ({
    email_verified,
    firebase: { sign_in_provider: 'password' },
})
export const phoneToken: TokenOptions = {
    firebase: { sign_in_provider: 'phone' },
}
export const anonymousToken: TokenOptions = {
    firebase: { sign_in_provider: 'anonymous' },
}

/** One project id per spec: they clear their database while others run. */
export const createRulesTestEnv = (projectId: string) =>
    initializeTestEnvironment({
        projectId,
        firestore: {
            rules: fs.readFileSync(
                path.join(__dirname, 'firestore.rules'),
                'utf8'
            ),
        },
    })
