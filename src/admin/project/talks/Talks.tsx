import type { AppThunk } from '../../../store'
import { getTalks } from '../../../core/talks/talksActions'
import { getSpeakers } from '../../../core/speakers/speakerActions'
import { OFPaper } from '../../baseComponents/OFPaper.tsx'
import { useProjectDataLoad } from '../utils/useProjectDataLoad'
import { TalkList } from './TalkList.tsx'

const loadTalksPage = (): AppThunk<Promise<unknown>> => (dispatch) =>
    Promise.all([dispatch(getTalks()), dispatch(getSpeakers())])

export const Talks = () => {
    const dataLoad = useProjectDataLoad(loadTalksPage)

    return (
        <OFPaper style={{ padding: 0 }}>
            <TalkList {...dataLoad} />
        </OFPaper>
    )
}
