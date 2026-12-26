import Grid from '@mui/material/Grid'
import { OFPaper } from '../../baseComponents/OFPaper.tsx'
import { SpeakerList } from './SpeakerList.tsx'
import { getSpeakers } from '../../../core/speakers/speakerActions'
import { useProjectDataLoad } from '../utils/useProjectDataLoad'

export const Speakers = () => {
    const dataLoad = useProjectDataLoad(getSpeakers)

    return (
        <Grid container spacing={2}>
            <Grid size={12}>
                <OFPaper>
                    <SpeakerList {...dataLoad} />
                </OFPaper>
            </Grid>
        </Grid>
    )
}
