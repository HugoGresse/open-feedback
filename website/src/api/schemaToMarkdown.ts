import type { Schema } from './openapi.ts'

const count = (value: number, unit: string) =>
    `${value} ${unit}${value > 1 ? 's' : ''}`

const range = (
    min: number | undefined,
    max: number | undefined,
    unit: string
) => {
    if (min && max) {
        return `${min} to ${count(max, unit)}`
    }
    if (max) {
        return `at most ${count(max, unit)}`
    }
    return min ? `at least ${count(min, unit)}` : undefined
}

const isNull = ({ type, enum: values }: Schema) =>
    type === 'null' || values?.[0] === null

const parenthesize = (type: string) =>
    /[ ,]/.test(type) && !type.startsWith('`') ? `(${type})` : type

/** `string, 1 to 100 characters`, `"a" or "b"`, `array of string`… */
export const typeOf = (schema: Schema): string => {
    if (schema.anyOf) {
        const types = schema.anyOf.map((option) =>
            isNull(option) ? 'null' : parenthesize(typeOf(option))
        )
        return [...new Set(types)].join(' or ')
    }
    if (schema.enum) {
        return schema.enum.map((value) => `\`"${value}"\``).join(' or ')
    }
    const type =
        schema.type === 'array' && schema.items
            ? `array of ${parenthesize(typeOf(schema.items))}`
            : schema.format
              ? `${schema.type} (${schema.format})`
              : (schema.type ?? 'any')
    return [
        schema.nullable ? `${type} or null` : type,
        range(schema.minLength, schema.maxLength, 'character'),
        range(schema.minItems, schema.maxItems, 'item'),
        schema.uniqueItems ? 'no duplicates' : undefined,
        // `\S` only says "not blank"
        schema.pattern && schema.pattern !== '\\S'
            ? `pattern \`${schema.pattern}\``
            : undefined,
        schema.default !== undefined
            ? `default \`"${schema.default}"\``
            : undefined,
    ]
        .filter(Boolean)
        .join(', ')
}

interface Presence {
    required: string
    optional: string
}
export const REQUEST: Presence = { required: 'required', optional: 'optional' }
export const RESPONSE: Presence = {
    required: 'always present',
    optional: 'may be absent',
}

/** One item per field, the fields of an object or of a list below it. */
export const fieldsToMarkdown = (
    schema: Schema,
    presence: Presence,
    depth = 0
): string[] =>
    Object.entries(schema.properties ?? {}).flatMap(([name, field]) => {
        const isRequired = schema.required?.includes(name)
        const text = field.description ? `: ${field.description}` : ''
        return [
            `${'    '.repeat(depth)}- \`${name}\` (${typeOf(field)}, ${isRequired ? presence.required : presence.optional})${text}`,
            ...fieldsToMarkdown(field.items ?? field, presence, depth + 1),
        ]
    })
