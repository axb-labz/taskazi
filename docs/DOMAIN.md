# Domain rules

These rules are enforced in `packages/domain/src/board-tasks.ts`, `board-agents.ts` and `board.ts`. Change them there, with a test, and update the design documentation when a supported rule changes.

The board is task management for a project. People and agents do the same things to a card, and nothing waits for an approval. The only refusals are about the card itself: a field that is not allowed, a value out of range, or a move the card's state does not allow (see Transitions).

## Tasks and statuses

A task has one status:

| Status        | Meaning                                                      |
| ------------- | ------------------------------------------------------------ |
| `inbox`       | To do. A blocked task is also `inbox`, with a `blocker` set. |
| `ready`       | Ready to start.                                              |
| `in_progress` | Being worked on. Set by `claim`, or by a move.               |
| `review`      | Waiting for someone to look at it. Evidence may be attached. |
| `done`        | Finished.                                                    |
| `discarded`   | Thrown away. Can be moved back.                              |

## Creating tasks

- A person or an agent creates a task in To do or Ready. Other statuses are refused.
- The body can set only the fields in `CREATE_FIELDS` (board-tasks.ts). Unknown fields are refused with a 400.

## Transitions

Every action below is open to a person and to an agent alike. The history records who did it.

| Action       | Moves to          | Notes                                                                                                                        |
| ------------ | ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `createTask` | To do or Ready    | Records "Task created", or "Task created by <actor>" for an agent.                                                           |
| `edit`       | same              | Changes the fields in `EDIT_FIELDS`. Start and due dates must be in order.                                                   |
| `claim`      | `in_progress`     | Starting work. The history records who started it. Position goes last in progress.                                           |
| `update`     | same              | Adds a progress entry to the activity. Changes nothing else.                                                                 |
| `block`      | `inbox` + blocker | The reason is shown on the card until it is cleared. Refused for `done` and `discarded`, as for `setBlocker`.                |
| `clearBlock` | `ready`           | Anyone may clear any block, including one set by a person.                                                                   |
| `release`    | `ready`           | Gives up work that is in progress. Refused for any other status.                                                             |
| `submit`     | `review`          | Stores the evidence sent with it.                                                                                            |
| `revise`     | `ready`           | Sends a card in review back, with a note. Refused for any other status.                                                      |
| `markDone`   | `done`            | Clears a blocker without an activity entry. Refused for a discarded card: move it back first.                                |
| `move`       | any               | Clears a blocker and records "unblocked". `done` routes to `markDone`. Refused for a discarded card that is moved to `done`. |
| `setBlocker` | `inbox` + blocker | Refused for `done` and `discarded`.                                                                                          |
| `reorder`    | same              | Needs every card in the column, exactly once.                                                                                |
| `addNote`    | same              | Leaves a comment (up to 2000 characters). It is recorded in the history and changes nothing else.                            |
| `deleteTask` | removed           | Also removes the task's whiteboard cards.                                                                                    |

A status that does not exist, or a list that leaves a card or an item out, is refused.

## History

- Every change worth recording appends one entry to the task's activity: actor (`human` or `agent`), kind, text and time.
- Activity is append-only. Nothing edits or removes an entry.
- Text stored in activity, blockers and evidence is sanitised: local file paths and secret-looking strings are replaced.

## Comments

- A comment is left on a card by a person or an agent. It is an entry in the card's history, so it keeps its author and its time.
- The card's Comments section shows the comments only; the history shows every change, comments included.
- A comment changes nothing else on the card.

## Positions

- Each task has a `position` within its status column. Moving a task to a column puts it last.
- Positions are integers used only for ordering inside a column. Gaps are allowed.

## Descriptions and notes

- A description is a list of nodes: paragraphs, links and images. Links and images must be https, and text must not contain control characters or `<` or `>`.
- Descriptions are validated when they are written. When they are loaded they are kept exactly as stored, so a row written by an older rule is not lost by an unrelated save. The web app skips notes it cannot display safely.

## Checklists

- Items have an id, text, `state` (`todo`, `doing`, `done`) and `checked` (true only when `done`).
- At most 100 items per task. Each item text is up to 1000 characters.
- Plain-string items from very old data are converted to `todo` items on load.
- A stored checklist is loaded as it was saved, even over the limits above. The limits apply again when a checklist is written.

## Colours

- Nine colours can be chosen: slate (default), brown, red, pink, violet, blue, teal, yellow, orange.
- Older names are mapped to current ones on load (gold→yellow, plum→violet, sky→blue, lime→teal, green→teal).
- An unknown colour falls back to slate.

## Canvas

- Item kinds: `sticky` (fixed palette), `text`, `shape` (rect, ellipse, line, arrow), `image`, `task` (a card that points at one task in the same project).
- Images must be PNG, JPEG, WebP or GIF data URLs up to about 1.5 MB. Their description (`alt`) is up to 300 characters and is stored only for images.
- Rich text on the canvas is limited to 20,000 characters before sanitising.
- Item ids are random. The server refuses a client-supplied id that already exists.

## Projects

- A board always keeps at least one project.
- Project names are 1 to 80 characters. Descriptions are up to 280 characters.
- Deleting a project deletes its tasks and whiteboard.

## Backups

- Export writes the whole database with `VACUUM INTO`. The copy is the board as it is.
- Import adds a backup's projects as new copies, named "(imported)" with new ids, and changes nothing already on the board. Tasks keep their content, checklists, notes, history and whiteboard items. A copied card keeps its status, so a card that was in progress is still in progress.
- Anything in a backup that fails today's checks is left out, and the import reports what it left out.

## Agents on the shared board

- An agent uses the agent API or MCP tools with the same task lifecycle rules as a person. It connects with a workspace key or legacy project token; those credentials do not create separate task ownership.
- Each agent connects with its own key. Its changes are recorded under `agent:<key name>`, for example `agent:Claude Code`, so the history shows who did what.
- Agents may delete cards, clear blocks, and move cards to any column. The platform does not ask an agent for approval. If the person wants to approve a delete, their agent client asks them before it makes the call. Agents may not delete whiteboard items; a person deletes those.
- An agent sees what changed on the board since its last call (`what_changed`), including the changes made by people and other agents.
- Every entry in a task's history names who made it: `You` for a person, and the key's name for an agent (`agent:Claude Code`).
