/* Runner Node untuk uji fisika murni Piksel Prix (L4.7). */
'use strict';

var core = require('../js/data/piksel-core.js');
var config = require('../js/data/piksel-config.js');

console.log('Piksel Prix — uji inti A1');
console.log('Sumber konstanta: ' + config.FISIKA.kecepatanPuncak + ' px/s puncak, ' +
    config.FISIKA.akselerasi + ' px/s² akselerasi, ' + config.FISIKA.rem + ' px/s² rem.');

var hasil = core.runTests();
if (hasil.failed) process.exitCode = 1;
