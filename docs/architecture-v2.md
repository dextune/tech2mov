# Architecture v2: opt-in manifest tooling

The new tools are opt-in and limited to the safe allowlist. Legacy workflows are
unchanged. Comparison renders and other comparison outputs are versioned
separately; they do not overwrite original sources or assets.

Run all commands from the repository root.

## Validate a source manifest

```sh
python3 tools/init_civil_project.py validate watch-escapement
python3 tools/init_civil_project.py validate four-stroke-engine
```

Validation checks source manifest fields only, offline. It does not inspect the
mechanics or the encoded video.

## Scaffold an empty project

```sh
python3 tools/init_civil_project.py scaffold fixture-clock --duration 2
```

On Linux/POSIX, scaffolding creates only project metadata and empty
directories. It refuses to overwrite an existing destination. It generates no
model and installs no dependencies.

## Inspect an encoded export

```sh
python3 tools/inspect_mechanical_export.py watch-escapement --json
python3 tools/inspect_mechanical_export.py four-stroke-engine --json
```

With `ffprobe` on `PATH`, the inspector reads only the local encoded MP4
designated by the safe manifest and reports its findings as JSON. It does not
render or write files. This tests the encoded output; it does not inspect the
source mechanics or replace visual QA.

## Run the tests

```sh
python3 -m unittest discover -s tests -p 'test_*.py'
```
