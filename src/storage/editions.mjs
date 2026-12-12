const storageName = 'module-init-lab/edition-register/v1';

function validText(value) {
  return typeof value === 'string' && value.length <= 1000;
}

function validEdition(edition) {
  if (edition?.schema !== 'module-init-lab/edition' || edition.version !== 1) return false;
  const content = edition.edition;
  if (!content || !validText(content.title) || !validText(content.subject) || !validText(content.period)) return false;
  if (!validText(edition.source?.run) || !Number.isFinite(edition.budget?.elapsed)) return false;
  if (!Array.isArray(edition.sections) || !Array.isArray(edition.notes)) return false;
  return edition.sections.every(section =>
    section && validText(section.title) && validText(section.id) && Array.isArray(section.rows) &&
    section.rows.every(row => row && validText(row.title)));
}

function normalizeRegisters(records) {
  const unique = new Set();
  const accepted = [];
  for (const record of records.slice(0, 18)) {
    if (!validEdition(record?.edition) || !validText(record.reference) || !validText(record.issuedAt)) continue;
    if (record.reference !== record.edition.source.run || unique.has(record.reference)) continue;
    const issued = new Date(record.issuedAt);
    if (!Number.isFinite(issued.getTime())) continue;
    unique.add(record.reference);
    accepted.push({
      reference: record.reference,
      issuedAt: issued.toISOString(),
      protected: record.protected === true,
      edition: record.edition,
    });
  }
  return accepted;
}

export function readRegister(storage = localStorage) {
  try {
    const value = storage.getItem(storageName);
    if (!value) return { register: [], issue: '' };
    const body = JSON.parse(value);
    if (body?.version !== 1 || !Array.isArray(body.records)) throw new Error('签发台账格式无效');
    return { register: normalizeRegisters(body.records), issue: '' };
  } catch (error) {
    return { register: [], issue: String(error.message ?? error) };
  }
}

export function writeRegister(register, storage = localStorage) {
  try {
    storage.setItem(storageName, JSON.stringify({ version: 1, records: register }));
    return '';
  } catch (error) {
    return String(error.message ?? error);
  }
}
