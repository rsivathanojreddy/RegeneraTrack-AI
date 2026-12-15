"""Framework-agnostic API endpoint discovery across FastAPI, Flask, Express, NestJS, Spring, Go, Rails, Laravel."""

from __future__ import annotations

import json
from pathlib import Path
import re
from typing import Dict, List


IGNORED_DIRS = {"node_modules", "venv", ".venv", ".git", "dist", "build", "__pycache__", "selenium-tests", "appium-tests", "load-tests", "security-audit", "Vulnerability Test Results"}


def _rel(path: Path, root: Path) -> str:
    return str(path.relative_to(root)).replace("\\", "/")


def discover_endpoints(repo_root: Path) -> List[Dict[str, str]]:
    """Discover API endpoints across supported backend frameworks."""
    endpoints: List[Dict[str, str]] = []
    endpoints.extend(_discover_fastapi_flask(repo_root))
    if not endpoints:
        endpoints.extend(_discover_generic_routes(repo_root))
    return endpoints


def _discover_fastapi_flask(repo_root: Path) -> List[Dict[str, str]]:
    prefixes: Dict[str, str] = {}
    py_files = [
        p for p in repo_root.rglob("*.py")
        if not any(part in IGNORED_DIRS for part in p.parts)
    ]

    # Map include_router(mod.router, prefix="/api/...")
    include_pat = re.compile(r"include_router\(\s*([a-zA-Z0-9_]+)\.router\s*,\s*prefix\s*=\s*[\"']([^\"']+)[\"']")
    import_alias_pat = re.compile(r"from\s+routes\s+import\s+(.+)")
    for pf in py_files:
        txt = pf.read_text(encoding="utf-8", errors="ignore")
        aliases: Dict[str, str] = {}
        for m in import_alias_pat.finditer(txt):
            for chunk in m.group(1).split(","):
                chunk = chunk.strip()
                if " as " in chunk:
                    orig, alias = [x.strip() for x in chunk.split(" as ", 1)]
                    aliases[alias] = orig
                elif chunk:
                    aliases[chunk] = chunk
        for m in include_pat.finditer(txt):
            mod_name = aliases.get(m.group(1), m.group(1))
            prefixes[f"{mod_name}.py"] = m.group(2)

    route_pat = re.compile(r"@(?:router|app)\.(get|post|put|delete|patch)\(\s*[\"']([^\"']+)[\"']")
    results: List[Dict[str, str]] = []

    for pf in sorted(py_files):
        txt = pf.read_text(encoding="utf-8", errors="ignore")
        lines = txt.splitlines()
        prefix = prefixes.get(pf.name, "")
        for idx, line in enumerate(lines):
            line_stripped = line.strip()
            if not line_stripped.startswith("@"):
                continue
            m = route_pat.search(line_stripped)
            if not m:
                continue
            method = m.group(1).upper()
            sub_path = m.group(2)
            full_path = f"{prefix}{sub_path}" if prefix else sub_path
            if full_path != "/" and full_path.endswith("/") and sub_path == "/":
                full_path = f"{prefix}/"

            # Inspect decorator + function signature block (next 15 lines)
            sig_block = "\n".join(lines[idx : min(len(lines), idx + 15)])
            if "require_role" in sig_block:
                role_match = re.search(r"require_role\(\[([^\]]+)\]\)", sig_block)
                roles = role_match.group(1).replace('"', "").replace("'", "") if role_match else "admin"
                auth_req = "Yes (JWT)"
            elif "get_current_user" in sig_block:
                auth_req = "Yes (JWT)"
                roles = "Any Authenticated (doctor, researcher, admin)"
            else:
                auth_req = "No (Public)"
                roles = "Public / Unauthenticated"

            results.append(
                {
                    "Endpoint": full_path,
                    "HTTP Method": method,
                    "Authentication Required": auth_req,
                    "Expected Roles": roles,
                    "Controller/File Path": f"{_rel(pf, repo_root)}:{idx + 1}",
                }
            )

        # Include StaticFiles mounts
        for idx, line in enumerate(lines):
            sm = re.search(r"app\.mount\(\s*[\"']([^\"']+)[\"']", line)
            if sm:
                results.append(
                    {
                        "Endpoint": f"{sm.group(1)}/*",
                        "HTTP Method": "GET (Static)",
                        "Authentication Required": "No (Public Static)",
                        "Expected Roles": "Public / Unauthenticated",
                        "Controller/File Path": f"{_rel(pf, repo_root)}:{idx + 1}",
                    }
                )

    return results


def _discover_generic_routes(repo_root: Path) -> List[Dict[str, str]]:
    """Fallback pattern extractor for Express, NestJS, Spring Boot, Go, Rails, Laravel, ASP.NET."""
    patterns = [
        (re.compile(r"(?:router|app)\.(get|post|put|delete|patch)\(\s*[\"']([^\"']+)[\"']", re.I), (".js", ".ts")),
        (re.compile(r"@(Get|Post|Put|Delete|Patch)Mapping\(\s*[\"']([^\"']+)[\"']", re.I), (".java", ".kt")),
        (re.compile(r"@(Get|Post|Put|Delete|Patch)\(\s*[\"']([^\"']+)[\"']", re.I), (".ts",)),
        (re.compile(r"\.(GET|POST|PUT|DELETE|PATCH)\(\s*[\"']([^\"']+)[\"']"), (".go",)),
        (re.compile(r"\[Http(Get|Post|Put|Delete|Patch)(?:\(\s*[\"']([^\"']+)[\"']\))?\]", re.I), (".cs",)),
        (re.compile(r"Route::(get|post|put|delete|patch)\(\s*[\"']([^\"']+)[\"']", re.I), (".php",)),
    ]
    results: List[Dict[str, str]] = []
    for path in repo_root.rglob("*"):
        if any(part in IGNORED_DIRS for part in path.parts) or not path.is_file():
            continue
        for pat, exts in patterns:
            if path.suffix.lower() not in exts:
                continue
            txt = path.read_text(encoding="utf-8", errors="ignore")
            for idx, line in enumerate(txt.splitlines()):
                m = pat.search(line)
                if m:
                    results.append(
                        {
                            "Endpoint": m.group(2) or "/",
                            "HTTP Method": m.group(1).upper(),
                            "Authentication Required": "Verify Auth Middleware",
                            "Expected Roles": "Framework-Specific",
                            "Controller/File Path": f"{_rel(path, repo_root)}:{idx + 1}",
                        }
                    )
    return results


if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent
    print(json.dumps(discover_endpoints(root), indent=2))
