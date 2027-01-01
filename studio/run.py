#!/usr/bin/env python3
"""Run one stage of the project in its own headless Claude session, and keep the cost ledger.

  studio/run.py run <stage> <prompt-file> [--model M] [--effort E] [--budget USD] [--resume SESSION]
  studio/run.py coord <stage> <since-iso> [<until-iso>]   cost of the coordinating session, from its transcript
  studio/run.py sh < script                                the same sandbox for a shell, to test it
  studio/run.py report                                     cost per stage

The sessions run on the Claude subscription, so nothing is billed: USD here is the list-price equivalent, as the CLI
itself reports it (total_cost_usd). User-level settings, hooks and MCP servers are left out (--setting-sources project).
A run that did not finish is recorded too: its cost was spent.
"""
import argparse, collections, datetime, glob, json, os, pathlib, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
LEDGER = ROOT / "studio/ledger.jsonl"
# USD per million tokens: input, output, cache read, cache write (1 h). Solved 2027-01-01 from two CLI cost reports.
PRICES = {"claude-opus-5-6": (4, 20, .20, 8), "claude-sonnet-5-6": (2, 10, .10, 4)}
RULES = """You run one stage of this project with nobody at the keyboard: never ask a question and never wait for one.
Where a skill wants an answer, take its recommended option and note the decision in studio/decisions.md (one line).
Work only inside this folder. Never push, never change git remotes, never publish anything. Commit your finished work
with an English message and no attribution trailer. Do not say a check passed unless you ran it in this session.
Kill every background process you start. End with a short plain report: done, not done, checks run with their results."""


HOME = pathlib.Path.home()


def sandbox():
    """The prompt's bans hold nothing by themselves: the OS keeps a stage out of everything but this project.
    Writes: the project, temp, npm and browser caches, the CLI's own state. No ssh at all. Push goes nowhere (see env)."""
    q = lambda p: json.dumps(str(p))
    sub = lambda *ps: " ".join(f"(subpath {q(HOME / p)})" for p in ps)
    return "".join(["(version 1)(allow default)",
        f"(deny file-write* (subpath {q(HOME)}) (subpath \"/opt\") (subpath \"/Library\") (subpath \"/Volumes\"))",
        f"(allow file-write* (subpath {q(ROOT)}) {sub('.claude', '.npm', 'Library/Caches', 'Library/Logs', '.cache')}"
        f" (regex #\"^{HOME}/\\.claude\\.json\"))",
        f"(deny file-write* {sub('.claude/hooks', '.claude/skills', '.claude/plugins', '.claude/state', '.claude/projects/-Users-vt', '.claude/.git')}"
        f" (regex #\"^{HOME}/\\.claude/[^/]*\\.(json|md)$\") (literal {q(ROOT / 'studio/run.py')}) (literal {q(LEDGER)}) (subpath {q(ROOT / 'studio/runs')}))",
        f"(deny file-read* {sub('.ssh', '.claude/projects/-Users-vt', '.aws', '.gnupg')})",
        '(deny process-exec (literal "/usr/bin/ssh") (literal "/usr/bin/scp") (literal "/usr/bin/sftp") (literal "/usr/bin/osascript"))'])


def clean_env():
    env = {k: os.environ[k] for k in ("PATH", "HOME", "USER", "LOGNAME", "LANG", "LC_ALL", "TMPDIR", "SHELL", "TERM") if k in os.environ}
    env.update(PAGE_SHOT_BROWSER=str(ROOT / "studio/chrome.sh"), GIT_CONFIG_COUNT="2", GIT_CONFIG_KEY_0="url.file:///nowhere/.pushInsteadOf", GIT_CONFIG_VALUE_0="https://",
               GIT_CONFIG_KEY_1="url.file:///nowhere/.pushInsteadOf", GIT_CONFIG_VALUE_1="git@")
    return env


def now(): return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def add(row):
    with open(LEDGER, "a", encoding="utf-8") as f: f.write(json.dumps(row, ensure_ascii=False) + "\n")
    print(json.dumps(row, ensure_ascii=False))


