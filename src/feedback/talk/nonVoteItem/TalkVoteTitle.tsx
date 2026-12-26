import { GridItem } from '../../layout/Grid.tsx'
import { Text } from '../../../baseComponents/ui/Text.tsx'
import type { VoteItem } from '../../../core/models'

interface TalkVoteTitleProps {
    voteItem: VoteItem
}

export const TalkVoteTitle = ({ voteItem }: TalkVoteTitleProps) => {
    return (
        <GridItem data-testid="VoteItem">
            <Text variant="h4" as="h3">
                {voteItem.name}
            </Text>
        </GridItem>
    )
}
