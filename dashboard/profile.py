import json
import re
import uuid
from pathlib import Path

from store import AppError, iso, now_local

FIELDS = ("name", "headline", "location", "phone", "summary", "emails", "github", "leetcode", "linkedin", "website")
LIST_FIELDS = ("emails",)
COMPANY_STATUS = ("interested", "applied", "interviewing", "offer", "rejected", "closed")
AVATAR_TYPES = {".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp"}
MAX_AVATAR = 2 * 1024 * 1024
MAX_RESUME = 10 * 1024 * 1024
RESUME_TYPES = {".pdf": "application/pdf", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                ".md": "text/markdown; charset=utf-8", ".txt": "text/plain; charset=utf-8"}


def _text(value, limit=500):
    if value is None:
        return ""
    if not isinstance(value, str):
        raise AppError("text fields must be strings")
    return value.strip()[:limit]


def _url(value):
    value = _text(value, 500)
    if value and not re.match(r"^https?://", value):
        raise AppError(f"'{value}' must start with http:// or https://")
    return value


class Profile:
    def __init__(self, store):
        self.db = store.db
        self.resume_dir = Path(store.data_dir) / "resumes"

    def get(self):
        out = {k: ([] if k in LIST_FIELDS else "") for k in FIELDS}
        for row in self.db.all("SELECT key, value FROM profile"):
            if row["key"] in FIELDS:
                try:
                    out[row["key"]] = json.loads(row["value"])
                except ValueError:
                    pass
        out["links"] = [dict(r) for r in self.db.all("SELECT id, label, url FROM links ORDER BY seq")]
        out["companies"] = [dict(r) for r in self.db.all(
            "SELECT id, name, role, status, url, note, updated FROM companies ORDER BY seq")]
        out["resumes"] = [dict(r) for r in self.db.all(
            "SELECT id, label, filename, size, uploaded FROM resumes ORDER BY uploaded DESC")]
        path = self.avatar_path()
        out["avatar"] = f"/api/profile/avatar?v={int(path.stat().st_mtime)}" if path else None
        return out

    def update(self, patch):
        if not isinstance(patch, dict):
            raise AppError("profile must be an object")
        with self.db.tx() as db:
            for key in FIELDS:
                if key not in patch:
                    continue
                value = patch[key]
                if key in LIST_FIELDS:
                    if not isinstance(value, list):
                        raise AppError(f"{key} must be a list")
                    value = [_text(v, 200) for v in value if _text(v, 200)][:10]
                elif key in ("github", "leetcode", "linkedin", "website"):
                    value = _url(value)
                else:
                    value = _text(value, 4000 if key == "summary" else 300)
                db.run("INSERT INTO profile (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                       (key, json.dumps(value, ensure_ascii=False)))
        return self.get()

    def add_link(self, data):
        label, url = _text(data.get("label"), 80), _url(data.get("url"))
        if not label or not url:
            raise AppError("label and url are required")
        with self.db.tx() as db:
            lid = uuid.uuid4().hex[:12]
            db.run("INSERT INTO links (id, label, url, seq) VALUES (?, ?, ?, ?)", (lid, label, url, db.next_seq("links")))
        return self.get()

    def delete_link(self, lid):
        if self.db.run("DELETE FROM links WHERE id = ?", (lid,)).rowcount == 0:
            raise AppError("link not found", 404, "not_found")
        return self.get()

    def save_company(self, data, cid=None):
        name = _text(data.get("name"), 120)
        if not name:
            raise AppError("company name is required")
        status = data.get("status") or "interested"
        if status not in COMPANY_STATUS:
            raise AppError("status must be one of: " + ", ".join(COMPANY_STATUS))
        row = (name, _text(data.get("role"), 120), status, _url(data.get("url")), _text(data.get("note"), 2000), iso(now_local()))
        with self.db.tx() as db:
            if cid:
                if db.run("UPDATE companies SET name=?, role=?, status=?, url=?, note=?, updated=? WHERE id=?",
                          row + (cid,)).rowcount == 0:
                    raise AppError("company not found", 404, "not_found")
            else:
                db.run("INSERT INTO companies (id, name, role, status, url, note, updated, seq) VALUES (?,?,?,?,?,?,?,?)",
                       (uuid.uuid4().hex[:12],) + row + (db.next_seq("companies"),))
        return self.get()

    def delete_company(self, cid):
        if self.db.run("DELETE FROM companies WHERE id = ?", (cid,)).rowcount == 0:
            raise AppError("company not found", 404, "not_found")
        return self.get()

    def avatar_path(self):
        for ext in AVATAR_TYPES:
            path = self.resume_dir.parent / f"avatar{ext}"
            if path.is_file():
                return path
        return None

    def set_avatar(self, filename, data):
        suffix = Path(filename or "").suffix.lower()
        if suffix == ".jpeg":
            suffix = ".jpg"
        if suffix not in AVATAR_TYPES:
            raise AppError("the picture must be a .png, .jpg or .webp file")
        if not data or len(data) > MAX_AVATAR:
            raise AppError("the picture must be between 1 byte and 2 MB", 413, "too_large")
        self.delete_avatar()
        self.resume_dir.parent.mkdir(parents=True, exist_ok=True)
        (self.resume_dir.parent / f"avatar{suffix}").write_bytes(data)
        return self.get()

    def avatar(self):
        path = self.avatar_path()
        if not path:
            raise AppError("no picture", 404, "not_found")
        return path.name, AVATAR_TYPES[path.suffix], path.read_bytes()

    def delete_avatar(self):
        path = self.avatar_path()
        if path:
            path.unlink()
        return self.get()

    def add_resume(self, filename, data, label=""):
        suffix = Path(filename or "").suffix.lower()
        if suffix not in RESUME_TYPES:
            raise AppError("resume must be a .pdf, .docx, .md or .txt file")
        if not data or len(data) > MAX_RESUME:
            raise AppError("resume must be between 1 byte and 10 MB", 413, "too_large")
        rid = uuid.uuid4().hex[:12]
        clean = re.sub(r"[^A-Za-z0-9._-]+", "-", Path(filename).name)[:120]
        self.resume_dir.mkdir(parents=True, exist_ok=True)
        stored = f"{rid}{suffix}"
        (self.resume_dir / stored).write_bytes(data)
        self.db.run("INSERT INTO resumes (id, label, filename, stored, size, uploaded) VALUES (?,?,?,?,?,?)",
                    (rid, _text(label, 80) or Path(clean).stem, clean, stored, len(data), iso(now_local())))
        return self.get()

    def resume(self, rid):
        row = self.db.one("SELECT filename, stored FROM resumes WHERE id = ?", (rid,))
        if not row:
            raise AppError("resume not found", 404, "not_found")
        path = self.resume_dir / row["stored"]
        if not path.is_file():
            raise AppError("resume file is missing on disk", 404, "not_found")
        return row["filename"], RESUME_TYPES[path.suffix.lower()], path.read_bytes()

    def delete_resume(self, rid):
        row = self.db.one("SELECT stored FROM resumes WHERE id = ?", (rid,))
        if not row:
            raise AppError("resume not found", 404, "not_found")
        self.db.run("DELETE FROM resumes WHERE id = ?", (rid,))
        try:
            (self.resume_dir / row["stored"]).unlink()
        except OSError:
            pass
        return self.get()
