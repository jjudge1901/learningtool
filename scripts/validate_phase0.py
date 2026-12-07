#!/usr/bin/env python3
"""
Script:   scripts/validate_phase0.py
Does:     Read-only validator for Phase 0 benchmark artifacts and JSON test fixtures.
          Verifies 30_artifacts.md naming/frontmatter, 32/32 item completeness (A1-A17,
          B1-B9, C1-C6), zero empty table cells, valid classification tags, tally
          consistency, §44 traceability links, and JSON fixture parity.
Expects:  docs/learningtool_phase0-benchmark_review.md,
          docs/learningtool_phase0-stimulus_tests.md,
          data/phase0_git_fixtures.json
Writes:   Nothing (read-only verification script, exits 0 on pass, 1 on failure).
Created:  R3 (2026-11-01)
"""

import json
import pathlib
import re
import sys

ARTIFACT_REGEX = re.compile(
    r"^[a-z0-9]+(_[a-z0-9-]+)?_(plan|tasks|log|notes|handoff|index|corrections|review|spec|decisions|tests)\.md$"
)
VALID_TAGS = {"KEEP", "BORROW", "IMPROVE", "REJECT", "MISSING", "UNTESTABLE"}
EXPECTED_ITEMS = (
    [f"A{i}" for i in range(1, 18)]
    + [f"B{i}" for i in range(1, 10)]
    + [f"C{i}" for i in range(1, 7)]
)


def main() -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="backslashreplace")
    except (AttributeError, OSError):
        pass
    root = pathlib.Path(__file__).resolve().parent.parent
    errors: list[str] = []

    # 1. Check artifact naming and UTF-8 decoding in docs/
    docs_dir = root / "docs"
    for md_path in sorted(docs_dir.glob("*.md")):
        if not ARTIFACT_REGEX.match(md_path.name):
            errors.append(f"Filename violates 30_artifacts.md §1 regex: {md_path.name}")
        raw = md_path.read_bytes()
        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError as exc:
            errors.append(f"UTF-8 decode error in {md_path.name}: {exc}")
            continue
        if not (text.startswith("---\n") or text.startswith("---\r\n")):
            errors.append(f"Missing YAML frontmatter in {md_path.name}")
        if "@me:" in text or "@me?" in text:
            errors.append(f"Unanswered @me comment found in {md_path.name}")

    # 2. Validate docs/learningtool_phase0-benchmark_review.md
    review_path = docs_dir / "learningtool_phase0-benchmark_review.md"
    if not review_path.exists():
        errors.append("Missing docs/learningtool_phase0-benchmark_review.md")
        print("\n".join(errors))
        return 1

    review_text = review_path.read_bytes().decode("utf-8")

    # Parse each item section ### <ID>. <Title>
    item_Header_re = re.compile(r"^### ([ABC]\d+)\.\s+(.+)$", re.M)
    matches = list(item_Header_re.finditer(review_text))
    found_ids = [m.group(1) for m in matches]

    if found_ids != EXPECTED_ITEMS:
        errors.append(f"Item ID mismatch: expected {EXPECTED_ITEMS}, got {found_ids}")

    tag_counts = {t: 0 for t in VALID_TAGS}

    for idx, m in enumerate(matches):
        item_id = m.group(1)
        start = m.end()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else review_text.find("## Part D")
        section = review_text[start:end]

        # Extract markdown table rows
        table_rows = {}
        for line in section.splitlines():
            line_s = line.strip()
            if line_s.startswith("|") and line_s.endswith("|"):
                parts = [p.strip() for p in line_s.strip("|").split("|")]
                if len(parts) == 2 and parts[0] not in ("Field", "---"):
                    table_rows[parts[0]] = parts[1]

        for req_field in (
            "Test action",
            "Observed behavior",
            "Classification",
            "Gaps / failure modes",
            "Proposed changes",
            "§44 Traceability",
        ):
            val = table_rows.get(req_field, "")
            if not val:
                errors.append(f"{item_id}: empty or missing required field '{req_field}'")

        cls_val = table_rows.get("Classification", "")
        if cls_val not in VALID_TAGS:
            errors.append(f"{item_id}: invalid Classification '{cls_val}' (must be one of {sorted(VALID_TAGS)})")
        else:
            tag_counts[cls_val] += 1

    # Check empty table cells across the entire benchmark review
    for line_no, line in enumerate(review_text.splitlines(), 1):
        s = line.strip()
        if s.startswith("|") and s.endswith("|"):
            cells = [c.strip() for c in s.strip("|").split("|")]
            if any(c == "" for c in cells):
                errors.append(f"learningtool_phase0-benchmark_review.md:{line_no}: blank table cell -> {s}")

    # Check Classification Tally table matches tag_counts
    for tag, count in tag_counts.items():
        tally_re = re.compile(rf"^\|\s*\*\*{tag}\*\*\s*\|\s*(\d+)\s*\|", re.M)
        tm = tally_re.search(review_text)
        if not tm:
            errors.append(f"Missing tally row for {tag}")
        elif int(tm.group(1)) != count:
            errors.append(f"Tally mismatch for {tag}: table says {tm.group(1)}, actual is {count}")

    # 3. Validate data/phase0_git_fixtures.json
    fixture_path = root / "data" / "phase0_git_fixtures.json"
    if not fixture_path.exists():
        errors.append("Missing data/phase0_git_fixtures.json")
    else:
        fixture = json.loads(fixture_path.read_bytes().decode("utf-8"))
        tiers = {s["tier"] for s in fixture.get("source_corpus", [])}
        if tiers != {1, 2, 3, 4}:
            errors.append(f"Fixture source_corpus must cover Tiers 1-4; found {tiers}")
        runs = fixture.get("consolidated_runs", [])
        if len(runs) != 5:
            errors.append(f"Fixture must define 5 consolidated_runs; found {len(runs)}")
        f_items = fixture.get("benchmark_items", [])
        f_ids = [it["id"] for it in f_items]
        if f_ids != EXPECTED_ITEMS:
            errors.append(f"Fixture benchmark_items mismatch: {f_ids}")
        for it in f_items:
            if it.get("classification") not in VALID_TAGS:
                errors.append(f"Fixture {it.get('id')}: invalid classification {it.get('classification')}")
            if not it.get("open_decision_links"):
                errors.append(f"Fixture {it.get('id')}: missing open_decision_links")
            if not it.get("v1_acceptance_assertion"):
                errors.append(f"Fixture {it.get('id')}: missing v1_acceptance_assertion")

    if errors:
        print(f"FAIL: {len(errors)} error(s) found:")
        for e in errors:
            print(f"  - {e}")
        return 1

    print(
        f"PASS: Phase 0 validation succeeded — "
        f"{len(found_ids)}/32 items populated, 0 blank cells, "
        f"tally={tag_counts}, JSON fixture={len(f_items)} items across 5 runs and Tiers 1-4."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
