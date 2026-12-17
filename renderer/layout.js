// Shared by the main process (window sizing) and the renderer (drawing).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NixieLayout = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const TUBE_W = 96, TUBE_H = 240, PITCH = 108, GROUP_GAP = 56;
  const GROUP_W = PITCH + TUBE_W;

  function geometry(view, showSeconds) {
    const n = showSeconds ? 6 : 4, groups = n / 2, mini = view === 'mini';
    const contentW = groups * GROUP_W + (groups - 1) * GROUP_GAP;
    const padX = mini ? 52 : 64, gy = mini ? 44 : 54;
    const W = contentW + padX * 2;
    const H = mini ? gy + TUBE_H + 48 : gy + TUBE_H + 88;
    const tubes = [], seps = [];
    for (let i = 0; i < n; i++)
      tubes.push(padX + Math.floor(i / 2) * (GROUP_W + GROUP_GAP) + (i % 2) * PITCH);
    for (let g = 0; g < groups - 1; g++)
      seps.push(padX + g * (GROUP_W + GROUP_GAP) + GROUP_W + GROUP_GAP / 2);
    const py = gy + TUBE_H - 8;
    return { n, W, H, padX, gy, tubes, seps, mini,
      plate: mini ? null : { x: 24, y: py, w: W - 48, h: H - 24 - py } };
  }
  return { TUBE_W, TUBE_H, geometry };
});
