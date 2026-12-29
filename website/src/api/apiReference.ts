import { SITE_URL } from '../config/site.ts'
import {
    BASE_URL,
    bodyOf,
    type Endpoint,
    endpoints,
    type Parameter,
} from './openapi.ts'
import {
    fieldsToMarkdown,
    REQUEST,
    RESPONSE,
    typeOf,
} from './schemaToMarkdown.ts'

// The API documentation, as Markdown. Both the page of the documentation
// (src/content.config.ts) and llms.txt (src/pages/llms.txt.ts) publish it.
// The endpoints come from the description of the API. What a schema cannot say
// is written here: check it against functions/src/api when that changes.

/** Interactive reference, served by the API itself. */
export const API_EXPLORER_URL = `${BASE_URL}/`

const guide = `Base URL: \`${BASE_URL}\`. Requests and responses are JSON. The same reference, where you can try the calls, is at [${API_EXPLORER_URL.replace('https://', '').replace(/\/$/, '')}](${API_EXPLORER_URL}).

The API reads and updates events, talks and speakers, and exports votes. It cannot vote, and it cannot delete an event, a talk, a speaker or a vote. An update of an event can still remove data: a language you leave out of \`languages\` loses its translations in the voting form, and a new \`favicon\` or \`logoSmall\` deletes the image uploaded before for this event.

The endpoints of talks and speakers are for the events which keep them in OpenFeedback (\`setupType\`: \`openfeedbackv1\`). The export of votes is for the ones which read them from a JSON URL (\`jsonurl\`).

## Authentication

Send an API key in the \`x-api-key\` header of every request:

\`\`\`sh
curl ${BASE_URL}/events/me -H "x-api-key: $OPENFEEDBACK_API_KEY"
\`\`\`

This call needs the key of an event. With the key of an organization, call \`/organizations/me\`.

There are two kinds of keys. Both are in the admin, under **Integration**, in the event or in the organization. A new event already has its key: show it and copy it. For an organization, choose **Generate API key** the first time.

- An event key starts with \`ofproj_\`. It only reaches its own event.
- An organization key starts with \`oforg_\`. It reaches every event of the organization, and it is the only one that can create events.

An event or an organization has one key at a time: **Rotate key** makes a new one, and the previous one stops working at once. A key gives access to private comments and to the settings, so keep it on a server. Never put it in a web page or in a mobile app.

## Errors

An error has an HTTP status and a JSON body: \`{ "error": "Event not found", "success": false }\`. When the request does not match what the endpoint expects, \`error\` is a code such as \`FST_ERR_VALIDATION\` and \`reason\` says what is wrong. With a \`500\`, \`error\` may be an object: read \`reason\`.

- \`400\`: invalid request. An unknown field, a wrong type, an API key which does not start with \`ofproj_\` or \`oforg_\`, or, for the export of votes, a JSON URL which does not answer.
- \`401\`: no API key, or an unknown one.
- \`403\`: the event does not manage its talks in OpenFeedback, or the endpoint needs an organization key.
- \`404\`: not found, or not reachable with this key. The API does not tell them apart.
- \`409\`: the id is already used, or the record changed since it was read.
- \`413\`: the body is larger than 1 MiB.
- \`415\`: the header \`content-type: application/json\` is missing.
- \`500\`: unexpected error.
- \`503\`: too many changes at the same time. Try again later.

## Limits

- Types are strict: \`"name": 123\` is refused, not converted. Unknown fields are refused in the bodies. Unknown query parameters are refused by the lists of talks and speakers, and ignored by the other endpoints.
- Dates need the seconds and a time zone: \`2027-06-24T09:00:00+02:00\` or \`2027-06-24T07:00:00Z\`.
- A request body is at most 1 MiB.
- The lists of talks and speakers have at most 100 records per page. Pass the \`nextCursor\` of a page as \`after\` to get the next one, until it is \`null\`. The export of votes has no pages: it returns every talk at once.
- Talks and speakers have a \`revision\`. Send the last one you read with an update: if the record changed in the meantime, the API answers \`409\`. Read it again, then retry.
- There is no quota per key. The API runs on a limited number of servers shared by everyone: read the votes every few minutes rather than every second.
- Responses are never cached (\`Cache-Control: no-store\`), and every origin is accepted (CORS).`

