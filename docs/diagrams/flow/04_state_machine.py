"""Canonical station state machine (main transitions)."""
from diagrams_as_code import Diagram


def diagram() -> Diagram:
    with Diagram("Canonical station states", theme="cyber_slate", layout="manual", direction="LR") as d:
        planned = d.shape("planned", id="planned").at(40, 220)
        queued = d.shape("queued", id="queued").at(300, 220)
        blocked = d.shape("blocked", id="blocked").at(300, 40)
        running = d.shape("running", id="running", icon="workflow").at(560, 220)
        succeeded = d.shape("succeeded", id="succeeded", icon="shield_check").at(840, 40)
        failed = d.shape("failed", id="failed", icon="malware_scan").at(840, 220)
        cancelled = d.shape("cancelled", id="cancelled").at(840, 400)
        skipped = d.shape("skipped", id="skipped").at(40, 400)
        cached = d.shape("cached", id="cached").at(300, 400)
        planned >> d.edge("scheduled") >> queued
        planned >> d.edge("disabled") >> skipped
        planned >> d.edge("cache hit") >> cached
        queued >> d.edge("start") >> running
        queued >> d.edge("dependency") >> blocked
        running >> d.edge("ok") >> succeeded
        running >> d.edge("error") >> failed
        running >> d.edge("abort") >> cancelled
        d.caption("**Figure 4:** main forward transitions. Terminal states: succeeded, cached, skipped (done OK); failed, cancelled (not done). "
                  "Retries re-enter queued; the full table is in SPEC/02")
    return d
