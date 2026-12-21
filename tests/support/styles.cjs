// Unit tests render components on the server, where a stylesheet import means nothing. Next bundles
// the CSS for the site; here each import is an empty module.
require.extensions['.css'] = () => {}
