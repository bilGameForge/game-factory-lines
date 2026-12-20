"""Adapters fan-in."""
from diagrams_as_code import Diagram


def diagram() -> Diagram:
    with Diagram("Adapters fan in to one event stream", theme="cyber_slate", layout="auto", direction="LR") as d:
        with d.group("Source formats") as s:
            t = d.shape(".tracker/\nplan, events, checks", icon="kanban_card", id="t")
            g = d.shape("game-pipeline\nplan + events.jsonl", icon="workflow", id="g")
            a = d.shape("audio-build\nplan, report, exit", icon="task", id="a")
        with d.group("flx adapt (deterministic ULIDs)") as ad:
            at = d.shape("tracker", id="at")
            ag = d.shape("game-pipeline", id="ag")
            aa = d.shape("audio-build", id="aa")
        out = d.shape(".flx/events/\n<writer>.jsonl\n+ factory.json", icon="storage", id="out")
        val = d.shape("flx validate", icon="shield_check", id="val")
        prj = d.shape("flx project", icon="dashboard", id="prj")
        t >> d.edge("read") >> at
        g >> d.edge("read") >> ag
        a >> d.edge("read") >> aa
        at >> d.edge("events") >> out
        ag >> d.edge("events") >> out
        aa >> d.edge("events") >> out
        out >> d.edge("check") >> val
        out >> d.edge("fold") >> prj
        d.caption("**Figure 6:** every adapter maps native states to the nine canonical ones; re-running is byte-identical")
    return d
