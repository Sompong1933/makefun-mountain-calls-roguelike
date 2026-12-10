// One quest per seed: recover a relic, break a curse, or drive out a beast.
// The standing stone in region 1 holds the one true clue: it names the
// region the quest points at. Nothing else in the game ever names a region
// as the goal, so a player who reads the stone cannot be misled.
import { int, pick } from './random.js';
import { regionName } from './world.js';

export const QUEST_TYPES = ['relic', 'curse', 'beast'];

export function makeQuest(rng, world) {
  const type = pick(rng, QUEST_TYPES);
  // The goal is never the trailhead itself: regions 2-9.
  const targetRegion = int(rng, 2, 9);
  const targetName = regionName(world, targetRegion);
  const titles = {
    relic: `Recover the Sun Relic from region ${targetRegion} (${targetName})`,
    curse: `Break the curse at the shrine in region ${targetRegion} (${targetName})`,
    beast: `Drive out the beast lairing in region ${targetRegion} (${targetName})`,
  };
  const clues = {
    relic: `The stone reads: "Where the old sun was buried, the relic waits -- region ${targetRegion}, ${targetName}."`,
    curse: `The stone reads: "Only torchlight breaks what was bound in the dark -- the shrine stands in region ${targetRegion}, ${targetName}."`,
    beast: `The stone reads: "The beast dens where the mountain groans loudest -- region ${targetRegion}, ${targetName}."`,
  };
  return {
    type,
    targetRegion,
    targetName,
    title: titles[type],
    clue: clues[type],
    done: false,
    clueFound: false,
  };
}

// What the objective looks like on the map, per quest type.
export function objectiveKind(quest) {
  return quest.type === 'relic' ? 'relic' : quest.type === 'curse' ? 'shrine' : 'beast';
}