def run(a):
    env = clean_env()  # no API key, so the subscription; nothing else of this shell
    cmd = ["/usr/bin/sandbox-exec", "-p", sandbox(), "claude", "-p", "--setting-sources", "project", "--strict-mcp-config", "--output-format", "json",
           "--permission-mode", "bypassPermissions", "--model", a.model, "--effort", a.effort,
           "--max-budget-usd", str(a.budget), "--append-system-prompt", RULES]
    if a.resume: cmd += ["--resume", a.resume]
    start = now()
    p = subprocess.run(cmd, input=pathlib.Path(a.prompt).read_text(encoding="utf-8"), capture_output=True, text=True, cwd=ROOT, env=env)
    runs = ROOT / "studio/runs"; runs.mkdir(exist_ok=True)
    (runs / f"{a.stage}-{start.replace(':', '')}.json").write_text(p.stdout + p.stderr, encoding="utf-8")
    try:
        d = json.loads(p.stdout); d = d[-1] if isinstance(d, list) else d
    except ValueError:
        d = {}
    ok = p.returncode == 0 and d.get("is_error") is False and bool(d.get("result"))
    add({"ts": start, "end": now(), "stage": a.stage, "kind": "run", "ok": ok, "model": a.model, "effort": a.effort,
         "usd": d.get("total_cost_usd"), "turns": d.get("num_turns"), "session": d.get("session_id"), "prompt": a.prompt,
         "why": None if ok else (d.get("subtype") or p.stderr[-300:] or f"rc={p.returncode}")})
    print(d.get("result") or p.stderr[-1500:])
    return 0 if ok else 1


def coord(a):
    seen = {}
    for path in glob.glob(os.path.expanduser("~/.claude/projects/-Users-vt/*.jsonl")):
        if os.path.getmtime(path) < datetime.datetime.fromisoformat(a.since.replace("Z", "+00:00")).timestamp(): continue
        for line in open(path, encoding="utf-8"):
            if '"assistant"' not in line: continue
            try: r = json.loads(line)
            except ValueError: continue
            if r.get("type") == "assistant" and a.since <= r.get("timestamp", "") < (a.until or "9"):
                seen[r["message"]["id"]] = (r["message"]["model"], r["message"]["usage"])
    usd = 0
    for model, u in seen.values():
        if model == "<synthetic>": continue
        i, o, cr, cw = PRICES[model]  # an unknown model must fail here, not count as free
        usd += (u.get("input_tokens", 0) * i + u.get("output_tokens", 0) * o + u.get("cache_read_input_tokens", 0) * cr
                + u.get("cache_creation_input_tokens", 0) * cw) / 1e6
    add({"ts": a.since, "end": a.until or now(), "stage": a.stage, "kind": "coordination", "ok": True, "usd": round(usd, 4), "turns": len(seen)})


def report(_):
    by = collections.defaultdict(lambda: collections.defaultdict(float))
    for line in LEDGER.read_text(encoding="utf-8").splitlines():
        r = json.loads(line)
        by[r["stage"]][r["kind"]] += r["usd"] or 0
        if r["usd"] is None: by[r["stage"]]["unknown"] += 1
    total = 0
    for s, k in by.items():
        t = k["run"] + k["coordination"]; total += t
        print(f"{s:<14} work {k['run']:7.2f}  coordination {k['coordination']:6.2f}  total {t:7.2f}" + (f"  ({int(k['unknown'])} run(s) with unknown cost)" if k["unknown"] else ""))
    print(f"{'TOTAL':<14} {total:.2f} USD (list-price equivalent; the subscription is not billed)")


p = argparse.ArgumentParser(); s = p.add_subparsers(required=True)
r = s.add_parser("run"); r.add_argument("stage"); r.add_argument("prompt"); r.add_argument("--model", default="claude-opus-5-6")
r.add_argument("--effort", default="medium"); r.add_argument("--budget", type=float, default=5); r.add_argument("--resume"); r.set_defaults(f=run)
s.add_parser("sh").set_defaults(f=lambda a: subprocess.run(["/usr/bin/sandbox-exec", "-p", sandbox(), "/bin/bash", "-s"], cwd=ROOT, env=clean_env()).returncode)
c = s.add_parser("coord"); c.add_argument("stage"); c.add_argument("since"); c.add_argument("until", nargs="?"); c.set_defaults(f=coord)
s.add_parser("report").set_defaults(f=report)
a = p.parse_args(); sys.exit(a.f(a) or 0)
