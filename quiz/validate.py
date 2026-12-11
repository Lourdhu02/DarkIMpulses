import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from runner import run_code

TRACKS = {"python", "postgresql", "bash", "git", "dsa", "networking", "system-design", "ai"}
TYPES = {"mcq", "short", "code", "explain"}


def check_bank(path):
    errs = []
    try:
        bank = json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:
        return [f"invalid JSON: {e}"]

    def need(obj, key, kind, where):
        if key not in obj:
            errs.append(f"{where}: missing '{key}'")
            return False
        if not isinstance(obj[key], kind) or (kind is int and isinstance(obj[key], bool)):
            errs.append(f"{where}: '{key}' has the wrong type")
            return False
        return True

    for key, kind in [("track", str), ("phase", str), ("order", int), ("title", str),
                      ("est_hours", (int, float)), ("pass_mark", int), ("time_limit_min", int),
                      ("draw", int), ("questions", list)]:
        need(bank, key, kind, "bank")
    if errs:
        return errs
    track_dir = path.parent.name
    if not track_dir.startswith("_"):
        if bank["track"] not in TRACKS:
            errs.append(f"bank: unknown track '{bank['track']}'")
        if bank["track"] != track_dir:
            errs.append("bank: 'track' does not match the folder name")
    qs = bank["questions"]
    if len(qs) < 12:
        errs.append(f"bank: {len(qs)} questions, need at least 12")
    if not 1 <= bank["draw"] <= len(qs):
        errs.append("bank: 'draw' must be between 1 and the number of questions")
    if not 50 <= bank["pass_mark"] <= 100:
        errs.append("bank: 'pass_mark' must be 50-100")
    seen = set()
    for i, q in enumerate(qs):
        w = f"q[{i}]"
        if not isinstance(q, dict):
            errs.append(f"{w}: not an object")
            continue
        if not (need(q, "id", str, w) and need(q, "type", str, w) and need(q, "prompt", str, w)):
            continue
        w = q["id"]
        if q["id"] in seen:
            errs.append(f"{w}: duplicate id")
        seen.add(q["id"])
        if q["type"] not in TYPES:
            errs.append(f"{w}: unknown type '{q['type']}'")
            continue
        need(q, "explain", str, w)
        if q.get("difficulty") not in (1, 2, 3):
            errs.append(f"{w}: 'difficulty' must be 1, 2 or 3")
        if q["type"] == "mcq":
            if need(q, "options", list, w) and need(q, "answer", int, w):
                if not 3 <= len(q["options"]) <= 5:
                    errs.append(f"{w}: needs 3-5 options")
                if len(set(q["options"])) != len(q["options"]):
                    errs.append(f"{w}: duplicate options")
                if not 0 <= q["answer"] < len(q["options"]):
                    errs.append(f"{w}: 'answer' index out of range")
        elif q["type"] == "short":
            if need(q, "accept", list, w) and need(q, "match", str, w):
                if not q["accept"]:
                    errs.append(f"{w}: 'accept' is empty")
                if q["match"] not in ("exact", "regex", "number"):
                    errs.append(f"{w}: 'match' must be exact, regex or number")
                elif q["match"] == "regex":
                    for pat in q["accept"]:
                        try:
                            re.compile(pat)
                        except re.error as e:
                            errs.append(f"{w}: bad regex {pat!r}: {e}")
                elif q["match"] == "number":
                    for v in q["accept"]:
                        if isinstance(v, bool) or not isinstance(v, (int, float)):
                            errs.append(f"{w}: number answers must be numeric")
        elif q["type"] == "code":
            ok = all([need(q, "starter", str, w), need(q, "solution", str, w), need(q, "tests", list, w)])
            if ok:
                if len(q["tests"]) < 4:
                    errs.append(f"{w}: needs at least 4 tests")
                bad = [t for t in q["tests"] if not isinstance(t, dict) or "expr" not in t or "expected" not in t]
                if bad:
                    errs.append(f"{w}: every test needs 'expr' and 'expected'")
                else:
                    res = run_code(q, q["solution"])
                    for n, r in enumerate(res):
                        if not r["passed"]:
                            errs.append(f"{w}: solution fails test {n}: {r.get('error', 'wrong value')}")
                    if all(r["passed"] for r in run_code(q, q["starter"])):
                        errs.append(f"{w}: the starter already passes every test")
        elif q["type"] == "explain":
            if need(q, "model_answer", str, w) and need(q, "rubric", list, w):
                if not 3 <= len(q["rubric"]) <= 6:
                    errs.append(f"{w}: rubric needs 3-6 points")
    kinds = {q.get("type") for q in qs if isinstance(q, dict)}
    if "mcq" not in kinds or "explain" not in kinds:
        errs.append("bank: needs at least one mcq and one explain question")
    return errs


def main():
    root = Path(__file__).parent / "banks"
    targets = [Path(a) for a in sys.argv[1:]] or [root]
    files = []
    for t in targets:
        files += sorted(t.rglob("*.json")) if t.is_dir() else [t]
    failed = 0
    ids = {}
    for f in files:
        errs = check_bank(f)
        try:
            for q in json.loads(f.read_text(encoding="utf-8")).get("questions", []):
                if isinstance(q, dict) and q.get("id") in ids and ids[q["id"]] != f:
                    errs.append(f"{q['id']}: id also used in {ids[q['id']].name}")
                elif isinstance(q, dict) and "id" in q:
                    ids[q["id"]] = f
        except Exception:
            pass
        if errs:
            failed += 1
            print(f"FAIL {f}")
            for e in errs:
                print(f"   {e}")
        else:
            print(f"ok   {f}")
    print(f"\n{len(files) - failed}/{len(files)} banks valid")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
