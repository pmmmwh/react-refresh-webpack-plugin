const { SourceMapConsumer } = require('source-map');
const validate = require('sourcemap-validator');
const getIdentitySourceMap = require('../../../loader/utils/getIdentitySourceMap');

describe('getIdentitySourceMap', () => {
  it('should generate valid source map with source equality', async () => {
    const source = "module.exports = 'Test'";
    const path = 'index.js';

    const identityMap = getIdentitySourceMap(source, path);
    expect(() => {
      validate(source, JSON.stringify(identityMap));
    }).not.toThrow();

    const sourceMapConsumer = await new SourceMapConsumer(identityMap);
    expect(sourceMapConsumer.sourceContentFor(path)).toBe(source);
  });

  it.each([
    ['', ''],
    ['a', 'AAAA'],
    ['a\n', 'AAAA'],
    ['a\nb', 'AAAA;AACA'],
    ['a\n\nb\n', 'AAAA;AACA;AACA'],
  ])('should map every line of %j that holds code', (source, mappings) => {
    expect(getIdentitySourceMap(source, 'index.js')).toStrictEqual({
      version: 3,
      sources: ['index.js'],
      names: [],
      mappings,
      sourcesContent: [source],
    });
  });
});
