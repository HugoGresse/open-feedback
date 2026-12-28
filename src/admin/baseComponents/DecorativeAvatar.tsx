import Avatar, { type AvatarProps } from '@mui/material/Avatar'

export interface DecorativeAvatarProps
    extends Omit<AvatarProps, 'alt' | 'children' | 'src'> {
    name?: string | null
    src?: string | null
}

/**
 * The picture of someone whose name is written next to it: without an `alt`,
 * screen readers would not read the name twice. When the picture is broken, the
 * first letter of the name replaces it, as MUI does from the `alt`.
 */
export const DecorativeAvatar = ({
    name,
    src,
    ...props
}: DecorativeAvatarProps) => (
    <Avatar {...props} alt="" src={src ?? undefined}>
        {src ? name?.[0] : undefined}
    </Avatar>
)
