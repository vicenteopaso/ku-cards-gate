# Observability

The gate runs in other people's workflows. It has no server and collects nothing (CONSTITUTION-20), so nobody but its users can see what it does. That makes what it shows them all the more important. The template's parts about error trackers, Web Vitals and SLOs do not apply ([ADR-0004](./adr/0004-fit-the-template-to-a-github-action.md)).

## 1. What a run leaves behind

| Where | What | For |
| --- | --- | --- |
| The comment | What calls for action, open cards, answers and who gave them, one suggestion | The reviewer |
| Annotations of the check | One line for each open card and for each answer that calls for action, or why it was not checked | The author |
| Job summary | The same text as the comment | Forks, and anyone without access to the comment |
| Outputs `result` and `open` | For later steps in the workflow | Teams that want to count |
| Log of the job | The annotations, and the details of an unexpected error | Bug reports |

The workflow for answers says in its log whether it ran the check again, and why not. The one that keeps the answers leaves a Git note, and one line in its log for each merged pull request. If one of them fails, GitHub tells whoever commented or merged.

There is no telemetry and no debug mode. A run can be repeated from the event, the diff and the settings, because the result depends on nothing else.

## 2. How we learn that something is wrong

- **Issues.** The form asks for the lines of the diff, because that is all it takes to reproduce a false alarm.
- **Our own pull requests.** The gate runs on them (`known-unknowns`).
- **Trials on real history.** Before a release that changes detectors, run them over the commits of a few public projects and read what they flag. [Detection](./DETECTION.md#how-it-was-tried) has the last result.

## 3. When a release is bad

See [Deployment §4](./DEPLOYMENT.md). Then turn the case into a test, and into a line in [Detection](./DETECTION.md) if it is a limit we accept.

## Related

[Error Handling](./ERROR_HANDLING.md) · [Deployment](./DEPLOYMENT.md)
