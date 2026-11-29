/* Runner Node untuk GH.susunCore.runTests(). */
'use strict';

var core = require('../js/data/susun-core.js');
var result = core.runTests();
console.log('');
console.log('Ringkasan akhir: ' + result.passed + ' lulus, ' + result.failed + ' gagal, ' + result.total + ' kasus.');
process.exit(result.failed ? 1 : 0);
