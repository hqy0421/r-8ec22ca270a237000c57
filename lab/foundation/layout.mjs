export function rangeOf(values) {
  if (!values.length) return { min: 0, max: 0, span: 0 };
  let min = values[0];
  let max = values[0];
  for (const value of values) {
    min = Math.min(value, min);
    max = Math.max(value, max);
  }
  return { min, max, span: max - min };
}

export function intoColumns(items, count) {
  const columns = [];
  const height = Math.ceil(items.length / count);
  for (let index = 0; index < count; index += 1) {
    const rows = items.slice(index * height, (index + 1) * height);
    if (rows.length) columns.push(rows);
  }
  return columns;
}

export function sparkline(values, width = 120, height = 26) {
  const { min, span } = rangeOf(values);
  const divisions = Math.max(1, values.length - 1);
  return values.map((value, index) => {
    const x = index * (width - 2) / divisions + 1;
    const y = span ? height - ((value - min) / span * (height - 4) + 2) : height / 2;
    return [Math.round(x), Math.round(y)];
  });
}

export function rounded(value, places = 1) {
  const scale = 10 ** places;
  return Math.round(value * scale) / scale;
}
