"""A minimal outside agent for the cmd: brain, in plain Python 3 with no packages.

It reads one JSON object on stdin: {rules, output_format, observation, text, error}
and prints one action JSON on stdout. Replace decide() with a call to your own model or logic.
Try it: node apps/runner/src/main.js --brain 'cmd:python3 apps/runner/examples/agent.py'
"""
import json
import re
import sys


def decide(obs):
    """Guard a border tile not yet on guard, else harvest when Grain is low, else take the safest claim."""
    options = obs["options"]
    grain = obs["you"]["grain"]
    for o in options:
        m = re.search(r"defence (\d+) to (\d+)", o["text"])
        gain = int(m.group(2)) - int(m.group(1)) if m else 0
        if o["type"] == "fortify" and o.get("threatened") and gain > 0 and o["cost"]["grain"] <= grain:
            return {"action": {"option": o["id"]}}
    claims = [o for o in options if o["type"] == "claim" and o.get("outcome") == "takes it"
              and not o["breaks_pact"] and o["cost"]["grain"] <= grain]
    if grain <= 2 or not claims:
        pick = next((o for o in options if o["type"] == "harvest"), options[-1])
    else:
        pick = max(claims, key=lambda o: o["attack"] - o["defence"])
    return {"action": {"option": pick["id"]}, "notes": "R%d: %s" % (obs["round"], pick["text"])}


if __name__ == "__main__":
    data = json.load(sys.stdin)
    print(json.dumps(decide(data["observation"])))
