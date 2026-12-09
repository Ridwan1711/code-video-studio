#!/usr/bin/env python3
"""Tests for slop_check.py: python3 .agents/skills/anti-slop/scripts/test_slop_check.py"""
import json
import subprocess
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import slop_check as sc  # noqa: E402


def load(name):
    return json.loads((HERE / "fixtures" / name).read_text(encoding="utf-8"))


class SlopCheck(unittest.TestCase):
    def test_sloppy_fixture_fails(self):
        r = sc.analyze(load("sloppy.json"))
        self.assertGreaterEqual(r["score"], 70)
        rules = {f["rule"] for f in r["findings"]}
        for expected in ("generic-hook", "same-enter-animation", "banned-phrase/opener", "banned-phrase/outro", "emoji-title"):
            self.assertIn(expected, rules)

    def test_human_fixture_passes(self):
        self.assertLessEqual(sc.analyze(load("human.json"))["score"], 10)

    def test_deterministic(self):
        a = sc.analyze(load("sloppy.json"))
        b = sc.analyze(load("sloppy.json"))
        self.assertEqual(json.dumps(a, sort_keys=True), json.dumps(b, sort_keys=True))

    def test_hook_sentence_not_double_counted(self):
        sb = {"scenes": [{"id": "s1", "narration": "Tahukah kamu kenapa langit biru?"}]}
        r = sc.analyze(sb)
        self.assertEqual([f["rule"] for f in r["findings"]], ["generic-hook"])

    def test_sentence_split_keeps_numbers_and_ellipsis(self):
        self.assertEqual(len(sc.split_sentences("Gaji Rp20.000.000 cair. Bentar, fakta... atau mitos?")), 2)

    def test_cli_exit_codes(self):
        py = [sys.executable, str(HERE / "slop_check.py")]
        bad = subprocess.run(py + [str(HERE / "fixtures/sloppy.json"), "--max-score", "50"], capture_output=True, text=True)
        good = subprocess.run(py + [str(HERE / "fixtures/human.json"), "--max-score", "50", "--json"], capture_output=True, text=True)
        missing = subprocess.run(py + ["/nonexistent/storyboard.json"], capture_output=True, text=True)
        self.assertEqual(bad.returncode, 1)
        self.assertEqual(good.returncode, 0)
        self.assertEqual(json.loads(good.stdout)["label"], "human")
        self.assertEqual(missing.returncode, 2)


if __name__ == "__main__":
    unittest.main()
