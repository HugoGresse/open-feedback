---

title: Results and exports
description: Read the dashboard, and export the votes and comments as JSON or CSV.
---

## Dashboard

**Dashboard** shows:

- the number of votes, voters and comments, and the votes per hour,
- the most voted, most commented and least voted talks,
- one card per scale of the voting form.

The numbers of the first card are counted from the votes when you open the page, at most every 15 minutes. The ones of the talks are updated with each vote.

They do not count the same things. In the first card, comments are apart from the votes. In the ranking of the talks, chips and comments are added together, and scales are not. It is normal that the totals differ.

## Export

In the first card of the dashboard, choose **Export**:

| Export                              | Content                  |
| ----------------------------------- | ------------------------ |
| **JSON: talks, votes and comments** | Everything, for a script |
| **CSV: votes per talk**             | One line per talk        |
| **CSV: comments**                   | One line per comment     |

Hidden and deleted comments are not exported. The comments of an event with private comments are: keep the file private.

If your event reads its talks from a JSON URL, the [API](/help/api/) can export its votes as well.

## Share them with the speakers

The page of a talk shows its votes, and its comments unless they are private: send its link to the speaker. With private comments, send the lines of the export about their talk.

If the results are hidden until people vote, add `?displayVotes=true` to the link.

## Start again

**Settings**, then **Reset votes to zero** deletes all the votes and comments, for example after a rehearsal. It cannot be undone. An editor of the organization cannot do it, unless they are a member of the event.
