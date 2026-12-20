"""Mechanics coverage flow."""
from diagrams_as_code import Diagram


def diagram() -> Diagram:
    with Diagram("Mechanics coverage flow", theme="cyber_slate", layout="auto", direction="LR") as d:
        game = d.shape("flx.game\nabilities + status", icon="objective", id="game")
        val = d.shape("validateGame\nSTATUS_WITHOUT_IMPL ...", icon="shield_check", id="val")
        with d.group("coverage(game)") as cov:
            br = d.shape("group by\nActionType branch", icon="org_chart", id="br")
            gaps = d.shape("find gaps\nOFFENSE_NO_COUNTER\nABILITY_NO_TESTS\nEMPTY_BRANCH", icon="inspection", id="gaps")
            tot = d.shape("totals\nimplemented %, tested %", icon="analytics", id="tot")
        rep = d.shape("report\nflx game coverage", icon="dashboard", id="rep")
        strict = d.shape("--strict\nexit 1 on gaps", icon="gate", id="strict")
        game >> d.edge("check") >> val
        val >> d.edge("valid") >> br
        br >> d.edge("per branch") >> gaps
        br >> d.edge("counts") >> tot
        gaps >> d.edge("gaps") >> rep
        tot >> d.edge("totals") >> rep
        rep >> d.edge("optional") >> strict
        d.caption("**Figure 9:** coverage reports claims, not test results; fix the game or leave the gap")
    return d
