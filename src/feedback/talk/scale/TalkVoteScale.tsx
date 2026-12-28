import {
    type FocusEvent,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react'
import type {
    ScaleCounts,
    ScaleValue,
} from '../../../../functions/src/helpers/scaleVotes'
import type { Vote, VoteItem } from '../../../core/models'
import { GridItem } from '../../layout/Grid.tsx'
import type { OnScaleChange } from '../TalkVote.tsx'
import { ScaleVote } from './ScaleVote.tsx'

/** An arrow key selects each step it goes through: only the last one counts. */
const KEYBOARD_SAVE_DELAY_MS = 700

interface TalkVoteScaleProps {
    voteItem: VoteItem
    /** The user vote on this scale. */
    userVote?: Vote
    votes?: ScaleCounts
    chipColors?: string[]
    onScaleChange: OnScaleChange
}

interface UnsavedAnswer {
    save: () => void
    timer: number
}

export const TalkVoteScale = ({
    voteItem,
    userVote,
    votes,
    chipColors,
    onScaleChange,
}: TalkVoteScaleProps) => {
    const [unsavedValue, setUnsavedValue] = useState<ScaleValue>()
    const unsavedAnswer = useRef<UnsavedAnswer>(null)

    const discardUnsavedAnswer = () => {
        window.clearTimeout(unsavedAnswer.current?.timer)
        unsavedAnswer.current = null
        setUnsavedValue(undefined)
    }
    const saveUnsavedAnswer = () => {
        const save = unsavedAnswer.current?.save
        discardUnsavedAnswer()
        save?.()
    }
    const onUnmount = useEffectEvent(saveUnsavedAnswer)
    useEffect(() => () => onUnmount(), [])

    const onChange = (value: ScaleValue | null, isKeyboard?: boolean) => {
        discardUnsavedAnswer()
        if (value === null || !isKeyboard) {
            onScaleChange(voteItem, value)
            return
        }
        setUnsavedValue(value)
        unsavedAnswer.current = {
            save: () => onScaleChange(voteItem, value),
            timer: window.setTimeout(saveUnsavedAnswer, KEYBOARD_SAVE_DELAY_MS),
        }
    }

    const onBlur = ({ currentTarget, relatedTarget }: FocusEvent) => {
        if (!currentTarget.contains(relatedTarget)) {
            saveUnsavedAnswer()
        }
    }

    if (!voteItem.scale) {
        return null
    }

    return (
        <GridItem data-testid="VoteItem" onBlur={onBlur}>
            <ScaleVote
                name={voteItem.name}
                scale={voteItem.scale}
                value={unsavedValue ?? userVote?.value}
                votes={votes}
                chipColors={chipColors}
                onChange={onChange}
            />
        </GridItem>
    )
}
