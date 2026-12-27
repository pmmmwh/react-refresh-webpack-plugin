const shiftSourceMap = require('../../../loader/utils/shiftSourceMap');

describe('shiftSourceMap', () => {
  const sourceMap = {
    version: 3,
    sources: ['index.js'],
    sourcesContent: ['"mappings":"x"\n'],
    names: [],
    mappings: 'AAAA;AACA',
  };

  it('should shift an object source map without changing the input', () => {
    const input = { ...sourceMap };

    expect(shiftSourceMap(input, 3)).toStrictEqual({ ...sourceMap, mappings: ';;;AAAA;AACA' });
    expect(input).toStrictEqual(sourceMap);
  });

  it('should shift a string source map and keep it a string', () => {
    const shifted = shiftSourceMap(JSON.stringify(sourceMap), 2);

    expect(typeof shifted).toBe('string');
    expect(JSON.parse(shifted)).toStrictEqual({ ...sourceMap, mappings: ';;AAAA;AACA' });
  });

  it('should shift a formatted string source map', () => {
    const shifted = shiftSourceMap(JSON.stringify(sourceMap, null, 2), 1);

    expect(JSON.parse(shifted)).toStrictEqual({ ...sourceMap, mappings: ';AAAA;AACA' });
  });

  it('should shift a source map with an empty source root', () => {
    const input = { ...sourceMap, sourceRoot: '' };

    expect(shiftSourceMap(input, 1).mappings).toBe(';AAAA;AACA');
    expect(JSON.parse(shiftSourceMap(JSON.stringify(input), 1)).mappings).toBe(';AAAA;AACA');
  });

  it('should not shift a source map with a source root', () => {
    const input = { ...sourceMap, sourceRoot: 'src' };

    expect(shiftSourceMap(input, 1)).toBeUndefined();
    expect(shiftSourceMap(JSON.stringify(input), 1)).toBeUndefined();
  });

  it('should not shift an index source map', () => {
    const input = {
      version: 3,
      sections: [{ offset: { line: 0, column: 0 }, map: sourceMap }],
    };

    expect(shiftSourceMap(input, 1)).toBeUndefined();
    expect(shiftSourceMap(JSON.stringify(input), 1)).toBeUndefined();
  });

  it('should not shift a source map without mappings', () => {
    const input = { version: 3, sources: [], names: [] };

    expect(shiftSourceMap(input, 1)).toBeUndefined();
    expect(shiftSourceMap(JSON.stringify(input), 1)).toBeUndefined();
  });
});
