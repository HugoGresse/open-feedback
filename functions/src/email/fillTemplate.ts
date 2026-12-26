import { escape as escapeHtml } from 'lodash'

// Values written by users: keep them on one line in the subject
export const toHeaderText = (value: string): string =>
    String(value ?? '').replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ')

// The templates hold HTML, so only the user values are encoded. A replacer
// function keeps `$&`-like patterns in those values literal.
export const fillTemplate = (
    template: string,
    values: Record<string, string>,
    encode: (value: string) => string = escapeHtml
): string =>
    template.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
        Object.hasOwn(values, key) ? encode(values[key]) : placeholder
    )
