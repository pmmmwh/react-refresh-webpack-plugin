// This is a patch for mozilla/source-map#349 -
// internally, it uses the existence of the `fetch` global to toggle browser behaviours.
// That check, however, will break when `fetch` polyfills are used for SSR setups.
// We "reset" the polyfill here to ensure it won't interfere with source-map generation.
const originalFetch = global.fetch;
delete global.fetch;

const { validate: validateOptions } = require('schema-utils');
const { SourceMapConsumer, SourceNode } = require('source-map');
const {
  getIdentitySourceMap,
  getModuleSystem,
  getRefreshModuleRuntime,
  normalizeOptions,
  shiftSourceMap,
  webpackGlobal,
} = require('./utils');
const schema = require('./options.json');

/**
 * @typedef {Object} RefreshRuntimes
 * @property {Record<'cjs' | 'esm', string>} setup Code put before each module.
 * @property {Record<'cjs' | 'esm', number>} setupLineCount Lines of `setup` plus its separator.
 * @property {Map<string, string>} modules Code put after each module, by module system and `const`.
 */

/**
 * The runtimes depend only on the module system and options,
 * so they are built once per webpack `Template` instead of once per module.
 * @type {WeakMap<object, RefreshRuntimes>}
 */
const runtimeCache = new WeakMap();

/**
 * @param {string} code The code to count lines in.
 * @returns {number} The number of line breaks in the code.
 */
function countLineBreaks(code) {
  let count = 0;
  for (let i = code.indexOf('\n'); i !== -1; i = code.indexOf('\n', i + 1)) {
    count++;
  }
  return count;
}

const RefreshRuntimePath = require
  .resolve('react-refresh')
  .replace(/\\/g, '/')
  .replace(/'/g, "\\'");

/**
 * A simple Webpack loader to inject react-refresh HMR code into modules.
 *
 * [Reference for Loader API](https://webpack.js.org/api/loaders/)
 * @this {import('webpack').LoaderContext<import('./types').ReactRefreshLoaderOptions>}
 * @param {string} source The original module source code.
 * @param {import('source-map').RawSourceMap} [inputSourceMap] The source map of the module.
 * @param {*} [meta] The loader metadata passed in.
 * @returns {void}
 */
function ReactRefreshLoader(source, inputSourceMap, meta) {
  let options = this.getOptions();
  validateOptions(schema, options, {
    baseDataPath: 'options',
    name: 'React Refresh Loader',
  });

  options = normalizeOptions(options);

  const callback = this.async();

  const { ModuleFilenameHelpers, Template } = this._compiler.webpack || require('webpack');

  let runtimes = runtimeCache.get(Template);
  if (!runtimes) {
    const setup = {
      cjs: Template.asString(
        `${webpackGlobal}.$Refresh$.runtime = require('${RefreshRuntimePath}');`
      ),
      esm: Template.asString([
        `import * as __react_refresh_runtime__ from '${RefreshRuntimePath}';`,
        `${webpackGlobal}.$Refresh$.runtime = __react_refresh_runtime__;`,
      ]),
    };
    runtimes = {
      setup,
      setupLineCount: {
        cjs: countLineBreaks(setup.cjs) + 2,
        esm: countLineBreaks(setup.esm) + 2,
      },
      modules: new Map(),
    };
    runtimeCache.set(Template, runtimes);
  }

  /**
   * @this {import('webpack').LoaderContext<import('./types').ReactRefreshLoaderOptions>}
   * @param {string} source
   * @param {import('source-map').RawSourceMap} [inputSourceMap]
   * @returns {Promise<[string, import('source-map').RawSourceMap]>}
   */
  async function _loader(source, inputSourceMap) {
    /** @type {'esm' | 'cjs'} */
    const moduleSystem = await getModuleSystem.call(this, ModuleFilenameHelpers, options);

    const RefreshSetupRuntime = runtimes.setup[moduleSystem];
    const moduleRuntimeKey = `${moduleSystem}:${Boolean(options.const)}`;
    let RefreshModuleRuntime = runtimes.modules.get(moduleRuntimeKey);
    if (RefreshModuleRuntime === undefined) {
      RefreshModuleRuntime = getRefreshModuleRuntime(Template, {
        const: options.const,
        moduleSystem,
      });
      runtimes.modules.set(moduleRuntimeKey, RefreshModuleRuntime);
    }

    if (this.sourceMap) {
      const originalSourceMap = inputSourceMap || getIdentitySourceMap(source, this.resourcePath);

      const shiftedSourceMap = shiftSourceMap(
        originalSourceMap,
        runtimes.setupLineCount[moduleSystem]
      );
      if (shiftedSourceMap !== undefined) {
        return [
          RefreshSetupRuntime + '\n\n' + source + '\n\n' + RefreshModuleRuntime,
          shiftedSourceMap,
        ];
      }

      return SourceMapConsumer.with(originalSourceMap, undefined, (consumer) => {
        const node = SourceNode.fromStringWithSourceMap(source, consumer);

        node.prepend([RefreshSetupRuntime, '\n\n']);
        node.add(['\n\n', RefreshModuleRuntime]);

        const { code, map } = node.toStringWithSourceMap();
        return [code, map.toJSON()];
      });
    } else {
      return [[RefreshSetupRuntime, source, RefreshModuleRuntime].join('\n\n'), inputSourceMap];
    }
  }

  _loader.call(this, source, inputSourceMap).then(
    ([code, map]) => {
      callback(null, code, map, meta);
    },
    (error) => {
      callback(error);
    }
  );
}

module.exports = ReactRefreshLoader;

// Restore the original value of the `fetch` global, if it exists
if (originalFetch) {
  global.fetch = originalFetch;
}
