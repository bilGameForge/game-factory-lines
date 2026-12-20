"""Sequence: tracker to swimlane view."""
from diagrams_as_code import Diagram
from diagrams_as_code.sequence import SequenceDiagram


def diagram() -> Diagram:
    seq = SequenceDiagram("From tracker output to swimlanes", theme="cyber_slate")
    user = seq.actor("User")
    cli = seq.participant("flx CLI")
    ad = seq.participant("tracker adapter")
    val = seq.participant("validator")
    prj = seq.participant("projector")
    web = seq.participant("web page")
    seq.message(user, cli, "flx adapt tracker .tracker --out .flx", activate=True)
    seq.message(cli, ad, "adaptTracker(path)", activate=True)
    seq.reply(ad, cli, "events + skeleton factory")
    seq.reply(cli, user, "4 events written")
    seq.message(user, cli, "flx validate .flx", activate=True)
    seq.message(cli, val, "schema + semantic checks", activate=True)
    seq.reply(val, cli, "0 errors")
    seq.reply(cli, user, "ok")
    seq.message(user, cli, "flx project . --out state.json", activate=True)
    seq.message(cli, prj, "project(factory, events)", activate=True)
    seq.reply(prj, cli, "flx.state")
    seq.reply(cli, user, "2 stations, 0 anomalies")
    seq.message(user, web, "load state.json")
    seq.reply(web, user, "swimlanes rendered")
    d = seq.build()
    d.caption("**Figure 7:** the three-step loop: adapt, validate, project, then view")
    return d
