import type { AppThunk } from '../../../../store'
import {
    type EventData,
    normalizeEventData,
} from '../../../../core/setupType/eventDataNormalization'
import { JsonImportApi } from '../../../../core/setupType/jsonimport/JsonImportApi'
import { PROJECT_TYPE_JSONIMPORT } from '../../../../core/setupType/projectApi'
import {
    validate,
    type ValidationResult,
} from '../../../../core/setupType/validation'
import { getSpeakers } from '../../../../core/speakers/speakerActions'
import { getTalks } from '../../../../core/talks/talksActions'
import { getModelErrors } from '../../setupTypeForms/validation/modelErrors'
import { validationText } from '../../setupTypeForms/validation/validationString.tsx'
import {
    type ImportSummary,
    readExistingIds,
    readTalkIdsWithVotes,
    writeEventData,
} from './importEventData'
import {
    assertValidEventIds,
    buildImportPlan,
    type ImportPlan,
} from './importPlan'

export class InvalidEventDataError extends Error {
    readonly errors: string[]

    constructor(errors: string[]) {
        super(errors.join('\n'))
        this.name = 'InvalidEventDataError'
        this.errors = errors
    }
}

const VALID_TALK_CHECKS = {
    idValid: true,
    titleValid: true,
    startEndTimeValid: true,
    trackTitleValid: true,
    speakersValid: true,
    tagsValid: true,
}

// The event may have its talks already: a file with speakers only is fine
const withOptionalTalks = (result: ValidationResult): ValidationResult =>
    !result.talksObjectFound && result.speaker.speakerCount > 0
        ? {
              ...result,
              talksObjectFound: true,
              talk: { ...result.talk, ...VALID_TALK_CHECKS },
          }
        : result

const getBlockingErrors = (result: ValidationResult): string[] =>
    result.dataAvailable
        ? getModelErrors(
              // A speaker photo is optional: only a warning
              {
                  ...result,
                  speaker: { ...result.speaker, photoUrlValid: true },
              },
              PROJECT_TYPE_JSONIMPORT
          )
        : [validationText.connection[PROJECT_TYPE_JSONIMPORT].error]

/**
 * What importing this data into the event would do. Only reads.
 *
 * @throws InvalidEventDataError when the data does not match the model.
 */
export const prepareImport = async (
    projectId: string,
    rawData: EventData
): Promise<ImportPlan> => {
    const data = normalizeEventData(rawData)
    const result = await validate(new JsonImportApi({ jsonData: data }))
    const errors = getBlockingErrors(withOptionalTalks(result))
    if (errors.length > 0) {
        throw new InvalidEventDataError(errors)
    }
    assertValidEventIds(data)

    const [existing, talkIdsWithVotes] = await Promise.all([
        readExistingIds(projectId),
        readTalkIdsWithVotes(projectId),
    ])
    return {
        ...buildImportPlan(data, existing, talkIdsWithVotes),
        speakersWithoutPhoto: !result.speaker.photoUrlValid,
    }
}

// Neither a failure to load the lists, nor a project API that is not ready
// (it throws at once), may replace the outcome of the import.
const refreshLists = (): AppThunk<Promise<unknown>> => (dispatch) =>
    Promise.allSettled([
        (async () => dispatch(getTalks()))(),
        (async () => dispatch(getSpeakers()))(),
    ])

// An import closed while it waits for the connection still ends later: the next
// one waits for it, or the older file could be saved last.
let lastImport: Promise<unknown> = Promise.resolve()

const runAfterLastImport = <T>(run: () => Promise<T>): Promise<T> => {
    const current = lastImport.then(run)
    lastImport = current.catch(() => undefined)
    return current
}

/** Adds and updates the talks and speakers of an event that already exists. */
export const importIntoEvent =
    (
        projectId: string,
        data: EventData,
        onProgress?: (written: ImportSummary) => void
    ): AppThunk<Promise<ImportSummary>> =>
    async (dispatch) => {
        try {
            return await runAfterLastImport(async () =>
                writeEventData(
                    projectId,
                    data,
                    await readExistingIds(projectId),
                    onProgress
                )
            )
        } finally {
            // Also after a failure: the first batches may be saved
            await dispatch(refreshLists())
        }
    }
