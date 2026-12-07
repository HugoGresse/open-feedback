import type { ProjectApi } from '../../core/setupType/projectApi.ts'

/**
 * Counts the speakers of an event: server side when its source implements
 * countSpeakers() (no speaker loaded), otherwise by loading them.
 */
export const countSpeakers = async (
    api: Pick<ProjectApi, 'getSpeakers' | 'countSpeakers'>
): Promise<number> => {
    if (api.countSpeakers) {
        return api.countSpeakers()
    }
    // A JSON url event may have no speakers key
    const speakers = await api.getSpeakers()
    return Object.keys(speakers ?? {}).length
}
