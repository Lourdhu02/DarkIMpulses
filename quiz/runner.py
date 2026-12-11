import json
import math
import subprocess
import sys
import tempfile

HARNESS = r"""
import json, sys

def norm(v):
    if isinstance(v, (list, tuple)):
        return [norm(x) for x in v]
    if isinstance(v, (set, frozenset)):
        return sorted((norm(x) for x in v), key=repr)
    if isinstance(v, dict):
        return {str(k): norm(x) for k, x in v.items()}
    if isinstance(v, (bool, int, float, str)) or v is None:
        return v
    return repr(v)

job = json.loads(sys.stdin.read())
out = []
ns = {"__name__": "submission"}
try:
    exec(job.get("setup") or "", ns)
    exec(job["source"], ns)
except BaseException as e:
    out = [{"ok": False, "error": type(e).__name__ + ": " + str(e)} for _ in job["tests"]]
else:
    for t in job["tests"]:
        try:
            out.append({"ok": True, "value": norm(eval(t["expr"], ns))})
        except BaseException as e:
            out.append({"ok": False, "error": type(e).__name__ + ": " + str(e)})
sys.stdout.write("\n@@RESULT@@" + json.dumps(out))
"""


def _equal(got, want, tol):
    if isinstance(want, bool) or isinstance(got, bool):
        return got is want
    if isinstance(want, (int, float)) and isinstance(got, (int, float)):
        if tol is None:
            return got == want
        return math.isclose(got, want, rel_tol=tol, abs_tol=tol)
    if isinstance(want, list) and isinstance(got, list):
        return len(got) == len(want) and all(_equal(g, w, tol) for g, w in zip(got, want))
    if isinstance(want, dict) and isinstance(got, dict):
        return got.keys() == want.keys() and all(_equal(got[k], want[k], tol) for k in want)
    return got == want


def run_code(question, source, timeout=None):
    tests = question["tests"]
    timeout = timeout or question.get("time_limit_s", 5)
    job = json.dumps({"source": source, "setup": question.get("setup", ""), "tests": tests})
    with tempfile.TemporaryDirectory() as tmp:
        try:
            proc = subprocess.run(
                [sys.executable, "-I", "-c", HARNESS],
                input=job, capture_output=True, text=True, timeout=timeout, cwd=tmp,
            )
        except subprocess.TimeoutExpired:
            return [{"passed": False, "error": "timed out"} for _ in tests]
    marker = proc.stdout.rfind("@@RESULT@@")
    if marker < 0:
        err = (proc.stderr or "no output").strip().splitlines()[-1:]
        return [{"passed": False, "error": err[0] if err else "crashed"} for _ in tests]
    raw = json.loads(proc.stdout[marker + len("@@RESULT@@"):])
    results = []
    for t, r in zip(tests, raw):
        if not r["ok"]:
            results.append({"passed": False, "error": r["error"]})
        else:
            results.append({"passed": _equal(r["value"], t["expected"], t.get("tol"))})
    return results
