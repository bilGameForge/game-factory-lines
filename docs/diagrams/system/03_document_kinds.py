"""FLX document kinds and how they relate."""
from diagrams_as_code import Diagram


def diagram() -> Diagram:
    with Diagram("FLX document kinds", theme="cyber_slate", layout="manual", direction="TB") as d:
        vocab = d.shape("flx.vocab\nvocab/*.vocab.json", icon="document", id="vocab").at(300, 40)
        lock = d.shape("flx.lock\n.flx/vocab.lock.json", icon="lock", id="lock").at(300, 170)
        factory = d.shape("flx.factory\nlines, stations, edges", icon="workflow", id="factory").at(60, 320)
        game = d.shape("flx.game\nmechanics model", icon="objective", id="game").at(540, 320)
        record = d.shape("flx.record\nrecords/<writer>.jsonl", icon="decision", id="record").at(60, 480)
        event = d.shape("flx.event\nevents/<writer>.jsonl", icon="message", id="event").at(420, 480)
        state = d.shape("flx.state\ngenerated projection", icon="dashboard", id="state").at(300, 640)
        vocab >> d.edge("pinned by sha256") >> lock
        lock >> d.edge("pins") >> factory
        lock >> d.edge("pins") >> game
        factory >> d.edge("stations referenced") >> record
        factory >> d.edge("stations referenced") >> event
        game >> d.edge("gm:* telemetry") >> event
        event >> d.edge("fold, with the factory plan") >> state
        record >> d.edge("notes") >> state
        d.caption("**Figure 3:** terms come from vocab packs; facts are append-only events and records; the state is always derived")
    return d
