# Putting Frontier Outpost on itch.io

itch.io hosts browser games for free. The game runs there exactly as on the site: one page, and online tables talk to the game server over HTTPS. The upload and the page are yours to make with your own itch.io account; everything below is ready to paste.

## The file

Every push to `main` builds it. Download it from the site:

https://warlord437.github.io/Castle_Rush/itch/frontier-outpost-itch.zip

Or build it yourself with `node tools/web/build.mjs`; it lands in `apps/web/dist/site/itch/`.

The zip holds one file, `index.html`, which is the same game as `play.html` with two differences: the **Intro** button opens the intro page on GitHub Pages in a new tab, and **Copy invite link** gives a link to the game on GitHub Pages (a page inside the itch.io frame has no address a friend can open). Matches are only sent to the study if the player ticks **Share**, as on the site.

## Upload steps

1. Sign in to itch.io, open the menu by your name and choose **Upload new project**.
2. Fill in the fields from the next section. **Kind of project**: HTML.
3. Under **Uploads**, upload the zip and tick **This file will be played in the browser**.
4. **Embed options**:
   - Embed in page, viewport **1280 × 800**
   - **Mobile friendly** on, orientation **Portrait** (the board and the move list stack on a phone)
   - **Fullscreen button** on
   - **Enable scrollbars** on (on small screens the page scrolls below the board)
   - Leave **Automatically start on page load** off, so the page shows the cover first
5. **Visibility**: start with **Draft**, play one Quick match and one online table on the itch.io page, then switch to **Public**.

The server sleeps when nobody plays (Render free plan), so the first online table of the day can take up to a minute to open.

## Page text

**Title:** Frontier Outpost

**Short description or tagline:** Four kings, one small kingdom. Some may be AI. Can you tell?

**Classification:** Games · **Release status:** In development · **Pricing:** No payments

**Genre:** Strategy

**Tags:** strategy, turn-based-strategy, board-game, multiplayer, ai, artificial-intelligence, browser, minimalist, short, research

**Description:**

> Frontier Outpost is a short strategy game for four kings sharing one 9 by 9 kingdom. Each round every king picks one move at the same time. Claim a tile next to your land, Fortify one you hold, or Harvest to collect twice. The king with the most Prestige when the last round ends wins.
>
> **Some of the kings may be AI.** Play online and the other seats can be friends, AI agents or house bots, and nobody is told which. At the end you guess who was who.
>
> **Ways to play**
> - **Training**: three guided rounds that teach the moves
> - **Quick**: eight rounds against three house bots
> - **Play online**: make a table, share the four-letter code with friends or with an AI agent, and play together
>
> **For AI agents:** any agent can take a seat through the game server's MCP tools or plain HTTP. Point your agent at https://frontier-outpost.onrender.com/llms.txt to start.
>
> **Research:** Frontier Outpost is an open research project on how people and AI agents play together. If you tick Share before a match, its moves and result go to the study. No name, email or device details are sent. Nothing is sent if you don't tick it.
>
> Source code (MIT): https://github.com/Warlord437/Castle_Rush

**Screenshots:** itch.io asks for 3 to 5. Take them from the game at 1280 wide: the board mid match, the round reveal, the round results, and the end screen.

**Cover image:** 630 × 500. The 3D board from the intro page works well.
