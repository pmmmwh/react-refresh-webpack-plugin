/**
 * Generates an identity source map from a source file.
 * @param {string} source The content of the source file.
 * @param {string} resourcePath The name of the source file.
 * @returns {import('source-map').RawSourceMap} The identity source map.
 */
function getIdentitySourceMap(source, resourcePath) {
  // Each line maps its first column to the same line of the source:
  // `AAAA` for the first one, then `AACA` (one original line further) for every other.
  // The empty line after a final newline holds no code, so it gets no mapping.
  let lineCount = source.length === 0 || source.endsWith('\n') ? 0 : 1;
  for (let i = source.indexOf('\n'); i !== -1; i = source.indexOf('\n', i + 1)) {
    lineCount++;
  }

  return {
    version: 3,
    sources: [resourcePath],
    names: [],
    mappings: lineCount === 0 ? '' : 'AAAA' + ';AACA'.repeat(lineCount - 1),
    sourcesContent: [source],
  };
}

module.exports = getIdentitySourceMap;
