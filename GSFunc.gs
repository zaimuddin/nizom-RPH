/**
 * Convert a Google Sheets range into a Markdown table.
 *
 * @param {Range} rng - A 2D range where the first row is the header.
 * @return {string} Markdown formatted table.
 * @customfunction
 */
function TO_MARKDOWN(rng) {
  if (!rng || !rng.length || rng.length < 2) {
    return '⚠️ Range must contain at least a header row and one data row.';
  }

  const escapeMarkdown = (nilai) => {
    if (nilai === null || nilai === undefined) return '';
    return String(nilai)
      .replace(/\|/g, '\\|')
      .replace(/\r?\n/g, '<br>');
  };

  const data = rng.map(baris =>
    baris.map(sel => escapeMarkdown(sel))
  );

  const header = data[0];
  const rows = data.slice(1);

  const headerLine = `| ${header.join(' | ')} |`;
  const separatorLine = `| ${header.map(() => '---').join(' | ')} |`;

  const bodyLines = rows.map(baris =>
    `| ${baris.join(' | ')} |`
  );

  return [headerLine, separatorLine, ...bodyLines].join('\n');
}
