# mini_git.py · requirements

A single Python file, `mini_git.py`, that implements a small subset of git. The repository it
writes must be readable by real git, and it must read repositories that real git wrote (as long
as they use only loose objects).

This is a specification, not a guide. It says what the program must do and how it will be
checked. How to do it is yours to work out.

Work in `~/lab/git/minigit/`. Compare against git 2.53 in the same WSL session.

## Constraints

- Python 3 as shipped with Ubuntu 26.04. One file, run as `python3 mini_git.py <command> [args]`.
- Allowed modules: `hashlib`, `zlib`, `os`, `pathlib`, `argparse`, `struct`, `time`, `sys`. Nothing else, not even from the standard library.
- Never call the real `git` from `mini_git.py`. Real git is only used by you, in the acceptance tests.
- Errors go to stderr with a short message and a non-zero exit code. No Python tracebacks for expected errors (not a repository, unknown object, missing file).
- Output goes to stdout with a trailing newline, except `cat-file -p` of a blob, which prints the exact bytes.

## Out of scope

Packfiles, packed refs, tags, merges, branches other than the current one, remotes, the
`.gitignore` file, symlinks, submodules, index extensions, SHA-256 repositories, Windows paths.
If the program meets a packfile or an unsupported feature, it says so and exits non-zero.

## The object format (interface)

This is the one part fixed by real git, so it is stated here.

- An object is a header followed by the content. The header is the type (`blob`, `tree` or `commit`), one space, the content length in bytes as a decimal number, and one NUL byte: `<type> <size>\0`.
- The object id is the SHA-1 of header plus content, written as 40 lowercase hex characters.
- The stored file is the zlib-compressed header plus content, at `.git/objects/<first 2 hex>/<remaining 38 hex>`.
- Writing an object that already exists is not an error and must not change the file.

The layouts of tree and commit content, and of the index file, are documented in the references
below. Read them there; getting them byte-exact is the core of the exercise.

## Repository discovery

Every command except `init` finds the repository by looking for a `.git` directory in the current
directory, then in each parent directory up to the filesystem root. Paths given by the user are
relative to the current directory; paths stored in the index and trees are relative to the top of
the working tree and use `/`.

## Commands

### init [path]

- Creates the repository in `path`, or in the current directory if no path is given.
- Creates `.git/`, `.git/objects/`, `.git/refs/heads/`, `.git/refs/tags/`, a `HEAD` file that points at `refs/heads/main`, and a minimal `config` with repository format version 0, `bare = false`.
- Refuses, with an error, if `.git` already exists there.
- Prints the path of the new `.git` directory.

### hash-object [-w] file

- Prints the blob id of the file's exact bytes.
- With `-w`, also stores the blob in the object database. Without `-w`, it writes nothing and does not need to be inside a repository.

### cat-file (-t | -s | -p) object

- `object` is a full 40-character id. Accepting a unique prefix of at least 4 characters is optional.
- `-t` prints the type, `-s` prints the content size in bytes (from the header).
- `-p` prints the content in a readable form:
  - blob: the raw bytes, unchanged.
  - commit: the raw text, unchanged.
  - tree: one line per entry in the same layout real `git cat-file -p` uses: six-digit mode (directories shown as `040000`), type, id, a tab, the name.
- An unknown id is an error. A header whose size does not match the content length is an error.

### add path...

- Each path is a file, or a directory whose files are added recursively. The `.git` directory is never added.
- For each file: store the blob, then record the path, mode and blob id in the index. Mode is `100755` if the file is executable by its owner, otherwise `100644`.
- Adding a path that is already in the index replaces its entry. Removing files from the index is not required.
- Choose one index format and state which in a comment at the top of the file:
  - **Path A, own format.** Your own file at `.git/mini_index`, in a format you design. It must be stable across runs, sorted by path, and never named `.git/index`, so real git does not try to read it.
  - **Path B, real format.** `.git/index`, version 2, with no extensions, including the trailing checksum. Real git must accept it.
- Objects must be real-git-compatible either way.

### write-tree

- Builds tree objects from the current index: one tree per directory, nested trees for subdirectories, entries ordered the way real git orders them (note the rule for directory names in the tree format documentation).
- Stores every tree and prints the id of the root tree.
- An empty index produces the empty tree and prints its id.

### commit -m message

- Runs the equivalent of `write-tree`, then stores a commit object with that tree.
- Parent: the commit that the current branch points to, if any. The first commit has no parent.
- Message: the text from `-m`, stored with exactly one trailing newline.
- Identity, each value taken from the first one that is set:
  - author name: `GIT_AUTHOR_NAME`, then `user.name` from `.git/config` (optional to support), then `mini`.
  - author email: `GIT_AUTHOR_EMAIL`, then `user.email` from `.git/config` (optional), then `mini@example.com`.
  - committer name and email: `GIT_COMMITTER_NAME` and `GIT_COMMITTER_EMAIL`, then the author values.
