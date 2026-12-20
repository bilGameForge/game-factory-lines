"""System context: game-factory-lines among its siblings and the tools it reads."""
from diagrams_as_code import Diagram


def diagram() -> Diagram:
    with Diagram("game-factory-lines in context", theme="cyber_slate", layout="manual", direction="LR") as d:
        trk = d.shape("tracker\n.tracker/", icon="kanban_card", id="trk").at(40, 40)
        gp = d.shape("game-pipeline\nbuild events", icon="workflow", id="gp").at(40, 160)
        ab = d.shape("audio-build\nplan + report", icon="task", id="ab").at(40, 280)
        gw = d.shape("gateway\njob events", icon="api_gateway", id="gw").at(40, 400)
        fm = d.shape("foreman\nregister records", icon="document", id="fm").at(40, 520)
        flx = d.shape("game-factory-lines\nflx CLI: validate,\nproject, coverage", icon="terminal", id="flx", width=190, height=90).at(460, 270)
        web = d.shape("web swimlanes\nstatic page", icon="dashboard", id="web").at(460, 480)
        ogv = d.shape("ontology graph\nvisualizer", icon="vision", id="ogv").at(900, 130)
        gf = d.shape("game-factory\nmechanics.check\n(proposed)", icon="gateway", id="gf", height=80).at(900, 280)
        hb = d.shape("handbook\nformat docs", icon="document", id="hb").at(900, 450)
        trk >> d.edge("adapt") >> flx
        gp >> d.edge("adapt") >> flx
        ab >> d.edge("adapt") >> flx
        gw >> d.edge("native events") >> flx
        fm >> d.edge("native records") >> flx
        flx >> d.edge("flx.state") >> web
        flx >> d.edge("Scene IR") >> ogv
        gf >> d.edge("flx.game") >> flx
        flx >> d.edge("spec") >> hb
        d.caption("**Figure 1:** flx sits between the tools that emit facts and the views that show them")
    return d
