"""gm ActionType taxonomy tree."""
from diagrams_as_code import Diagram

TREE = {
    "movement": ["walk", "run", "sprint", "jump", "double_jump", "climb", "dodge_roll", "dash", "swim", "glide", "mount", "crouch"],
    "offense": ["melee_strike", "combo", "heavy_attack", "ranged_shot", "grab_throw", "area_attack", "special_move", "hazard_contact"],
    "defense": ["block", "parry", "dodge_iframes", "evade", "counter", "shield", "auto_smash", "stun_charge"],
    "stealth": ["hide_in_cover", "sneak", "distract", "takedown", "detection_alert", "disguise"],
    "interaction": ["pickup", "use_item", "craft", "talk", "trade", "deliver", "open", "activate", "carry"],
    "traversal": ["push_pull", "hazard_avoid", "platform_ride"],
    "narrative": ["dialog_choice", "reveal_clue", "accuse"],
}
COUNTS = {"movement": 12, "offense": 11, "defense": 11, "stealth": 6, "interaction": 9, "traversal": 3, "narrative": 3}


def diagram() -> Diagram:
    with Diagram("gm ActionType taxonomy", theme="cyber_slate", layout="auto", direction="LR") as d:
        root = d.shape("gm:ActionType\n7 branches, 55 leaves", icon="objective", id="root")
        for branch, leaves in TREE.items():
            b = d.shape(f"action.{branch}\n({COUNTS[branch]} leaves)", id=branch)
            root >> d.edge() >> b
            more = COUNTS[branch] - len(leaves)
            text = "\n".join(leaves[:4]) + (f"\n+{COUNTS[branch] - 4} more" if COUNTS[branch] > 4 else "")
            leaf = d.shape(text, id=f"{branch}_leaves", width=150, height=90)
            b >> d.edge("broader") >> leaf
        d.caption("**Figure 8:** concept ids are action.<branch>.<name>; each leaf has broader pointing at its branch")
    return d
