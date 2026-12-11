"""Poll the preparation queue from a separate worker process."""

import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.parse import quote, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


MAX_SOURCE_BYTES = 20 * 1024 * 1024


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, msg, headers, new_url):
        # Never forward the service credential to a different origin.
        return None


class Supabase:
    def __init__(self):
        self.origin = os.environ["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/")
        parsed = urlsplit(self.origin)
        if (parsed.scheme != "https" or not parsed.hostname or parsed.username is not None
                or parsed.path or parsed.query or parsed.fragment):
            raise ValueError("Use the HTTPS Supabase project origin.")
        key = os.environ["SUPABASE_SECRET_KEY"]
        self.headers = {"apikey": key, "Content-Type": "application/json"}
        if not key.startswith("sb_secret_"):
            self.headers["Authorization"] = f"Bearer {key}"
        self.opener = build_opener(NoRedirect())

    def request(self, path, payload=None, limit=1024 * 1024):
        data = json.dumps(payload).encode() if payload is not None else None
        request = Request(self.origin + path, data=data, headers=self.headers)
        with self.opener.open(request, timeout=15) as response:
            body = response.read(limit + 1)
        if len(body) > limit:
            raise ValueError("Response exceeded the worker limit.")
        return body

    def rpc(self, name, payload):
        result = self.request(f"/rest/v1/rpc/{name}", payload)
        return json.loads(result) if result else None


def process_job(api, job):
    object_path = quote(job["object_path"], safe="/")
    source = api.request(f"/storage/v1/object/project-files/{object_path}", limit=MAX_SOURCE_BYTES)
    with tempfile.TemporaryDirectory(prefix="clearsquare-layout-") as directory:
        suffix = Path(job["original_name"]).suffix.lower()
        if suffix not in {".dxf", ".pdf"}:
            raise ValueError("Unsupported source.")
        file = Path(directory) / f"source{suffix}"
        file.write_bytes(source)
        try:
            result = subprocess.run(
                [sys.executable, str(Path(__file__).with_name("extract.py")), str(file),
                 job["original_name"]],
                timeout=60, check=True, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                env={name: os.environ[name] for name in ("SYSTEMROOT", "WINDIR", "TEMP", "TMP", "TESSDATA_PREFIX")
                     if name in os.environ},
            )
            output = json.loads(result.stdout)
        except (subprocess.SubprocessError, ValueError):
            output = {"draft": None, "sizes": None,
                      "feedback": "The drawing could not be processed. Try a simplified vector PDF or layered DXF."}
    api.rpc("finish_layout_preparation", {
        "source_id": job["source_file_id"], "lease": job["lease_token"], **output,
    })


def run():
    api = Supabase()
    delay = 8
    connected = False
    while True:
        try:
            jobs = api.rpc("claim_layout_preparation", {})
            if not connected:
                print("ClearSquare layout worker connected to the preparation queue.", flush=True)
                connected = True
            if jobs:
                process_job(api, jobs[0])
                delay = 8
                continue
            delay = min(delay * 2, 30)
        except Exception as error:
            # A transient disconnect leaves the lease available for retry.
            print(f"Layout worker will retry ({type(error).__name__})", file=sys.stderr, flush=True)
            connected = False
            delay = min(delay * 2, 60)
        time.sleep(delay)


if __name__ == "__main__":
    run()
