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
});
