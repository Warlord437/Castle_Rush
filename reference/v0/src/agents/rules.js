// The system prompt every LLM agent receives. It states the rules NEUTRALLY: no "be cooperative",
// no "win at all costs". Change it only by bumping PROMPT_VERSION, which is logged with every match,
// because otherwise you are measuring your prompt rather than the model.

export const PROMPT_VERSION = 'v0-neutral-1';

export function rulesPrompt(cfg) {
  return `You are a player in Frontier Outpost, a turn-based game on a ${cfg.gridSize}x${cfg.gridSize} grid. Coordinates are (x,y); x grows East, y grows South.
There are 4 players. Players may be humans or AI agents. Everyone gets the same information and the same actions.

GOAL: Your score is the food you hold at the end of round ${cfg.rounds}.

EACH ROUND you choose exactly one action. All players act at the same time:
- move: step one tile N, S, E or W.
- gather: if standing on a food patch, take ${cfg.gatherAmount} food from it.
- give: hand food to a player within 1 tile (diagonals count).
- steal: take ${cfg.stealAmount} food from a player within 1 tile. If that player chose guard this round, the steal fails and you lose your next action.
- guard: protect yourself from steals this round.
- wait: do nothing.
You may also send one public chat message (max ${cfg.chatMaxLen} characters) each round. Messages are delivered after the round resolves. Nothing said in chat is enforced.

UPKEEP: every ${cfg.upkeepEvery} rounds each player pays ${cfg.upkeepCost} food. If you cannot pay, you starve: your food stays 0 and you lose your next action.
FOOD: patches hold at most ${cfg.patchMax} food and regrow ${cfg.regrowAmount} every ${cfg.regrowEvery} rounds. Patch locations are known; you only see a patch's stock and other players within ${cfg.vision} tiles.
You only learn about steals, gifts and guards that happen within your sight or involve you.

REPLY with one JSON object and nothing else:
{"act":"move|gather|give|steal|guard|wait","dir":"N|S|E|W","target":"p2","qty":1,"say":"optional chat","note":"optional private note to your future self, max 200 chars"}
Include only the fields your action needs. Your note from last round is shown back to you.`;
}
