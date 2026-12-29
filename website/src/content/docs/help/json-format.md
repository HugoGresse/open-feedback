---

title: JSON format of an event
description: The format of the talks and speakers, for an import or a JSON URL.
---

The same format works for a file you import and for a URL OpenFeedback reads.

```json
{
    "sessions": {
        "opening-keynote": {
            "id": "opening-keynote",
            "title": "Opening keynote",
            "speakers": ["ada"],
            "tags": ["Keynote"],
            "startTime": "2027-06-24T09:00:00+02:00",
            "endTime": "2027-06-24T09:45:00+02:00",
            "trackTitle": "Main room"
        },
        "lunch": {
            "id": "lunch",
            "title": "Lunch",
            "hideInFeedback": true
        }
    },
    "speakers": {
        "ada": {
            "id": "ada",
            "name": "Ada Lovelace",
            "photoUrl": "https://example.com/ada.jpg",
            "socialProfil": "https://example.com/ada"
        }
    }
}
```

## Talks, in `sessions`

| Field                  | Required | Content                                                              |
| ---------------------- | -------- | -------------------------------------------------------------------- |
| `id`                   | Yes      | A text without `/`, the same as the key. Votes are linked to it: never change it |
| `title`                | Yes      |                                                                      |
| `speakers`             |          | List of ids of `speakers`                                            |
| `tags`                 |          | List of texts                                                        |
| `startTime`, `endTime` |          | ISO 8601 date and time                                               |
| `trackTitle`           |          | Room or track. In a file read from a URL, write `""` if there is none: without this field, the talk is listed under “undefined” |
| `hideInFeedback`       |          | `true` to leave the talk out of the list, for example a break        |

Write the time zone of the event in the dates, such as `+02:00`. With `Z`, the time is converted to the time zone of the reader, and a talk may move to another day. Without a time zone, everyone sees the time as you wrote it.

## Speakers, in `speakers`

| Field          | Required | Content                                                   |
| -------------- | -------- | --------------------------------------------------------- |
| `id`           | Yes      | A text, the same as the key                               |
| `name`         | Yes      |                                                           |
| `photoUrl`     |          | Address of the photo, with `https://`. Without it, the check of a new event says “Model not valid”, but you can continue |
| `socialProfil` |          | Address of a profile, opened from the name of the speaker |

`speakers` is required, even empty: `"speakers": {}`.

## If you use a URL

- The browser of each attendee reads the file. Its server must accept requests from other websites, with the header `Access-Control-Allow-Origin: *`.
- It must be public, over HTTPS, and stay online after the event: without it, OpenFeedback cannot show the talks.
- A change is visible the next time the page is loaded, unless the file is cached. Send the header `Cache-Control: no-cache` with it, or a short duration.
- Everyone can read it: leave out email addresses and other private data.
