import { GridItem } from '../../layout/Grid.tsx'
import styles from './TalkVoteSeparator.module.css'

export const TalkVoteSeparator = () => {
    return (
        <GridItem data-testid="VoteItem">
            <hr className={styles.separator} />
        </GridItem>
    )
}
