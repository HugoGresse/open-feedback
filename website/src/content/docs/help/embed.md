---

title: Embed the pages
description: Show OpenFeedback in an iframe or a mobile app, with its URL parameters, or use a community library.
---

## In a web page

```html
<iframe
    src="https://openfeedback.io/<event id>/2027-06-24/<talk id>?hideHeader=true"
    title="Feedback on this talk"
    width="100%"
    height="700"
></iframe>
```

In a mobile app, open the same address in a web view.

## Parameters

| Parameter                          | Effect                                                                                                      |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `hideHeader=true`                  | Hides the header of the event and the search. On the page of a talk, hides its title, date and speakers too |
| `forceColorScheme=light` or `dark` | Forces the light or the dark theme. By default, the page follows the device                                 |
| `displayVotes=true`                | Shows the results even if the event hides them until people vote. Private comments stay private             |

The links inside the page do not keep the parameters. Give the full address of the talk or of the day, as above: `/<event id>` alone redirects to a day and loses them. If the event has a single talk, give the address of the talk: the one of the day redirects to it and loses them too.

## Libraries

There is no official library. The community made one for Android, in Kotlin: [openfeedback-android-sdk](https://github.com/paug/openfeedback-android-sdk), by Gérard Paligot and Martin Bonnin.

## With your own interface

The [API](/help/api/) manages the talks of an event which keeps them in OpenFeedback, or exports the votes of an event which reads its talks from a JSON URL. It does not do both for the same event. It cannot send votes: use the pages above for that.
