---

title: Accessibility
description: What is done for the accessibility of OpenFeedback, how it is checked, and what is not.
---

OpenFeedback is built to be used by everyone, with a keyboard too.

## What is checked

The pages where people vote and the admin of events and organizations are checked with [axe](https://github.com/dequelabs/axe-core) on every code change, with their menus and dialogs. So are the pages of this website. A reported problem fails our tests.

## What is not

Automated checks do not find everything:

- OpenFeedback has not been audited against WCAG or RGAA, and we do not claim to conform to them.
- We have not tested it with screen readers.

## Known limits

- In the color picker of the admin, the eyedropper and the switch between HEX, RGB and HSL only work with a mouse. The sliders and the HEX field work with the keyboard.
- The logos, the photos and the texts of an event come from its organizers.

## Report a problem

If something gets in your way, please tell us: [write to us](/contact/), or [open an issue on GitHub](https://github.com/HugoGresse/open-feedback/issues/new). Say which page it was, and what you use to browse (for example a screen reader, or the keyboard alone).
