/**
 * Shifts a source map down by a number of lines prepended to its code, without decoding it.
 * Every prepended line is one empty line of mappings, so only `;` are added in front.
 * A JSON string stays a string: the `"mappings":"` pattern only matches a key,
 * as quotes inside a JSON string value are escaped.
 * @param {string | import('source-map').RawSourceMap} sourceMap The source map to shift.
 * @param {number} lineCount The number of prepended lines.
 * @returns {string | import('source-map').RawSourceMap | undefined} The shifted source map,
 * or `undefined` when it uses `sourceRoot` or `sections` and has to be rebuilt instead.
 */
function shiftSourceMap(sourceMap, lineCount) {
  const shift = ';'.repeat(lineCount);

  if (typeof sourceMap === 'string') {
    if (sourceMap.includes('"sections"') || /"sourceRoot"\s*:\s*"[^"]/.test(sourceMap)) {
      return undefined;
    }

    const mappingsKey = /"mappings"\s*:\s*"/g;
    const match = mappingsKey.exec(sourceMap);
    if (!match || mappingsKey.exec(sourceMap)) return undefined;

    const index = match.index + match[0].length;
    return sourceMap.slice(0, index) + shift + sourceMap.slice(index);
  }

  if (typeof sourceMap.mappings !== 'string' || sourceMap.sourceRoot || sourceMap.sections) {
    return undefined;
  }

  return { ...sourceMap, mappings: shift + sourceMap.mappings };
}

module.exports = shiftSourceMap;
