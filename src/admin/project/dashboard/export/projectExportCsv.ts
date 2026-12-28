// RFC 4180 CSV flavours of the project export, for spreadsheet users: one
// file with a row per talk (vote counts as columns), one with a row per comment.
import type {
    ExportedTalk,
    ExportedVoteItem,
    ProjectExport,
} from './projectExport'
import { VOTE_TYPE_BOOLEAN, VOTE_TYPE_TEXT } from '../../../../core/contants'
import { toScaleColumns } from '../../../../../functions/src/helpers/scaleVotes'

export type CsvCell = string | number | null | undefined
export type CsvDelimiter = ',' | ';'

/** Byte order mark, so that Excel reads the file as UTF-8. */
export const CSV_BOM = '\uFEFF'

// Spreadsheets run cells starting with these characters as formulas, and the
// comments are written by anonymous attendees.
const FORMULA_PREFIX = /^[=+\-@\t\r]/
// Both delimiters are quoted whatever the file uses: Excel splits on the list
// separator of the system, so an unquoted `;` would start a new cell (that
// the formula check above never sees) on a French or German Excel.
const NEEDS_QUOTES = /[",;\t\r\n]/

/**
 * Excel opens a CSV file with the list separator of the system, which is `;`
 * where the decimal separator is a comma (fr, de...).
 */
export const getCsvDelimiter = (locale?: string): CsvDelimiter =>
    new Intl.NumberFormat(locale).format(1.5).includes(',') ? ';' : ','

const quoteCell = (text: string): string =>
    NEEDS_QUOTES.test(text) ? `"${text.replaceAll('"', '""')}"` : text

export const escapeCsvCell = (
    cell: CsvCell,
    delimiter: CsvDelimiter = ','
): string => {
    if (cell === null || cell === undefined) {
        return ''
    }
    if (typeof cell === 'number') {
        // See getCsvDelimiter: 3.25 would be read as a text, or as a date
        return quoteCell(
            delimiter === ';' ? String(cell).replace('.', ',') : String(cell)
        )
    }
    // Event data comes from external JSON files too: never trust it is a string.
    const raw = String(cell)
    return quoteCell(FORMULA_PREFIX.test(raw) ? `'${raw}` : raw)
}

export const toCsv = (
    header: string[],
    rows: CsvCell[][],
    delimiter: CsvDelimiter = ','
): string =>
    [header, ...rows]
        .map((row) =>
            row.map((cell) => escapeCsvCell(cell, delimiter)).join(delimiter)
        )
        .join('\r\n')
        .concat('\r\n')

// Vote item names label columns: a name already used by another column gets
// the vote item id appended, so that every column can be told apart.
const toVoteItemLabels = (
    voteItems: ExportedVoteItem[],
    otherColumns: string[]
): Map<string, string> => {
    const usedLabels = new Set(otherColumns)
    return new Map(
        voteItems.map((item) => {
            const label = usedLabels.has(item.name)
                ? `${item.name} (${item.id})`
                : item.name
            usedLabels.add(label)
            return [item.id, label]
        })
    )
}

const TALK_COLUMNS = [
    'talkId',
    'title',
    'trackTitle',
    'startTime',
    'endTime',
    'tags',
    'speakers',
]
const TALK_TOTAL_COLUMNS = ['voteCount', 'commentCount']

export const talksToCsv = (
    { voteItems, talks }: ProjectExport,
    delimiter: CsvDelimiter = ','
): string => {
    const countedVoteItems = voteItems.filter(
        (item) => item.type === VOTE_TYPE_BOOLEAN || item.scale
    )
    const labels = toVoteItemLabels(countedVoteItems, [
        ...TALK_COLUMNS,
        ...TALK_TOTAL_COLUMNS,
    ])
    const toColumns = (
        { id, scale }: ExportedVoteItem,
        talk?: ExportedTalk
    ): [column: string, value: CsvCell][] => {
        const label = labels.get(id) ?? id
        const ofItem = ({ voteItemId }: { voteItemId: string }) =>
            voteItemId === id
        return scale
            ? toScaleColumns(label, scale, talk?.scales.find(ofItem)?.counts)
            : [[label, talk?.votes.find(ofItem)?.count ?? 0]]
    }
    const header = [
        ...TALK_COLUMNS,
        ...countedVoteItems.flatMap((item) =>
            toColumns(item).map(([column]) => column)
        ),
        ...TALK_TOTAL_COLUMNS,
    ]
    const rows = talks.map((talk) => {
        return [
            talk.id,
            talk.title,
            talk.trackTitle,
            talk.startTime,
            talk.endTime,
            talk.tags.join(', '),
            talk.speakers.join(', '),
            ...countedVoteItems.flatMap((item) =>
                toColumns(item, talk).map(([, value]) => value)
            ),
            talk.voteCount,
            talk.commentCount,
        ]
    })
    return toCsv(header, rows, delimiter)
}

export const commentsToCsv = (
    { voteItems, talks }: ProjectExport,
    delimiter: CsvDelimiter = ','
): string => {
    const labels = toVoteItemLabels(
        voteItems.filter((item) => item.type === VOTE_TYPE_TEXT),
        []
    )
    const header = [
        'talkId',
        'talkTitle',
        'voteItem',
        'commentId',
        'text',
        'plus',
        'createdAt',
        'updatedAt',
    ]
    const rows = talks.flatMap((talk) =>
        talk.comments.map((comment) => [
            talk.id,
            talk.title,
            labels.get(comment.voteItemId) ?? comment.voteItemId,
            comment.id,
            comment.text,
            comment.plus,
            comment.createdAt,
            comment.updatedAt,
        ])
    )
    return toCsv(header, rows, delimiter)
}
