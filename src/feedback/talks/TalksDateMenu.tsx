import { useAppSelector } from '../../store'
import { getTalksDatesSelector } from '../../core/talks/talksSelectors'
import {
    getProjectIdSelector,
    getProjectSelectedDateSelector,
    isFullDatesDisplayedSelector,
} from '../project/projectSelectors'
import { useTranslation } from 'react-i18next'
import { TALK_NO_DATE } from '../../core/talks/talksUtils'
import { TalkDateMenuItem, TalkDateMenuItemBlank } from './TalkDateMenuItem.tsx'
import { getDateMenuItems } from './dateMenuItems'
import styles from './TalksDateMenu.module.css'

export const TalksDateMenu = () => {
    const { t } = useTranslation()
    const talksDates = useAppSelector(getTalksDatesSelector)
    const selectedDate = useAppSelector(getProjectSelectedDateSelector)
    const currentProjectId = useAppSelector(getProjectIdSelector)
    const displayFullDates = useAppSelector(isFullDatesDisplayedSelector)

    if (talksDates.length === 1 && talksDates.includes(TALK_NO_DATE)) {
        return ''
    }

    return (
        <ul className={styles.menu}>
            {getDateMenuItems(talksDates, selectedDate).map((date, index) => (
                <li key={index}>
                    {date === null ? (
                        <TalkDateMenuItemBlank>…</TalkDateMenuItemBlank>
                    ) : (
                        <TalkDateMenuItem
                            date={date}
                            url={`/${currentProjectId}/${
                                date === TALK_NO_DATE ? '' : date
                            }`}
                            noDateLabel={t('talks.menuNoDate')}
                            isSelected={date === selectedDate}
                            displayFullDates={displayFullDates}
                        />
                    )}
                </li>
            ))}
        </ul>
    )
}
