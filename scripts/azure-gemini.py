"""Run interactively on the Ubuntu demo host with sudo and an SSH TTY."""
import getpass
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

ROOT = Path("/home/azureuser/portal")


def configure(env, key):
    if not re.fullmatch(r"[A-Za-z0-9_.-]{30,256}", key):
        sys.exit("Unexpected key format. No changes made.")
    previous = env.read_text()
    updated, count = re.subn(r"(?m)^GEMINI_API_KEY=.*$", "GEMINI_API_KEY=" + key, previous)
    if count != 1:
        sys.exit("Expected exactly one Gemini configuration entry.")
    with tempfile.NamedTemporaryFile(mode="w", dir=env.parent, delete=False) as temp:
        temp.write(updated)
    os.replace(temp.name, env)


def post(path, data, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = Request("http://127.0.0.1:5173/api/" + path, json.dumps(data).encode(), headers)
    with urlopen(req, timeout=50) as response:
        return json.load(response)


def main():
    if not sys.stdin.isatty() or os.geteuid() != 0:
        sys.exit("Use sudo with an interactive SSH terminal.")
    os.chdir(ROOT)
    email = "seeker@demo.findmejob.test"
    password = json.loads(Path(".env.demo").read_text())[email]
    token = post("auth/login", {"email": email, "password": password})["jwt"]
    if input("Confirm Google project has NO billing attached by typing FREE: ") != "FREE":
        sys.exit("Cancelled without changes.")
    configure(Path(".env"), getpass.getpass("New Gemini key (hidden): ").strip())
    subprocess.run(["docker", "compose", "up", "-d", "--no-deps", "--force-recreate", "ai"], check=True)
    for _ in range(45):
        time.sleep(4)
        try:
            post("ai/retrieve", {"input": "Java SQL"}, token)
            break
        except (URLError, TimeoutError):
            continue
    else:
        sys.exit("AI service not ready. No Gemini test sent.")
    result = post("ai/resume", {"input": "Java SQL developer built a scheduling API for demo project " + str(time.time_ns())}, token)
    if not result.get("text", "").strip():
        sys.exit("Empty response. Check AI service status.")
    print("Gemini resume generation passed using synthetic data.")


if __name__ == "__main__":
    try:
        main()
    except HTTPError as err:
        sys.exit(f"Application HTTP {err.code}. Check service status and free quota. No paid fallback.")
