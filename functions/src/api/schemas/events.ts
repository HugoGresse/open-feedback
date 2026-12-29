import { type Static, Type } from '@sinclair/typebox'
import { IdSchema } from './common'

const HttpUrlSchema = Type.String({ format: 'uri', pattern: '^https?://' })

export const EventSettingsSchema = Type.Object({
    name: Type.String({
        minLength: 1,
        maxLength: 100,
        pattern: '\\S',
        description: 'Event name, shown in the feedback app header.',
    }),
    setupType: Type.Optional(
        Type.Union(
            [
                Type.Literal('openfeedbackv1'),
                Type.Literal('jsonurl'),
                Type.Literal('hoverboardv2'),
            ],
            {
                description:
                    'Where talks and speakers come from: `openfeedbackv1` (managed in OpenFeedback), ' +
                    '`jsonurl` (read from `config.jsonUrl`) or `hoverboardv2` (read from a Hoverboard Firebase project, see `config`). ' +
                    'Defaults to `openfeedbackv1` on creation.',
            }
        )
    ),
    config: Type.Optional(
        Type.Object(
            {
                jsonUrl: Type.Optional(HttpUrlSchema),
                projectId: Type.Optional(Type.String({ minLength: 1 })),
                apiKey: Type.Optional(Type.String({ minLength: 1 })),
                databaseURL: Type.Optional(HttpUrlSchema),
            },
            {
                additionalProperties: false,
                description:
                    'Data source settings: `jsonUrl` for `jsonurl`; `projectId`, `apiKey` and `databaseURL` for `hoverboardv2`. Unused for `openfeedbackv1`.',
            }
        )
    ),
    scheduleLink: Type.Optional(
        Type.Union([HttpUrlSchema, Type.Literal('')], {
            description:
                'Link to the event schedule, shown in the feedback app header. Empty string for none.',
        })
    ),
    favicon: Type.Optional({
        ...HttpUrlSchema,
        description: 'Favicon URL of the feedback app.',
    }),
    logoSmall: Type.Optional({
        ...HttpUrlSchema,
        description:
            'Logo URL shown in the feedback app header and talk pages.',
    }),
    languages: Type.Optional(
        Type.Array(Type.String({ minLength: 2, maxLength: 5 }), {
            uniqueItems: true,
            description:
                'Additional languages (e.g. `fr`, `en-US`) the voting form is translated into. Attendees see the translation matching their browser language.',
        })
    ),
    chipColors: Type.Optional(
        Type.Array(Type.String({ pattern: '^[a-fA-F0-9]{6}$' }), {
            minItems: 1,
            description:
                'Hex colors without `#` used for the vote buttons; the first one is also the accent color of talk pages.',
        })
    ),
    hideEventName: Type.Optional(
        Type.Boolean({
            description:
                'Hide the event name in the feedback app header and show only the logo.',
        })
    ),
    disableSoloTalkRedirect: Type.Optional(
        Type.Boolean({
            description:
                'By default, when the whole event has a single talk, its page opens straight on that talk. Set to true to show the talk list instead.',
        })
    ),
    hideVotesUntilUserVote: Type.Optional(
        Type.Boolean({
            description:
                'During the vote window, hide the vote results of a talk until the attendee loads it again after voting on it, so they do not appear right after a vote. `?displayVotes=true` in the URL always shows them.',
        })
    ),
    privateComments: Type.Optional(
        Type.Boolean({
            description:
                'Only the members of the event and of its organization, and the holders of their API keys, can read the comments. Changing it moves the comments already posted, usually within a minute: `false` makes them all public. Feedback pages that are already open follow it once reloaded.',
        })
    ),
    displayFullDates: Type.Optional(
        Type.Boolean({
            description:
                'Show full dates (weekday, day and month) in the talk list instead of only the weekday and day.',
        })
    ),
    voteStartTime: Type.Optional(
        Type.Union([Type.String({ format: 'date-time' }), Type.Null()], {
            description:
                'ISO 8601 date-time when voting opens. Set together with `voteEndTime`, or both null for no restriction.',
        })
    ),
    voteEndTime: Type.Optional(
        Type.Union([Type.String({ format: 'date-time' }), Type.Null()], {
            description:
                'ISO 8601 date-time when voting closes. Must be after `voteStartTime`.',
        })
    ),
})

export const CreateEventSchema = Type.Object(
    {
        ...EventSettingsSchema.properties,
        id: Type.Optional(
            // Same rules as the admin UI: lowercase, URL-safe and at least 3
            // characters. Reserved app routes are rejected by the service.
            Type.String({
                pattern: '^[a-z0-9-]+$',
                minLength: 3,
                maxLength: 100,
                description:
                    'Event ID (lowercase letters, digits and dashes). Generated automatically when omitted.',
            })
        ),
    },
    {
        additionalProperties: false,
        // Shown as the request body example in the API reference (/docs).
        examples: [
            {
                id: 'sunny-tech-2026',
                name: 'Sunny Tech 2026',
                setupType: 'openfeedbackv1',
                scheduleLink: '',
                favicon: 'https://sunny-tech.io/favicon.png',
                logoSmall: 'https://sunny-tech.io/favicon.png',
                languages: ['fr'],
                chipColors: ['fff111'],
                hideEventName: false,
                disableSoloTalkRedirect: false,
                hideVotesUntilUserVote: true,
                displayFullDates: false,
            },
        ],
    }
)

export const UpdateEventSchema = Type.Partial(EventSettingsSchema, {
    additionalProperties: false,
    minProperties: 1,
})

export type EventSettings = Static<typeof EventSettingsSchema>
export type CreateEvent = Static<typeof CreateEventSchema>
export type UpdateEvent = Static<typeof UpdateEventSchema>

const NullableStringSchema = Type.Unsafe<string | null>({
    type: ['string', 'null'],
})

// Response schema. Deliberately looser than the write schemas: events saved
// by the admin UI (or older versions) may hold values the API would now
// reject (e.g. an ftp:// schedule link). The serializer validates anyOf
// branches at runtime, so strict unions here would turn a read into a 500.
export const EventSchema = Type.Object({
    id: IdSchema,
    name: Type.String(),
    organizationId: Type.Optional(IdSchema),
    setupType: Type.Optional(Type.String()),
    config: Type.Optional(
        Type.Object({
            jsonUrl: Type.Optional(Type.String()),
            projectId: Type.Optional(Type.String()),
            apiKey: Type.Optional(Type.String()),
            databaseURL: Type.Optional(Type.String()),
        })
    ),
    scheduleLink: Type.Optional(Type.String()),
    favicon: Type.Optional(Type.String()),
    logoSmall: Type.Optional(Type.String()),
    languages: Type.Optional(Type.Array(Type.String())),
    chipColors: Type.Optional(Type.Array(Type.String())),
    hideEventName: Type.Optional(Type.Boolean()),
    disableSoloTalkRedirect: Type.Optional(Type.Boolean()),
    hideVotesUntilUserVote: Type.Optional(Type.Boolean()),
    privateComments: Type.Optional(Type.Boolean()),
    displayFullDates: Type.Optional(Type.Boolean()),
    voteStartTime: Type.Optional(NullableStringSchema),
    voteEndTime: Type.Optional(NullableStringSchema),
})
