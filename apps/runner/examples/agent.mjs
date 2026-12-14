// A minimal outside agent for the cmd: brain, in plain Node with no packages.
// It reads one JSON object on stdin: { rules, output_format, observation, text, error }
// and prints one action JSON on stdout. Replace decide() with a call to your own model or logic.
// Try it: node apps/runner/src/main.js --brain 'cmd:node apps/runner/examples/agent.mjs'
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { input += c; });
process.stdin.on('end', () => {
  const { observation: obs } = JSON.parse(input);
  process.stdout.write(JSON.stringify(decide(obs)));
});

/** Claim the tile with the best margin; harvest when nothing can be taken. */
function decide(obs) {
  const claims = obs.options.filter((o) => o.type === 'claim' && o.outcome === 'takes it' && !o.breaks_pact && o.cost.grain <= obs.you.grain);
  claims.sort((a, b) => (b.attack - b.defence) - (a.attack - a.defence));
  const pick = claims[0] ?? obs.options.find((o) => o.type === 'harvest') ?? obs.options.find((o) => o.type === 'wait');
  const chat = obs.round === 1 ? 'Good luck, kings.' : undefined;
  return { action: { option: pick.id }, ...(chat ? { chat } : {}), notes: `R${obs.round}: ${pick.text}` };
}
