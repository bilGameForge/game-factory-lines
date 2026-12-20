"""Event to projection pipeline with the per-writer clock clamp."""
from diagrams_as_code import Diagram


def diagram() -> Diagram:
    with Diagram("Event to state projection", theme="cyber_slate", layout="manual", direction="LR") as d:
        files = d.shape("events/*.jsonl\none file per writer", icon="storage", id="files").at(40, 60)
        norm = d.shape("1 normalize", id="norm").at(320, 60)
        dedupe = d.shape("2 dedupe by id\nid_conflict", icon="inspection", id="dedupe").at(600, 60)
        clamp = d.shape("3 per-writer clamp\nwriter_clock_regression", icon="timebox", id="clamp", width=190).at(880, 60)
        order = d.shape("4 sort by\n(effT, id)", id="order").at(880, 240)
        fold = d.shape("5-7 fold + apply\nillegal_transition", icon="workflow", id="fold").at(600, 240)
        roll = d.shape("8 line rollup\nfailed > running > ...", icon="analytics", id="roll").at(320, 240)
        state = d.shape("flx.state\nasOf = last event", icon="dashboard", id="state").at(40, 240)
        files >> d.edge("read") >> norm
        norm >> d.edge("entries") >> dedupe
        dedupe >> d.edge("kept") >> clamp
        clamp >> d.edge("effT") >> order
        order >> d.edge("sorted") >> fold
        fold >> d.edge("stations") >> roll
        roll >> d.edge("emit") >> state
        d.caption("**Figure 5:** project() is pure: no wall clock and no dependence on file read order, so the same files always give the same state")
    return d
