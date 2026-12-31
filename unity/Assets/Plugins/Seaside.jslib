// 유니티가 페이지의 규칙과 이야기하는 세 마디
mergeInto(LibraryManager.library, {
  SeasideReady: function () { window.SEASIDE.ready(); },
  SeasideTick: function (p, n, ms) { window.SEASIDE.tick(HEAPF32.subarray(p >> 2, (p >> 2) + n), ms); },
  SeasideTake: function () { var s = window.SEASIDE.take(), n = lengthBytesUTF8(s) + 1, q = _malloc(n); stringToUTF8(s, q, n); return q; },
});
