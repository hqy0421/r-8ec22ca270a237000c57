export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'value') node.value = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key === 'onClick') node.addEventListener('click', value);
    else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, value);
  }
  node.append(...children.flat(Infinity).filter(child => child != null));
  return node;
}

export function button(text, action, properties = {}) {
  return el('button', { type: 'button', onClick: action, ...properties }, text);
}

export function panel(title, ...body) {
  return el('section', { class: 'panel' }, el('h2', {}, title), body);
}

export function paragraph(text, id) {
  return el('p', { class: 'muted', id }, text);
}

export function stat(label, value, id) {
  return el('div', { class: 'stat' },
    el('dt', {}, label),
    el('dd', { id }, String(value)));
}

export function notice(text, type = 'info', id) {
  return el('p', { class: `notice notice-${type}`, id }, text);
}

export function list(items, className) {
  return el('ul', { class: className }, items.map(item => el('li', {}, item)));
}

export function options(members, selected) {
  return members.map(member => el('option', { value: member.id, selected: member.id === selected }, member.label));
}

export function wrappedField(title, input, hint = '') {
  const children = [el('span', { class: 'field-title' }, title), input];
  if (hint) children.push(el('small', {}, hint));
  return el('label', { class: 'field' }, children);
}

export function selectField(id, title, members, selected, hint = '') {
  const input = el('select', { id, name: id }, options(members, selected));
  return wrappedField(title, input, hint);
}

export function numberField(id, title, value, min, max, hint = '') {
  const input = el('input', { id, name: id, type: 'number', value, min, max, step: 1, required: true });
  return wrappedField(title, input, hint);
}

export function dataTable(columns, rows, attributes = {}) {
  const caption = attributes.caption;
  const id = attributes.id;
  const table = el('table', { id },
    caption ? el('caption', { class: 'sr-only' }, caption) : null,
    el('thead', {}, el('tr', {}, columns.map(column => el('th', { scope: 'col' }, column)))),
    el('tbody', {}, rows.map(row => el('tr', {}, row.map(cell => el('td', {}, cell))))));
  return el('div', { class: 'table-scroll' }, table);
}

export function observations(items, className = 'details-list') {
  return el('dl', { class: className }, items.map(([term, definition]) => el('div', {},
    el('dt', {}, term), el('dd', {}, definition ?? '—'))));
}

export function createTabs(items, initial, onSelect) {
  const nav = el('nav', { class: 'nav', 'aria-label': '工作区' });
  let current = initial;
  const buttons = new Map();

  function activate(id) {
    current = id;
    for (const [key, node] of buttons) {
      node.toggleAttribute('aria-current', key === current);
      if (key === current) node.setAttribute('aria-current', 'page');
    }
  }

  for (const [id, label] of items) {
    const node = button(label, () => {
      activate(id);
      onSelect(id);
    }, { id: `tab-${id}` });
    buttons.set(id, node);
    nav.append(node);
  }
  activate(current);
  return nav;
}
