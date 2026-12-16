"""Check syntax of tracked API Python and JSON files without importing the application."""
from __future__ import annotations

import ast
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def reject_constant(_: str) -> None:
    raise ValueError("non-finite JSON number")


def main() -> int:
    tracked = subprocess.check_output(
        ["git", "ls-files", "-z", "--", "apps/api/*.py", "apps/api/*.json"],
        cwd=ROOT,
    )
    paths = [Path(name) for name in tracked.decode("utf-8").split("\0") if name]
    if not paths:
        print("No tracked API files found.")
        return 1
    errors = []
    for relative in paths:
        try:
            source = (ROOT / relative).read_text(encoding="utf-8-sig")
            if relative.suffix == ".py":
                ast.parse(source, filename=relative.as_posix())
            else:
                json.loads(source, parse_constant=reject_constant)
        except (SyntaxError, json.JSONDecodeError) as exc:
            line = exc.lineno
            column = exc.offset if isinstance(exc, SyntaxError) else exc.colno
            errors.append(f"{relative.as_posix()}:{line}:{column}: {type(exc).__name__}")
        except (OSError, UnicodeError, ValueError) as exc:
            errors.append(f"{relative.as_posix()}: {type(exc).__name__}")
    for error in errors:
        print(error)
    print(f"API static syntax: {len(paths)} files, {len(errors)} errors.")
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
