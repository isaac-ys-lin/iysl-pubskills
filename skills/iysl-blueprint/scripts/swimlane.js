// Geometry shared by editable slide shapes and SVG. Steps run left to right;
// a connector changes rows only when the next action belongs to a different owner.
export function swimlaneLayout(model, width, height, px, measure) {
  const { steps, owners } = model;
  const ownerWidth = Math.min(width * .23, Math.max(px * 3, ...owners.map(s => measure(s, px) + 16)));
  const gap = px * 1.25;
  const column = (width - ownerWidth - gap) / steps.length;
  const nodeWidth = column - gap;
  const leading = px * 1.35;
  function wrap(str, available) {
    const rows = [];
    let row = '';
    for (const ch of str) {
      if (ch === '\n' || (row && measure(row + ch, px) > available)) {
        rows.push(row);
        row = '';
      }
      if (ch !== '\n') row += ch;
    }
    rows.push(row);
    return rows;
  }
  const ownerRows = owners.map(owner => wrap(owner, ownerWidth - 8));
  const stepRows = steps.map(step => wrap(step.label, nodeWidth - px));
  const nodeHeight = Math.max(2 * px, ...stepRows.map(rows => rows.length * leading + px));
  const minLaneHeight = Math.max(nodeHeight + 12, ...ownerRows.map(rows => rows.length * leading + 8));
  const naturalHeight = Math.ceil(owners.length * (minLaneHeight + px));
  const laneHeight = (height ?? naturalHeight) / owners.length;
  if (nodeWidth < 2 * px || minLaneHeight > laneHeight) {
    throw new Error('泳道圖的文字超出可用空間；請放寬圖區、拆段或改用責任表。');
  }
  const lanes = ownerRows.map((rows, i) => ({ rows, cy: (i + .5) * laneHeight, bottom: (i + 1) * laneHeight }));
  const nodes = steps.map((step, i) => ({
    rows: stepRows[i], x: ownerWidth + gap + i * column,
    cy: lanes[owners.indexOf(step.owner)].cy, focus: i === model.focus,
  }));
  return { lanes, nodes, nodeWidth, nodeHeight, ownerWidth, naturalHeight, gap, leading };
}
