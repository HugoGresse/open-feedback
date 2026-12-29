---

title: Talks and speakers
description: Add talks and speakers by hand, or import them from a JSON file.
---

These pages are for the events which keep their talks in OpenFeedback. If yours come from a JSON URL or from Hoverboard, change them at the source.

## By hand

In **Speakers**, choose **Add speaker**. Only the name is required. You can add a photo (JPEG or PNG, less than 20 MB, or SVG, less than 5 MB) and the link of a social profile.

In **Talks**, choose **Add talks**. Only the title is required.

- **Start time** and **End time** put the talk under its day.
- **Track title** is the name of the room or the track.
- **Tags** help to find the talk.
- **Speaker(s)** links it to the speakers you added.

## Import a JSON file

You can import a file into an existing event, as many times as you want. In **Talks** or **Speakers**, open the arrow next to the add button and choose **Import a JSON file**. Or in **Settings**, choose **Import talks and speakers**. Paste the content or select the file, in the [JSON format](/help/json-format/), then check the summary before you confirm.

OpenFeedback compares the ids:

- An id which is not in the event yet: the talk or the speaker is added.
- An id which is already there: the fields filled in the file replace the current ones. Fields that are missing or empty are kept. An empty list (`[]`) empties the current list.
- Talks and speakers which are not in the file stay in the event. Votes are kept.

## From your own tool

The [API](/help/api/) creates and updates talks and speakers one by one.

## Before you delete a talk

Its votes stay in the database. If you add a talk with the same id through an import, it gets them back.
