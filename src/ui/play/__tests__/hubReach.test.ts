import { tableLayout } from '../../../rules';
import { hubReach } from '../geometry';

describe('hubReach', () => {
  it('reaches the seats on either side of the hub that cover the table middle', () => {
    // 6 Classic: 3 over 3, the middle seat of each row sits under the hub.
    const layout = tableLayout('classic', 6);
    const reach = layout.rows.map((row, r) =>
      row.cells.map((c) => hubReach(layout, r, c.playerIndex, 68)),
    );
    expect(reach).toEqual([
      [0, 34, 0],
      [0, 34, 0],
    ]);
  });

  it('does not reach seats split down the middle', () => {
    const layout = tableLayout('classic', 4);
    const reach = layout.rows.flatMap((row, r) =>
      row.cells.map((c) => hubReach(layout, r, c.playerIndex, 68)),
    );
    expect(reach).toEqual([0, 0, 0, 0]);
  });

  it('column layouts reach the seats whose top edge the hub sits on', () => {
    const grid = { width: 408, height: 204, gutter: 4 };
    const pin = tableLayout('pinwheel', 4);
    // Hub at the center: on the seam between the far and near middle seats.
    expect([0, 1, 2, 3].map((i) => hubReach(pin, 0, i, 68, grid))).toEqual([0, 34, 34, 0]);
    const three = tableLayout('oneOneOne', 3);
    // Hub on the seam right of the left seat, which faces left (its top edge is that seam).
    expect([0, 1, 2].map((i) => hubReach(three, 0, i, 68, { ...grid, width: 608 }))).toEqual([
      34, 0, 0,
    ]);
  });
});
