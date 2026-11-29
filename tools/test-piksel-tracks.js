/* Runner Node untuk uji geometri 10 sirkuit Piksel Prix. */
'use strict';

var tracks = require('../js/data/piksel-tracks.js');

console.log('Piksel Prix — uji 10 sirkuit');
tracks.semua().forEach(function (t, i) {
    console.log('  ' + (i + 1) + '. ' + t.nama + ' — ' + Math.round(t.panjang) + ' px, ' +
        t.gerbangS.length + ' gerbang, kesulitan ' + t.kesulitan);
});

var hasil = tracks.runTests();
if (hasil.failed) process.exitCode = 1;
