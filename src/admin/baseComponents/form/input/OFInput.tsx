import type { ReactNode, Ref } from 'react'
import styled from 'styled-components'
import { fontSize, fontWeight, space } from 'styled-system'
import { COLORS } from '../../../../constants/colors'
import InputBase, {
    inputBaseClasses,
    type InputBaseProps,
} from '@mui/material/InputBase'
import { styled as muiStyled, useTheme } from '@mui/material/styles'

const IconWrapper = styled.div`
    position: absolute;
    top: 17px;
    left: 10px;
`

const OFInputBase = muiStyled(InputBase)({
    [`& .${inputBaseClasses.input}`]: {
        paddingLeft: 12,
        '&:-internal-autofill-selected': {
            backgroundColor: 'transparent',
        },
        '&::placeholder': {
            color: COLORS.GRAY,
            opacity: 1,
        },
    },
})

const OFInputStyled = styled(OFInputBase)<{ $primaryColor: string }>`
    height: 40px;
    font-size: 16px;
    ${(props) =>
        props.error ? `border: 1px solid #F00;` : `border: 1px solid #EEE;`}
    ${(props) =>
        props.error ? `box-shadow: 0px 1px 3px rgba(255,0,0, 0.3);` : ``}
    width: 100%;
    background: ${COLORS.WHITE};
    border-radius: 2px;
    box-sizing: border-box;
    ${fontSize}
    ${fontWeight}
    ${space}
    color:${COLORS.DARK_GRAY};

    &::selected {
        background-color: 'transparent';
    }
    &:focus-within {
        ${(props) => `border: 1px solid ${props.$primaryColor};`}
    }
    &:hover {
        border-color: #bbb;
    }
`

export interface OFInputProps extends InputBaseProps {
    // Ref forwarded to the InputBase root element
    forwardedRef?: Ref<HTMLDivElement>
    icon?: ReactNode
}

export function OFInput(props: OFInputProps) {
    const theme = useTheme()

    const { forwardedRef, ...otherProps } = props

    return (
        <>
            {otherProps.icon && <IconWrapper>{otherProps.icon}</IconWrapper>}
            <OFInputStyled
                ref={forwardedRef}
                $primaryColor={theme.palette.primary.main}
                id={otherProps.name}
                {...otherProps}
            />
        </>
    )
}
