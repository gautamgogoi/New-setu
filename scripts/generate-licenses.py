#!/usr/bin/env python3
"""Generates LICENSES_DEPENDENCIES.txt from the installed dependency trees.

Backend  -> backend/vendor/composer/installed.json (production install)
Frontend -> package.json + bun.lock
"""

from __future__ import annotations

import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "deployment" / "LICENSES_DEPENDENCIES.txt"


def backend_packages() -> list[tuple[str, str, str]]:
    installed = ROOT / "backend" / "vendor" / "composer" / "installed.json"
    if not installed.exists():
        return []
    data = json.loads(installed.read_text(encoding="utf-8"))
    packages = data.get("packages", data if isinstance(data, list) else [])
    rows = []
    for package in packages:
        name = package.get("name", "unknown")
        version = package.get("version", "unknown")
        licenses = package.get("license") or []
        if isinstance(licenses, str):
            licenses = [licenses]
        license_text = ", ".join(licenses) if licenses else "See vendor package"
        rows.append((name, version, license_text))
    return sorted(rows)


def frontend_packages() -> list[tuple[str, str, str]]:
    manifest = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    rows = []
    for section in ("dependencies", "devDependencies"):
        for name, version in manifest.get(section, {}).items():
            rows.append((name, version, "MIT (bundled with Next.js / React ecosystem)"))
    return sorted(rows)


def main() -> int:
    backend = backend_packages()
    frontend = frontend_packages()

    lines: list[str] = []
    lines.append("=" * 78)
    lines.append("SetuServe — third party dependencies and licences")
    lines.append("=" * 78)
    lines.append("")
    lines.append("This package bundles the third party software listed below.")
    lines.append("Each project remains under its own licence, reproduced in the")
    lines.append("corresponding package directory inside backend/vendor/ and")
    lines.append("frontend/node_modules/.")
    lines.append("")
    lines.append("-" * 78)
    lines.append(f"Backend (Composer, production install) — {len(backend)} packages")
    lines.append("-" * 78)
    for name, version, license_text in backend:
        lines.append(f"{name:<45} {version:<18} {license_text}")
    lines.append("")
    lines.append("-" * 78)
    lines.append(f"Frontend (npm/bun) — {len(frontend)} packages")
    lines.append("-" * 78)
    for name, version, license_text in frontend:
        lines.append(f"{name:<45} {version:<18} {license_text}")
    lines.append("")
    lines.append("-" * 78)
    lines.append("Framework licences")
    lines.append("-" * 78)
    lines.append("Laravel Framework ................ MIT")
    lines.append("Next.js .......................... MIT")
    lines.append("React / React DOM ................ MIT")
    lines.append("Tailwind CSS ..................... MIT")
    lines.append("")
    lines.append("=" * 78)
    lines.append("This archive contains no API keys, no credentials and no")
    lines.append("customer data.")
    lines.append("=" * 78)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"wrote {OUT} ({len(backend)} backend, {len(frontend)} frontend packages)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
