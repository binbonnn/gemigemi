/* =====================================================================
   Game Hub — penjalankan uji Node untuk js/data/refleks-core.js
   Memakai runTests() bawaan modul; tanpa DOM, Firebase, atau jaringan.
   ===================================================================== */
'use strict';

var API = require('../js/data/refleks-core.js');
var hasil = API.runTests();
process.exit(hasil.failed ? 1 : 0);
