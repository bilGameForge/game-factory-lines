"""Container / component architecture of the library."""
from diagrams_as_code import Diagram


def diagram() -> Diagram:
    with Diagram("Library architecture", theme="cyber_slate", layout="manual", direction="LR") as d:
        cli = d.shape("bin/flx\nsrc/cli.mjs", icon="terminal", id="cli").at(40, 230)
        ad = d.shape("adapters/\n3 tools", icon="handoff", id="ad").at(330, 40)
        exp = d.shape("export/\nscene-ir", icon="cloud", id="exp").at(330, 150)
        io = d.shape("io.mjs\nfile access", icon="storage", id="io").at(330, 260)
        val = d.shape("validate.mjs\nschema.mjs", icon="shield_check", id="val").at(330, 370)
        prj = d.shape("project.mjs\nstates.mjs", icon="workflow", id="prj").at(330, 480)
        gm = d.shape("game.mjs\ncoverage", icon="analytics", id="gm").at(330, 590)
        voc = d.shape("vocab.mjs\nsemver, ulid", icon="database", id="voc").at(640, 480)
        sch = d.shape("schemas/\nJSON Schema", icon="policy", id="sch").at(930, 370)
        vp = d.shape("vocab/\n8 packs", icon="document", id="vp").at(930, 480)
        fx = d.shape(".flx/\nfactory, events", icon="storage", id="fx").at(930, 260)
        web = d.shape("web/index.html\nswimlanes", icon="dashboard", id="web").at(930, 40)
        cli >> d.edge("adapt") >> ad
        cli >> d.edge("export") >> exp
        cli >> d.edge("read/write") >> io
        cli >> d.edge("validate") >> val
        cli >> d.edge("project") >> prj
        cli >> d.edge("game") >> gm
        io >> d.edge("jsonl, json") >> fx
        val >> d.edge("load") >> sch
        voc >> d.edge("load") >> vp
        gm >> d.edge("registry") >> voc
        prj >> d.edge("registry") >> voc
        prj >> d.edge("state.json") >> web
        d.caption("**Figure 2:** pure core in the middle; only io.mjs, cli.mjs and the adapter path wrappers touch the filesystem")
    return d
