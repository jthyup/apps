"""Offline tests. No network requests, installed CLI, API key or saves required."""
import json
import os
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "local"))
import advisor


GOOD = {
    "summary": "강철판 투입을 늘려 봐.",
    "steps": [{"item": "steel-plate", "target": 60, "reason": "분당 60장 부족해."}],
    "cautions": ["철판 재고도 확인해."],
}


def info():
    return {
        "file": "private.zip", "id": "SEED-ID", "labels": {"steel-plate": "SENSITIVE-NAME"},
        "played": 3456789, "factory": [[10001, 20002, "NO-COORDS"]],
        "inventory": {"private-person": 2},
        "rates": {"steel-plate": [40.04, 100.044], "private-person": [8, 9],
                  "iron-plate": [99, 80], "rocket-fuel": [17, 12]},
        "recipes": [
            {"name": "steel-plate", "inputs": {"iron-plate": 5}, "amount": 1,
             "category": "smelting", "time": 16, "active": 8, "label": "MY SECRET"},
            {"name": "advanced-circuit", "inputs": {"copper-cable": 4, "electronic-circuit": 2,
             "plastic-bar": 2}, "time": 6, "category": "crafting", "amount": 1, "enabled": False},
            {"name": "mod-label", "inputs": {"iron-plate": 1}, "time": 2, "amount": 1},
            {"name": "processing-unit", "inputs": {"private": 2}, "time": 5, "amount": 1},
        ]
    }


def events(value):
    return b"\n".join(json.dumps(e, ensure_ascii=False).encode() for e in (
        {"type": "thread.started", "thread_id": "example"},
        {"type": "turn.started"},
        {"type": "item.completed", "item": {"type": "agent_message",
                                            "text": json.dumps(value, ensure_ascii=False)}},
        {"type": "turn.completed"},
    ))


class TestAdvisor(unittest.TestCase):
    def test_allowlist(self):
        ctx = advisor._context(info())
        self.assertEqual(ctx["installed_machines"], {"steel-plate": 8})
        self.assertEqual(ctx["supported_max_additional_per_minute"], {"steel-plate": 1080})
        self.assertEqual(ctx["per_minute_made_used"], {
            "steel-plate": [40.04, 100.04], "iron-plate": [99, 80], "rocket-fuel": [17, 12]})
        with self.assertRaises(ValueError):
            advisor._context({"recipes": []})

    def test_opt_in_call(self):
        calls = []
        def fake_run(args, **kwargs):
            calls.append((args, kwargs))
            self.assertFalse(kwargs["shell"])
            self.assertNotIn("FAKE_CREDENTIAL", kwargs["env"])
            if args[1:] == ["login", "status"]:
                return subprocess.CompletedProcess(args, 0, b"", b"Logged in using ChatGPT")
            self.assertEqual(args[-1], "-")
            self.assertEqual(args[args.index("--sandbox")+1], "read-only")
            self.assertIn("--ignore-user-config", args)
            self.assertIn("--ephemeral", args)
            self.assertIn('web_search="disabled"', args)
            self.assertIn("mcp_servers={}",args)
            for feat in ["shell_tool", "apps", "plugins", "browser_use", "hooks", "computer_use"]:
                self.assertEqual(args[args.index(feat)-1], "--disable")
            schema = json.loads(Path(args[args.index("--output-schema")+1]).read_text(encoding="utf8"))
            self.assertEqual(schema["properties"]["steps"]["items"]["properties"]["item"]["enum"], ["steel-plate"])
            self.assertNotIn("강철판", str(args))
            prompt = kwargs["input"].decode()
            self.assertIn("강철판", prompt)
            for secret in ["private", "MY SECRET", "NO-COORDS", "SEED-ID", "mod-label", "SENSITIVE-NAME", "3456789", "10001"]:
                self.assertNotIn(secret, prompt)
            return subprocess.CompletedProcess(args, 0, events(GOOD), b"")
        with patch.dict(os.environ, {"FAKE_CREDENTIAL":"sensitive"}), \
             patch.object(advisor, "_executable", return_value="mocked.exe"), \
             patch.object(subprocess, "run", side_effect=fake_run):
            result = advisor.advise(info(), "강철판 부족한데 증설 규모는?")
        self.assertEqual(result, {**GOOD, "provider": "Codex CLI"})
        self.assertEqual(len(calls),2)
        for _, call in calls:
            self.assertFalse(Path(call["cwd"]).exists())

    def test_input_guard(self):
        with patch.object(subprocess, "run") as run:
            for q in [None, 8, "", " ", "a"*401, "sk-"+"a"*30, "x@example.test",
                      r"C:\Users\private\any.zip", "https://example.test", "토큰\0테스트"]:
                with self.subTest(question=q), self.assertRaises(ValueError):
                    advisor.advise(info(), q)
            run.assert_not_called()

    def test_validation(self):
        limits = {"steel-plate": 1080}
        bad = [{"summary": "x"}, {**GOOD, "steps": GOOD["steps"]*2}, {**GOOD, "cautions": ["x"]*5},
               {**GOOD, "extra": "request"}, {**GOOD, "summary": "a"*500}, {**GOOD, "summary": " "}]
        for obj in [{"item":"advanced-circuit"}, {"target":0}, {"target":1081}, {"target":float("nan")},
                    {"target":True}, {"target":"23"}, {"reason":"x"*300}, {"action":"exec"}]:
            bad.append({**GOOD,"steps":[{**GOOD["steps"][0],**obj}]})
        for obj in bad:
            with self.subTest(obj=obj), self.assertRaises(ValueError):
                advisor._check(obj, limits)
        self.assertEqual(advisor._check({**GOOD,"steps":[]},limits)["steps"],[])

    def test_no_external_actions(self):
        for evil in [b"plain", b"{}", b"{}", b'{"type":"turn.failed"}',
                     b'{"type":"item.completed","item":{"type":"command_execution"}}',
                     b'{"type":"item.started","item":{"type":"mcp_tool_call"}}']:
            with self.subTest(evil=evil), self.assertRaises(ValueError):
                advisor._answer(evil + b"\n" + events(GOOD) if b"item." in evil else evil)

    def test_no_login_or_network(self):
        with patch.object(advisor,"_executable",return_value=None):
            self.assertFalse(advisor.status()["available"])
            with self.assertRaises(RuntimeError):
                advisor.advise(info(),"강철판")
        with patch.object(advisor,"_executable",return_value="x"), \
             patch.object(advisor,"status",return_value={"available":True}):
            with patch.object(advisor,"_run",return_value=subprocess.CompletedProcess([],1,b"",b"TOP SECRET")):
                with self.assertRaises(RuntimeError) as error:
                    advisor.advise(info(),"강철판")
                self.assertNotIn("TOP SECRET",str(error.exception))
            with patch.object(advisor,"_run",side_effect=subprocess.TimeoutExpired("x",90)), self.assertRaises(RuntimeError):
                advisor.advise(info(),"강철판")
            with patch.object(advisor,"_run",return_value=subprocess.CompletedProcess([],0,b"raw secret",b"")):
                with self.assertRaises(RuntimeError) as error:
                    advisor.advise(info(),"강철판")
                self.assertNotIn("secret",str(error.exception))


if __name__ == "__main__":
    unittest.main()