/** What the description of an endpoint leaves out. */
const notes: Record<string, string> = {
    'GET /events/{projectId}/votes':
        'It needs an event which reads its talks from a JSON URL (`config.jsonUrl`), and answers `400` for the others: export their votes from the dashboard of the admin. There is one session per talk of the JSON file: the votes of a talk removed from the file are not exported. Each session has `sessionId`, `title`, `speakers` (ids), `speakersName` and `tags` (three texts, separated by commas) and `trackTitle`, then one field per item of the voting form, with the name of the item. A choice is a number. A comment item is one text: each comment, followed by its votes in parentheses, the one of its author included. Hidden and deleted comments are left out. An item without any vote on the talk has no field: read it as 0. Give each item its own name: of two choices with the same name, only one is exported.',
    'POST /events':
        'The ids of the pages of the website and of the app, such as `admin` or `help`, are refused with `400`. The example needs the key of an organization.',
    'POST /events/{projectId}/talks': `The API cannot set the date, the track or the tags of a talk: add them in the admin, or import the talks from a [JSON file](${SITE_URL}/help/json-format/). As long as one talk has no date, the address of the event opens on the talks without a date instead of the first day.`,
    'POST /events/{projectId}/speakers':
        'The API only sets the name. Add the photo and the profile link in the admin.',
}

const parametersToMarkdown = (
    title: string,
    parameters: Parameter[] = [],
    place: Parameter['in']
) => {
    const items = parameters
        .filter((parameter) => parameter.in === place)
        .map(
            ({ name, required, schema, description }) =>
                `- \`${name}\` (${typeOf(schema)}, ${required ? 'required' : 'optional'})${description ? `: ${description}` : ''}`
        )
    return items.length > 0 ? [`${title}:`, items.join('\n')] : []
}

const exampleOf = ({ method, path, operation }: Endpoint) => {
    const body = bodyOf(operation.requestBody)
    if (!body?.example) {
        return []
    }
    return [
        'Example:',
        [
            '```sh',
            `curl -X ${method} ${BASE_URL}${path} \\`,
            '  -H "x-api-key: $OPENFEEDBACK_API_KEY" \\',
            '  -H "content-type: application/json" \\',
            `  -d '${JSON.stringify(body.example, null, 2)}'`,
            '```',
        ].join('\n'),
    ]
}

const endpointToMarkdown = (endpoint: Endpoint, level: string) => {
    const { name, operation } = endpoint
    const body = bodyOf(operation.requestBody)?.schema
    const statuses = Object.keys(operation.responses)
    const success = statuses.find((status) => status.startsWith('2'))
    const response = success && bodyOf(operation.responses[success])?.schema
    const errors = statuses.filter((status) => !status.startsWith('2'))
    return [
        `${level} ${name}`,
        operation.description.trim(),
        ...(notes[name] ? [notes[name]] : []),
        ...parametersToMarkdown('Path', operation.parameters, 'path'),
        ...parametersToMarkdown('Query', operation.parameters, 'query'),
        ...(body
            ? [
                  body.minProperties
                      ? `Body, at least ${body.minProperties} ${body.minProperties > 1 ? 'fields' : 'field'}:`
                      : 'Body:',
                  fieldsToMarkdown(body, REQUEST).join('\n'),
              ]
            : []),
        ...exampleOf(endpoint),
        ...(response
            ? [
                  `Response \`${success}\`:`,
                  fieldsToMarkdown(response, RESPONSE).join('\n'),
              ]
            : []),
        `Errors: ${errors.map((status) => `\`${status}\``).join(', ')}.`,
    ].join('\n\n')
}

const tags = [...new Set(endpoints.flatMap(({ operation }) => operation.tags))]

const endpointsReference = [
    '## Endpoints',
    ...tags.flatMap((tag) => [
        `### ${tag}`,
        ...endpoints
            .filter(({ operation }) => operation.tags.includes(tag))
            .map((endpoint) => endpointToMarkdown(endpoint, '####')),
    ]),
].join('\n\n')

/** Its titles start at level 2, below the one of the page. */
export const apiReference = `${guide}\n\n${endpointsReference}\n`

/** The same, as one section of level 2: "## Authentication" becomes "###…". */
export const apiReferenceSection = (title: string) =>
    `## ${title}\n\n${apiReference.replace(/^(#{2,}) /gm, '$1# ')}`

const unknownNote = Object.keys(notes).find(
    (name) => !endpoints.some((endpoint) => endpoint.name === name)
)
if (unknownNote) {
    throw new Error(
        `apiReference.ts has a note on ${unknownNote}: no such endpoint`
    )
}
