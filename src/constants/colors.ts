const HEX_COLORS = {
    RED_ORANGE: 'rgb(255,86,49)',
    DARK_RED_ORANGE: '#a95543',
    LIGHT_RED_ORANGE: '#ffc1ad',
    // RED_ORANGE, the brand color, is for large surfaces, icons and large texts
    // (3:1 with white: 24px, or 19px in bold). Its darker shades are for smaller
    // texts (WCAG AA, 4.5:1), less red than the same color darkened would be:
    // - ADMIN_PRIMARY behind a white text, or as a text on white
    // - ADMIN_PRIMARY_TEXT as a text on every light background, up to #EEE
    ADMIN_PRIMARY: '#d83d00',
    ADMIN_PRIMARY_TEXT: '#c63800',
    ADMIN_PRIMARY_DARK: '#a83000',
    // The blue of the admin, readable as ADMIN_PRIMARY_TEXT is
    ADMIN_SECONDARY: '#1173c2',
    ADMIN_SECONDARY_DARK: '#0c5088',
    DANGER: '#ee0000',
    SUCCESS: '#38863c',
    BLACK: '#000000',
    DARK_GRAY: '#292929',
    GRAY: '#707070',
    LIGHT_GRAY: '#B3B3B3',
    EXTRA_LIGHT_GRAY: '#F5F5F5',
    WHITE: '#FFFFFF',
    ADMIN_BACKGROUND: '#292929',
    ADMIN_BACKGROUND_LIGHT: '#F5F5F5',
}

export { HEX_COLORS as COLORS, HEX_COLORS }
