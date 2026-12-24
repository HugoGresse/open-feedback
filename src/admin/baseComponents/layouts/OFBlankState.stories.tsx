import type { Meta } from '@storybook/react-vite'
import { OFBlankState } from './OFBlankState.tsx'
import { OFButton } from '../button/OFButton.tsx'

const meta = {
    component: OFBlankState,
    title: 'Admin/BlankState',
} satisfies Meta<typeof OFBlankState>
export default meta

export const WithAction = () => (
    <OFBlankState title="No talks yet" description="Add your first talk.">
        <OFButton>Add talks</OFButton>
    </OFBlankState>
)

export const TextOnly = () => <OFBlankState title="Nothing matches “react”" />
