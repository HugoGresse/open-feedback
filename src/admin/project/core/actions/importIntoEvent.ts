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
    const errors = getBlockingErrors(result)
    if (errors.length > 0) {
        throw new InvalidEventDataError(errors)
    }
    assertValidEventIds(data)

    return buildImportPlan(
        data,
        await readExistingIds(projectId),
        result.speaker.photoUrlValid
            ? []
            : [
                  validationText.model[PROJECT_TYPE_JSONIMPORT].speaker
                      .photoUrlValid,
              ]
    )
}

/** Adds and updates the talks and speakers of an event that already exists. */
export const importIntoEvent =
    (projectId: string, data: EventData): AppThunk<Promise<ImportSummary>> =>
    async (dispatch) => {
        try {
            return await writeEventData(projectId, data)
        } finally {
            // Also after a failure: the first batches may be saved
            await Promise.all([dispatch(getTalks()), dispatch(getSpeakers())])
        }
    }