- Dates: `GIT_AUTHOR_DATE` and `GIT_COMMITTER_DATE` if set, in git's internal format, a Unix timestamp and an offset such as `1700000000 +0000`, optionally with `@` before the timestamp. Each one that is unset becomes the current time and the local UTC offset, as in real git (the committer date does not fall back to the author date).
- Updates `refs/heads/<branch>` (the branch named in `HEAD`) to the new commit id, creating the file if needed, and prints the id.
- If `HEAD` is detached (holds an id instead of `ref: ...`), updates `HEAD` itself.

### log

- Starts at the commit `HEAD` resolves to and follows the first parent until a commit has none.
- For each commit prints at least: `commit <id>`, `Author: <name> <email>`, a date line, a blank line, the message indented by four spaces, and a blank line between commits.
- Matching real git's date text exactly is optional. Matching the order and the ids is required.
- On a repository with no commits, prints an error and exits non-zero.

### checkout commit directory

- Writes the full snapshot of `commit` into `directory`, creating it if needed.
- Refuses if `directory` exists and is not empty.
- Recreates subdirectories, file contents byte for byte, and the executable bit for `100755` entries.
- Does not change `HEAD`, the index, or any ref.

## Acceptance tests

Run each in a fresh directory under `~/lab/git/minigit/`. "Same" means byte-identical output.

1. **Blob ids.** For several files (empty, one line, no trailing newline, a binary file such as a small PNG, a file over 1 MB), `mini_git.py hash-object` prints the same id as `git hash-object`.
2. **Objects are readable by git.** After `mini_git.py init` and `mini_git.py hash-object -w`, `git cat-file -t`, `-s` and `-p` on that id give the expected type, size and exact content.
3. **Git objects are readable by mini_git.** In a repository created and committed by real git (before any `git gc`), `mini_git.py cat-file -t/-s/-p` gives the same output as `git cat-file` for a blob, a tree and a commit.
4. **Trees match.** Stage the same set of files, including a nested directory, a file and a directory with names that sort differently with and without a trailing `/` (for example `foo.txt`, `foo/bar.txt`, `foo-bar.txt`), and an executable file, with both tools in two separate repositories. `mini_git.py write-tree` prints the same id as `git write-tree`.
5. **Commits match.** With the same files, and the same `GIT_AUTHOR_NAME`, `GIT_AUTHOR_EMAIL`, `GIT_AUTHOR_DATE`, `GIT_COMMITTER_NAME`, `GIT_COMMITTER_EMAIL`, `GIT_COMMITTER_DATE` set, a first commit and a second commit made by `mini_git.py commit -m` have the same ids as the ones made by `git commit -m` with the same message.
6. **Git reads the history.** In a repository built only with `mini_git.py` (init, add, three commits), `git log --format='%H %an %s'` lists the three commits in the right order with the right names and subjects, and `git cat-file -p HEAD` shows the expected tree and parent.
7. **Git finds nothing wrong.** On that same repository, `git fsck --full` reports no errors (dangling objects are acceptable).
8. **Index (path B only).** After `mini_git.py add`, `git ls-files -s` lists every path with the right mode and blob id, and `git status` shows the files as staged, not as untracked, and reports no index errors.
9. **Index (path A only).** `git status` in the repository does not fail and does not mention `mini_index`.
10. **Log matches.** On a repository with commits made by real git, the ids printed by `mini_git.py log`, in order, equal `git log --format=%H`.
11. **Checkout matches.** For a commit with nested directories and an executable file, the directory written by `mini_git.py checkout` and one produced by `git archive <commit> | tar -x -C <dir>` show no differences with `diff -r`, and the executable bit matches.
12. **Errors behave.** Outside a repository, `cat-file` fails with a message and a non-zero exit code; `cat-file -p` with an unknown id fails the same way; `checkout` into a non-empty directory refuses and writes nothing.

If your git reports `sha256` for `git rev-parse --show-object-format` in a test repository, the
ids will not match by design. Note it in notes.md and create the comparison repositories with
`git init --object-format=sha1`.

## Suggested order

init, hash-object, cat-file, then add, write-tree, commit, log, checkout. Make each acceptance test
pass before starting the next command.

## References

Read while building:

- *Pro Git*, chapter 10 "Git Internals" (git-scm.com/book/en/v2), sections 10.1 "Plumbing and Porcelain", 10.2 "Git Objects" and 10.3 "Git References". Section 10.7 "Maintenance and Data Recovery" is useful later.
- The index file format: git-scm.com/docs/gitformat-index (needed for path B).
- Date formats and identity variables: git-scm.com/docs/git-commit-tree and git-scm.com/docs/git (environment variables).

Read after you try, not before: *Write yourself a Git* (wyag.thb.lt), a full Python implementation
of the same commands. Compare its choices with yours and note the differences in notes.md.
