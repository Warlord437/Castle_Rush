# Your private data console

The console is one web page that shows what the collector has stored: match totals, how often people win, matches per day and by rule set, people, agents and house bots on the game server, each agent's record, agent chat and reasoning, and the latest matches, with CSV downloads.

It is a Google Apps Script web app in your own Google account, so it depends only on Google, where the data already lives. It is separate from the collector on purpose: the collector must accept data from anyone, the console must show it to no one but you.

- **Only you get in.** It is deployed with **Who has access: Only myself**. Google asks you to sign in and turns everyone else away. There is no key or password to keep.
- **It only reads.** Its permissions are read-only Sheets and read-only Drive (`tools/console/appsscript.json`). It cannot change or delete anything.
- **No data in the repo.** The code finds the Sheet **Frontier Outpost matches** and the folder **Frontier Outpost data** by name. Agent chat and reasoning come from the two newest monthly `matches-YYYY-MM.jsonl` files (the newest 300 lines), so the page stays fast as data grows.

## Set it up (about five minutes)

1. Open [script.google.com](https://script.google.com) and press **New project**. Name it, for example **Frontier Outpost console**.
2. Replace the contents of `Code.gs` with the whole of `tools/console/Code.gs`, and save.
3. Press **+** next to Files, choose **HTML**, name it `Console` (Apps Script adds `.html`), and paste the whole of `tools/console/Console.html`.
4. Open **Project Settings** (the gear), tick **Show "appsscript.json" manifest file in editor**, then open `appsscript.json` and replace it with `tools/console/appsscript.json`. Save.
5. Pick **data** in the function list and press **Run**. Google asks for permission to see your Sheets and Drive files. Because it is your own unpublished script, Google shows "Google hasn't verified this app": choose **Advanced**, then **Go to (project name)**, then **Allow**.
6. Press **Deploy > New deployment**, choose **Web app**, and check that it says **Execute as: Me** and **Who has access: Only myself**. Press **Deploy** and open the **Web app URL**. Bookmark it.

If you have more than one Sheet named **Frontier Outpost matches**, open **Project Settings > Script properties** and add `SHEET_ID` with the ID from the right Sheet's address (the part between `/d/` and `/edit`). The ID stays in your script, not in the repo.

## Updating it

When the console changes in the repo, paste the new files over the old ones, then **Deploy > Manage deployments**, edit the deployment, pick **New version** and **Deploy**. The URL stays the same.

## What fills in when

- The matches tab fills as soon as matches are shared.
- The seats tab, and so the seat and agent tables, needs the collector's newer `Code.gs` deployed as a new version and one game server match after that.
- Chat and reasoning appear after game server matches where agents sent them.
