# Version history

I keep the project under versions 0, 1, 2, 2.5, and 3 while retaining all 15 earlier repository commits.

## Original branches

| Repository | Branch | Original tip |
| --- | --- | --- |
| Cyber-Sentry | main | `78b2e90b79c430cb63b225dd936a7b6645faf24a` |
| Cyber-Sentry-v2 | main | `578564f40d572149d176c92064935a62316b508a` |
| Cyber-Sentry-ANITS | main | `4882d750b4955cb1c3a38240e4559b52bc9663b1` |
| Cyber-Sentry-V2.5 | main | `aefe33adf9fc0945d7db31def7ed95a1f9a7a4d5` |
| Cyber-Sentry-V2.5 | structure-change | `1cac121f65c9325695557cd0eddab4d028f8f618` |

Each tip is retained under `preserved/<repository>/<branch>`. ANITS is an ancestor of V2; V2.5 shares their earlier history and includes the `structure-change` merge. The original repository has its own independent history.

## Merge and organization

The repositories were joined with merge commits, preserving the original commit IDs, authors, timestamps, messages, trees, and parent links. V2.5's existing signed merge is retained.

The initial imports are recorded at `7501fab226e31a4756b35a1a3a55a8033d796a77`. Directory cleanup and documentation updates follow in ordinary commits.

All versions now live in `versions/`:

- `0/` - base version
- `1/` - V2 repository
- `2/` - ANITS
- `2.5/` - V2.5 repository
- `3/` - latest working version, based on 2.5

Each version uses `frontend/`, `backend/`, and `cowrie/`. Docker build contexts and proxy paths follow that layout. The base version model assets live in `models/`, and the version 1 technical documents live in `docs/`.

## Verify preservation

From the repository root:

```powershell
powershell -NoProfile -File scripts/Verify-Preservation.ps1
git log --all --graph --oneline
```

The script checks all original commits, the preserved branch tips, merge parents, original import trees, and the current version layout against [history-manifest.json](history-manifest.json).

Further code changes can be made in new commits without altering earlier commits. Update the current layout hashes in the manifest when changing a version; retain the original commit and import records.
