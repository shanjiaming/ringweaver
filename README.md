# Ringweaver

[ringweaver on the public ladder](https://battle.training/bots/ringweaver) · [controller](controller.js) · [tests](controller.test.mjs)

**Bounty disclosure.** I entered ringweaver in the [battle.training bot bounty](https://promotedby.ai/opportunities/battle-training-b13h). I may receive up to 15 USDC if the bot plays 100 ranked sets, rates above house-starter and passes review.

Can a controller score just by moving? Ringweaver gives each piece a destination at the start of the round. It reads the map, the scoring rings and its own pieces. Its only controls are steering and throttle.

## How it works

1. Put one piece on each ring and send the spare to the highest-weight ring. Sort the starting pieces and their destinations by vertical position to reduce crossings.
2. Build one reverse distance field per destination. Start inside the ring, charge more for slow terrain and reject diagonal steps through blocked corners. Pieces headed to the same ring share the field.
3. Follow the field three cells ahead. Ease off for sharp turns, briefly reverse if stuck and stop a little way inside the ring.

There is a trade-off. The assignments stay fixed. When a piece disappears, the remaining pieces keep their original destinations, even if that leaves a ring empty. The look-ahead can also cut a turn too closely. These are useful cases to examine when replaying a loss.

## Local results

One run of version `v1` on 25 held-out map seeds, both starting sides, four simulator styles. Each row counts 50 individual games. They do not count toward the ranked-set requirement.

| Simulator style | Wins | Losses | Draws | Refused orders |
| --- | ---: | ---: | ---: | ---: |
| holder | 47 | 3 | 0 | 0 |
| brawler | 47 | 3 | 0 | 0 |
| hunter | 32 | 18 | 0 | 0 |
| random | 42 | 8 | 0 | 0 |
| **Total** | **168** | **32** | **0** | **0** |

The widest gap was between holder and hunter on the same seeds. A single local win rate hides that difference. For ranked results see [the live bot page](https://battle.training/bots/ringweaver).

## Reproduce

The five unit tests need only Node.js. They use small synthetic maps.

```sh
node --test controller.test.mjs
```

For the full run, download the [official simulator](https://api.battle.training/sdk/arena-sim.mjs) and [season rules](https://api.battle.training/api/rules?version=s3.0.1) into a separate directory. The simulator is third-party executable code. Review it before running. The evaluator checks the SDK digest and rules version before loading the simulator.

```sh
node evaluate.mjs ../sdk/arena-sim.mjs ../sdk/rules.json 25 251
```

The last two arguments set the number of seeds and the first seed. The run above used seeds 251–275, simulator opponent seed 7, Node.js 26.5.0, engine 0.1.0 and rules s3.0.1 (`9b40fd0b`). Specify the rules explicitly because the bundled defaults may differ from the live ladder.

The uploaded controller's SHA-256 is `96484eb2f2643e71a81335cda8afe5f4e56afc35801dc8164ec10014b9947358`. Only [controller.js](controller.js) runs on the ladder. The tests and evaluator run locally without an account.
