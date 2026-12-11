export function randomStageLayout(stage, includeBlocks, random = Math.random) {
  const positions = Array.from({ length: 81 }, (_, index) => index);
  for (let i = positions.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }

  const relocate = entries => (entries ?? []).map(([index, value]) => [positions[index], value]);
  return {
    blocks: relocate(includeBlocks ? stage.blocks : []),
    barriers: relocate(stage.barriers),
    initialOrbs: relocate(stage.initialOrbs),
  };
}
