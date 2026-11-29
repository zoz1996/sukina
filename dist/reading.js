(function () {
  'use strict';
  var key = 'sakina-tv:quran-progress:v1';
  var latest;
  try { latest = JSON.parse(localStorage.getItem(key)); } catch (error) { /* Storage is optional. */ }

  window.sakinaReading = {
    bismillah: function (surahs) { return surahs[0].ayahs[0].text.replace(/^\uFEFF/, ''); },
    firstLine: function (surah, bismillah) {
      var text = surah.ayahs[0].text;
      if (surah.number === 1 || surah.number === 9) return {text: text};
      // At-Tin and Al-Qadr carry shadda on the first letter in this edition.
      var joined = bismillah.replace(/^بِ/, 'بِّ');
      var prefix = text.indexOf(bismillah + ' ') === 0 ? bismillah : joined;
      return text.indexOf(prefix + ' ') === 0
        ? {opening: prefix, text: text.slice(prefix.length + 1)}
        : {opening: bismillah, text: text};
    },
    read: function () {
      if (latest && latest.surah >= 1 && latest.surah <= 114 && latest.surah % 1 === 0 &&
          latest.ayah >= 1 && latest.ayah % 1 === 0 && typeof latest.seconds === 'number' &&
          isFinite(latest.seconds) && latest.seconds >= 0) return latest;
      return null;
    },
    save: function (surah, index, seconds) {
      latest = {surah: surah.number, name: surah.name, ayah: index + 1, seconds: seconds};
      try { localStorage.setItem(key, JSON.stringify(latest)); } catch (error) { /* Private browsing or storage full. */ }
    }
  };
}());
