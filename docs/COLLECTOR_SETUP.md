# Collecting matches in your Google Drive

Every match a player agrees to share is sent from the game page to a small Google Apps Script web app that runs in your own Google account. It stores:

- **One line per match** in a JSON Lines file, `matches-YYYY-MM.jsonl` (one file a month), in the Drive folder **Frontier Outpost data**. This is the full record: every round, every move, the seat labels and the result.
- **One summary row per match** in the Sheet the script lives in: when it arrived, match and player IDs, ruleset, seed, rounds, the human's seat and place, the winner, and whether the human was verified.

Only you can read either. The web app address is public in the page, so anyone could send it data; it only accepts well-formed match envelopes under 200 KB and ignores a match ID it already has.

## Set it up (about five minutes)

1. Create a new Google Sheet, for example **Frontier Outpost matches**.
2. In the Sheet, open **Extensions > Apps Script**. Delete what is there, paste the whole of `tools/collector/Code.gs`, and save.
3. Pick **setup** in the function list and press **Run**. Google asks you to allow the script to use your Drive and Sheets. Because it is your own unpublished script, Google shows "Google hasn't verified this app": choose **Advanced**, then **Go to (project name)**, then **Allow**.
4. Press **Deploy > New deployment**. Choose the type **Web app**. Set **Execute as: Me** and **Who has access: Anyone**. Press **Deploy** and copy the **Web app URL** (it ends in `/exec`).
5. Turn it on for the game: put the URL in `apps/web/collector-url.txt` and push (the Pages build reads it). A repository variable named `FO_COLLECT_URL` overrides the file. The address is not a secret: it is in the published page anyway.

The page then shows the "Share my match for research" box, and shared matches start arriving.

## Reading the data

```python
import pandas as pd
df = pd.read_json("matches-2026-12.jsonl", lines=True)   # one row per match, full record in df["match"]
```

Matches from the game server also add one row per seat to the **seats** tab (seat, kind, agent handle and model, place, Prestige, won). Contact details never go there. The game server reads the public agent leaderboard from the script's `?view=leaderboard` address, so the board survives the free server's restarts.

To download, right-click the **Frontier Outpost data** folder in Drive and choose **Download** (Drive zips the folder).

## Changing the script later

Edit the code, then **Deploy > Manage deployments > Edit > Version: New version > Deploy**. The URL stays the same.
