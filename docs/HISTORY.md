# History preservation

## What is preserved

All original commits retain their original object IDs. This preserves author and committer metadata, timestamps, messages, parent ordering, original file trees, and the signature on V2.5's existing merge. The 15 unique original commits remain reachable from the consolidation branch; the original repository's main tip remains on its first-parent lineage.

| Source branch | Original tip | Preserved branch in this repository |
| --- | --- | --- |
| Cyber-Sentry / main | `78b2e90b79c430cb63b225dd936a7b6645faf24a` | `preserved/Cyber-Sentry/main` |
| Cyber-Sentry-ANITS / main | `4882d750b4955cb1c3a38240e4559b52bc9663b1` | `preserved/Cyber-Sentry-ANITS/main` |
| Cyber-Sentry-v2 / main | `578564f40d572149d176c92064935a62316b508a` | `preserved/Cyber-Sentry-v2/main` |
| Cyber-Sentry-V2.5 / main | `aefe33adf9fc0945d7db31def7ed95a1f9a7a4d5` | `preserved/Cyber-Sentry-V2.5/main` |
| Cyber-Sentry-V2.5 / structure-change | `1cac121f65c9325695557cd0eddab4d028f8f618` | `preserved/Cyber-Sentry-V2.5/structure-change` |

The exposed `refs/pull/1/head` in V2.5 pointed to the same commit as `structure-change`. It adds no unique commit. No tags were present. This guarantee covers all commits reachable from the inventoried source refs; it cannot recover previously deleted, unreachable commits that the source repositories no longer expose.

The source repos, their issues, releases, permissions, and other GitHub metadata are not deleted or moved. Git history preservation does not transfer GitHub issues, stars, Actions run history, or other service metadata.

## Method

The original code directory was moved to `versions/01-original` in a new ordinary commit. The move preserved the directory's exact Git tree.

ANITS, V2, and V2.5 were then joined in that order with separate two-parent merge commits. Each merge used the existing consolidated branch as its first parent and the original source tip as its second parent. An `ours` merge strategy established the parent relationship, and `git read-tree --prefix=...` staged the complete source tree under its destination directory before committing. This is a subtree-style import with full history, not an `ours` merge that discards the imported files.

| Destination | Source tree represented at that path |
| --- | --- |
| `versions/01-original` | `78b2e90:CYBERSENTRY.V2` |
| `variants/anits` | `4882d750^{tree}` |
| `versions/02-v2` | `578564f4^{tree}` |
| `versions/03-v2.5` | `aefe33ad^{tree}` |

The source paths inside older commits do not change. File renames appear only in the new consolidation commits. Shared source commits occur only once in the resulting graph; they are not duplicated by recreating or cherry-picking them.

Documentation, the root ignore file, and verification tooling are added in a later commit. There is no squash, rebase, filter-repo operation, forced remote update, or synthetic recreation with different commit IDs.

Because direct Git transport was unavailable during preparation, the local source objects were read through the authenticated GitHub connector. Commit objects, trees, and binary/text blobs were reconstructed locally and checked against their original Git hashes before the merges. A full Git object check validates their connectivity. The signed merge's original signature bytes were retained, not regenerated or signed by the consolidator.

## Reproduce the checks

From the repository root:

```powershell
powershell -NoProfile -File scripts/Verify-Preservation.ps1
git log --all --graph --oneline
```

The verification script reads [history-manifest.json](history-manifest.json) and fails if any original commit becomes unreachable, any preserved branch tip changes, a recorded merge loses its imported parent, or any frozen snapshot tree changes. It also runs `git fsck --full`.

The pre-publication report is a local verification report. Publication must be confirmed separately by checking the destination's `main` ref and fetching its objects; a local success does not mean GitHub has been updated.

## Making changes later

Ordinary new commits preserve all preceding commits. It is safe to fix code, remove credentials from the latest checkout, change the active layout, or update documentation in new commits. Historical versions remain accessible at their original IDs.

The recorded snapshot-tree check intentionally treats the imported directories as frozen. If future code changes are made inside them, update the verification policy deliberately: retain the original commit and preserved ref records, and record any accepted snapshot divergence rather than weakening the ancestry checks.

Use merge commits when integrating the consolidation branch into main. Do not use squash merge or rebase merge for this import: those methods would omit the imported commit graph from main. A normal fast-forward of main to the prepared consolidation tip preserves all ancestry as well.

Historical credential removal is different from editing current files. Purging a value from old commits changes their hashes and conflicts with exact commit preservation. The owner confirmed the exposed keys are revoked and elected to retain the histories intact.
