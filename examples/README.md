# Examples

Two made-up pull requests and what the gate really does with them. `npm run generate` runs the entry point of the action on the files in `source/`, with a local stand-in for GitHub, and writes down what it posts.

| | Description | Diff | Comment | Check |
| --- | --- | --- | --- | --- |
| Passes | [description](./source/passing.description.md) | [diff](./source/passing.diff) | [passing.md](./passing.md) | [output](./passing.check.txt) |
| Blocked | [description](./source/blocked.description.md) | [diff](./source/blocked.diff) | [blocked.md](./blocked.md) | [output](./blocked.check.txt) |
