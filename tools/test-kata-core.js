/* Runner Node untuk GH.kataCore.runTests(). */
'use strict';

var core = require('../js/data/kata-core.js');
var result = core.runTests();
console.log('');
console.log('Ringkasan: ' + result.passed + ' lulus, ' + result.failed + ' gagal, ' + result.total + ' kasus.');
process.exit(result.failed ? 1 : 0);
