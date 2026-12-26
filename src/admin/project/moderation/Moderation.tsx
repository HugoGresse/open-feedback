import type { AppThunk } from '../../../store'
import { OFPaper } from '../../baseComponents/OFPaper.tsx'
import { TalkList } from './TalkList.tsx'
import { getSpeakers } from '../../../core/speakers/speakerActions'
import { getTalks } from '../../../core/talks/talksActions'
import { useProjectDataLoad } from '../utils/useProjectDataLoad'
import { getTextUserVotes } from './moderationActions'

const loadModerationPage = (): AppThunk<Promise<unknown>> => (dispatch) =>
    Promise.all([
        dispatch(getSpeakers()),
        dispatch(getTalks()),
        dispatch(getTextUserVotes()),
    ])

export const Moderation = () => {
    const dataLoad = useProjectDataLoad(loadModerationPage)

    return (
        <OFPaper>
            <TalkList {...dataLoad} />
        </OFPaper>
    )
}
