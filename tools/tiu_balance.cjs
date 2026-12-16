// Reproduce patrol encounters with no gear, full health and starting items.
// Each class gets the same 100 seeds, alone and with an equal-level Linh.
const RPG = require('../src/rpg_core.js');
const Combat = require('../src/rpg_combat.js');
const results = [], openers = {};
for (const team of [false, true]) {
  for (const [night, level] of [[1, 1], [2, 3], [3, 5]]) {
    let wins = 0, rounds = 0, games = 0, timeouts = 0;
    for (const playerClass of RPG.CLASS_IDS) {
      for (let i = 0; i < 100; i++) {
        let seed = 1234567 + 997 * i;
        const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        RPG.init({playerClass, rng});
        const allies = [RPG.player()];
        if (team) allies.push(RPG.get('LINH'));
        for (const f of allies) RPG.forceLevel(f, level);
        const battle = Combat.create({
          allies, enemies:[RPG.makeTiu(level, night-1)], chapter:1, night,
          aiLevel:night-1, autoPlayer:true, rng
        });
        Combat.beginRound(battle);
        const action = battle.units.find(u => u.f?.tiu).action;
        const opener = action.id || action.type;
        openers[opener] = (openers[opener] || 0) + 1;
        Combat.runRound(battle);
        Combat.autoBattle(battle);
        games++;
        wins += battle.winner === 'A';
        rounds += battle.round;
        timeouts += battle.round >= battle.opts.maxRounds;
      }
    }
    results.push({night, level, team, games, wins, rounds, meanRounds:rounds/games, timeouts});
  }
}
console.table(results);
console.log('Opening actions', openers);
