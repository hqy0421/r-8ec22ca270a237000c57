import { footerLines } from './editorial/footnotes.mjs';

function element(tag, text = '', className = '') {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function lineChart(coordinates) {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('viewBox', '0 0 120 26');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', '观测趋势');
  const line = document.createElementNS(namespace, 'polyline');
  line.setAttribute('points', coordinates.map(([x, y]) => `${x},${y}`).join(' '));
  line.setAttribute('class', 'trend-line');
  svg.append(line);
  return svg;
}

function renderRow(row) {
  const node = element('li', '', 'paper-row');
  const label = element('div');
  label.append(element('strong', row.title));
  if (row.detail) label.append(element('small', row.detail));
  if (row.points) {
    const graphic = element('div', '', 'paper-chart');
    graphic.append(lineChart(row.points));
    node.append(graphic);
  }
  node.prepend(label);
  node.append(element('span', row.value ?? '', 'paper-measure'));
  return node;
}

function renderSection(section) {
  const node = element('section', '', 'paper-section');
  node.dataset.section = section.id;
  node.append(element('h2', section.title), element('p', section.description));
  const columns = element('div', '', 'paper-columns');
  for (const rows of section.columns) {
    const list = element('ul');
    for (const row of rows) list.append(renderRow(row));
    columns.append(list);
  }
  if (!section.rowCount) columns.append(element('p', '该期没有符合此栏条件的记录。'));
  node.append(columns);
  return node;
}

function readingControls(cards) {
  const section = element('section', '', 'paper-section');
  section.append(element('h2', '目录试读'));
  const choices = element('div', '', 'paper-choices');
  for (const card of cards) {
    const button = element('button', card.station);
    button.type = 'button';
    button.disabled = true;
    button.dataset.readingCode = card.id;
    button.setAttribute('aria-pressed', 'false');
    choices.append(button);
  }
  const output = element('p', '目录尚未接通');
  output.dataset.readingOutput = '';
  output.setAttribute('aria-live', 'polite');
  section.append(choices, output);
  return section;
}

export function presentPaper(container, paper) {
  const header = element('header', '', 'paper-head');
  header.append(element('h1', paper.title), element('p', paper.subtitle),
    element('small', paper.caption));
  const content = paper.sections.map(renderSection);
  if (paper.readingCards.length) content.push(readingControls(paper.readingCards));
  const lines = footerLines(paper.colophon);
  const footer = lines.length ? element('details', '', 'paper-section') : null;
  if (footer) {
    const items = element('ul');
    for (const line of lines) items.append(element('li', line));
    footer.append(element('summary', '刊物附记'), items);
    content.push(footer);
  }
  container.replaceChildren(header, ...content);
}

export function presentIssue(container, error) {
  const header = element('header', '', 'paper-head');
  header.append(element('h1', '出版组件未启动'), element('p', error));
  container.replaceChildren(header);
}
