(function () {
  'use strict';
  var screen = document.getElementById('screen');
  var status = document.getElementById('status');
  var audio = document.getElementById('audio');
  var page, quran, azkar, chapter, resumeDialog, dismissResume, blackTrigger, refreshReader;
  var blackMode = false;
  var clockTimer;
  var readerClock = document.getElementById('reader-clock');
  var blackScreen = document.getElementById('black-screen');
  var credits = document.getElementById('credits');
  var reading = window.sakinaReading;

  var player = window.createPlayback(audio, status, saveProgress);
  var azkarCallbacks;

  function json(url, ready, failed) {
    var request = new XMLHttpRequest();
    request.open('GET', url);
    request.timeout = 12000;
    request.onload = function () {
      if (request.status === 200) {
        try { ready(JSON.parse(request.responseText)); return; } catch (error) { console.error(error); }
      }
      if (failed) failed();
      status.textContent = 'تعذر تحميل المحتوى. ارجع للقائمة وحاول مجددًا.';
    };
    request.onerror = request.ontimeout = function () {
      if (failed) failed();
      status.textContent = 'تعذر تحميل المحتوى. تأكد من الاتصال بالخادم.';
    };
    request.send();
  }

  function button(parent, label, action, className) {
    var item = document.createElement('button');
    item.type = 'button';
    item.textContent = label;
    item.onclick = action;
    if (className) item.className = className;
    parent.appendChild(item);
    return item;
  }

  function begin(name, title, subtitle) {
    window.clearTimeout(clockTimer);
    if (readerClock) readerClock.textContent = '';
    player.stop();
    player.bind(null);
    resumeDialog = null;
    refreshReader = null;
    page = name;
    credits.hidden = name !== 'home';
    screen.innerHTML = '';
    var panel = document.createElement('section');
    panel.className = name === 'home' ? 'hero' : 'panel ' + name;
    var eyebrow = document.createElement('div');
    eyebrow.className = 'eyebrow';
    eyebrow.textContent = subtitle;
    panel.appendChild(eyebrow);
    var heading = document.createElement(name === 'home' ? 'h1' : 'h2');
    heading.textContent = title;
    panel.appendChild(heading);
    screen.appendChild(panel);
    return panel;
  }

  function group(parent, className) {
    var element = document.createElement('div');
    element.className = className;
    parent.appendChild(element);
    return element;
  }

  function focus(element) { if (element) element.focus(); }

  function arabicDigits(value) {
    return String(value).replace(/[0-9]/g, function (digit) { return '٠١٢٣٤٥٦٧٨٩'[digit]; });
  }

  function hijriFormatter() {
    if (typeof Intl === 'undefined' || !Intl.DateTimeFormat) return null;
    var calendar = 'islamic-umalqura';
    try {
      var format = new Intl.DateTimeFormat('ar-SA-u-ca-' + calendar + '-nu-arab',
        {day: 'numeric', month: 'long', year: 'numeric', era: 'short'});
      return format.resolvedOptions().calendar === calendar ? format : null;
    } catch (error) { return null; }
  }

  function civilHijri(date) {
    // Tabular Hijri fallback for older browsers without Umm al-Qura support.
    var epoch = 1948440;
    var day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000) + 2440588;
    var year = Math.floor((30 * (day - epoch) + 10646) / 10631);
    var firstDay = epoch + 354 * (year - 1) + Math.floor((3 + 11 * year) / 30);
    var month = Math.min(11, Math.floor((day - firstDay) / 29.5));
    var months = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
      'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
    return arabicDigits(day - firstDay - Math.ceil(29.5 * month) + 1) + ' ' + months[month] + ' ' +
      arabicDigits(year) + ' هـ';
  }

  function homeCalendar(panel) {
    var calendar = group(panel, 'home-calendar');
    var dates = group(calendar, 'home-dates');
    var weekday = group(dates, 'calendar-weekday');
    var hijri = group(dates, 'calendar-hijri');
    var gregorian = group(dates, 'calendar-gregorian');
    var days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    var months = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران',
      'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
    var formatter = hijriFormatter();
    hijri.title = formatter ? 'تقويم أم القرى' : 'التقويم الهجري الحسابي';
    var lastDay;

    showClock(calendar, function (now) {
      var day = now.toDateString();
      if (day !== lastDay) {
        weekday.textContent = days[now.getDay()];
        hijri.textContent = formatter ? formatter.format(now) : civilHijri(now);
        gregorian.textContent = arabicDigits(now.getDate()) + ' ' + months[now.getMonth()] + ' ' +
          arabicDigits(now.getFullYear()) + ' م';
        lastDay = day;
      }
    });
  }

  function showClock(parent, updateDate) {
    var clock = group(parent, 'home-clock');
    clock.setAttribute('dir', 'ltr');
    var digits = document.createElement('span');
    var period = document.createElement('span');
    period.className = 'clock-period';
    clock.appendChild(digits);
    clock.appendChild(period);
    function update() {
      var now = new Date();
      if (updateDate) updateDate(now);
      var hours = now.getHours();
      var hour = hours % 12 || 12;
      var minute = ('0' + now.getMinutes()).slice(-2);
      digits.textContent = arabicDigits(hour + ':' + minute);
      period.textContent = hours < 12 ? ' ص' : ' م';
      clockTimer = window.setTimeout(update, 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()));
    }

    update();
  }

  function home(previous) {
    var panel = begin('home', 'سكينة TV', 'بسم الله الرحمن الرحيم');
    var description = document.createElement('p');
    description.textContent = 'اقرأ القرآن واستمع إلى تلاوته، واجعل للذكر وقتًا كل يوم.';
    panel.appendChild(description);
    var intro = document.createElement('div');
    intro.className = 'hero-intro';
    while (panel.firstChild) intro.appendChild(panel.firstChild);
    panel.appendChild(intro);
    homeCalendar(panel);
    var cards = group(screen, 'cards');
    var mushaf = '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M12 6c-3-2-6-2-10-1v13c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Zm0 0v13M5 9h4m-4 4h4m6-4h4m-4 4h4"/></svg>';
    var sun = '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">' +
      '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>';
    var moon = '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor">' +
      '<path d="M21 15.3A9.2 9.2 0 0 1 8.7 3a9.5 9.5 0 1 0 12.3 12.3Z"/></svg>';
    var options = [
      ['quran', mushaf, 'القرآن الكريم', '١١٤ سورة · تلاوة العفاسي', surahs],
      ['morning', sun, 'أذكار الصباح', 'قراءة واستماع', function () { openAzkar('morning'); }],
      ['evening', moon, 'أذكار المساء', 'قراءة واستماع', function () { openAzkar('evening'); }]
    ];
    var selected;
    options.forEach(function (option) {
      var card = button(cards, '', option[4]);
      card.innerHTML = '<span class="icon">' + option[1] + '</span><strong>' + option[2] +
        '</strong><small>' + option[3] + '</small>';
      if (option[0] === previous) selected = card;
    });
    focus(selected || cards.firstChild);
  }

  function loadQuran(ready) {
    if (quran) ready();
    else json('quran.json', function (data) { quran = data.data.surahs; ready(); });
  }

  function surahs() {
    var panel = begin('quran', 'فهرس السور', 'القرآن الكريم');
    var back = button(panel, 'القائمة الرئيسية', function () { home('quran'); });
    var list = group(panel, 'listing surahs');
    focus(back);
    function render() {
      if (page !== 'quran' || !list.parentNode || !screen.contains(list)) return;
      var selected;
      quran.forEach(function (surah) {
        var item = button(list, surah.number + '. ' + surah.name, function () { reader(surah); });
        if (chapter === surah) selected = item;
      });
      if (document.activeElement === back) focus(selected || list.firstChild);
      status.textContent = '';
    }
    if (!quran) status.textContent = 'جارٍ تحميل المصحف…';
    loadQuran(render);
  }

  function reader(surah, saved) {
    var panel = begin('reader', surah.name, 'تلاوة مشاري راشد العفاسي');
    if (readerClock) showClock(readerClock);
    chapter = surah;
    var controls = group(panel, 'controls');
    var listen = button(controls, 'إعادة السورة من البداية', function () {
      if (player.current()) player.toggle();
      else play(0);
    }, 'primary');
    player.bind(listen);
    button(controls, 'فهرس السور', surahs);
    button(controls, 'القائمة الرئيسية', function () { home('quran'); });
    var black = button(controls, 'الوضع الصوتي فقط', function () { setBlack(true, black); });
    volumeControls(controls);

    var list = group(panel, 'listing');
    var first = reading.firstLine(surah, reading.bismillah(quran));
    var opening;
    if (first.opening) {
      opening = group(list, 'bismillah');
      opening.textContent = first.opening;
    }
    var verses = [];
    var active;

    function highlight(row) {
      if (active) active.classList.remove('active');
      if (opening) opening.classList.toggle('active', row === verses[0]);
      active = row;
      active.classList.add('active');
      if (list.contains(document.activeElement)) focus(active);
      if (!blackMode) reveal(active);
    }

    function reveal(row) {
      var bounds = row.getBoundingClientRect();
      var viewport = list.getBoundingClientRect();
      if (bounds.top < viewport.top || bounds.bottom > viewport.bottom) {
        list.scrollTop += bounds.top - viewport.top - 8;
      }
    }

    var recording = window.sakinaRecitation[surah.number - 1];
    var starts = recording[1];

    function play(index, position) {
      var offset = starts[index];
      var end = index + 1 < starts.length ? starts[index + 1] : recording[2];
      var seconds = Math.min(position || 0, Math.max(0, (end - offset) / 1000 - 0.25));
      var track = {
        url: recording[0],
        artist: 'مشاري راشد العفاسي',
        surah: surah,
        position: offset / 1000 + seconds,
        end: function () { status.textContent = 'انتهت السورة'; },
        sync: function () {
          if (audio.seeking || audio.readyState < 1 || track.position) return;
          var time = audio.currentTime * 1000;
          var low = 0, high = starts.length - 1;
          while (low < high) {
            var mid = Math.ceil((low + high) / 2);
            if (starts[mid] <= time) low = mid;
            else high = mid - 1;
          }
          if (low !== track.index) {
            selectVerse(low);
            player.refreshSession();
            saveProgress(track);
          }
        }
      };
      function selectVerse(selected) {
        track.index = selected;
        track.offset = starts[selected] / 1000;
        track.title = surah.name + ' · الآية ' + (selected + 1);
        track.previous = selected > 0 ? function () { play(selected - 1); } : null;
        track.next = selected + 1 < starts.length ? function () { play(selected + 1); } : null;
        highlight(verses[selected]);
      }
      selectVerse(index);
      player.start(track);
      saveProgress(track);
    }

    surah.ayahs.forEach(function (verse, index) {
      var text = index === 0 ? first.text : verse.text;
      var row = button(list, text + '  ﴿' + verse.numberInSurah + '﴾', function () { play(index); },
        index === 0 && surah.number === 1 ? 'verse bismillah' : 'verse');
      verses.push(row);
    });

    focus(listen);
    if (saved && saved.ayah <= verses.length) play(saved.ayah - 1, saved.seconds);
    else play(0);
    refreshReader = function () { if (active) reveal(active); };
  }

  function volumeControls(controls) {
    button(controls, 'خفض الصوت', function () { player.volume(-0.1); });
    button(controls, 'رفع الصوت', function () { player.volume(0.1); });
  }

  function setBlack(enabled, trigger) {
    blackMode = enabled;
    document.body.classList.toggle('audio-only', enabled);
    if (enabled) {
      blackTrigger = trigger;
      blackScreen.hidden = false;
      focus(blackScreen);
    } else {
      blackScreen.hidden = true;
      focus(blackTrigger);
      if (refreshReader) refreshReader();
    }
  }

  function saveProgress(track) {
    if (!track || !track.surah) return;
    var position = track.position || (audio.readyState > 0 && !audio.ended ? audio.currentTime : 0);
    var relative = position - track.offset;
    reading.save(track.surah, track.index, isFinite(relative) ? Math.max(0, relative) : 0);
  }

  function saveCurrent() { saveProgress(player.current()); }

  function offerResume() {
    var saved = reading.read();
    if (!saved) return;
    var homePanel = screen.firstChild;
    loadQuran(function () {
      if (page !== 'home' || screen.firstChild !== homePanel) return;
      var surah = quran[saved.surah - 1];
      if (!surah || saved.ayah > surah.ayahs.length) return;
      var previous = document.activeElement;
      resumeDialog = group(screen, 'resume-overlay');
      var box = group(resumeDialog, 'panel resume-dialog');
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-labelledby', 'resume-title');
      var close = button(box, '×', function () { dismissResume(); }, 'resume-close');
      close.setAttribute('aria-label', 'إغلاق رسالة الاستئناف');
      var title = document.createElement('h2');
      title.id = 'resume-title';
      title.textContent = 'آخر موضع للتلاوة';
      box.appendChild(title);
      var info = group(box, 'eyebrow');
      info.textContent = surah.name + ' · الآية ' + saved.ayah;
      var controls = group(box, 'controls');
      focus(button(controls, 'متابعة من حيث توقفت', function () { reader(surah, saved); }, 'primary'));
      button(controls, 'إعادة السورة من البداية', function () { reader(surah); });
      dismissResume = function () {
        screen.removeChild(resumeDialog);
        resumeDialog = null;
        focus(previous);
      };
    });
  }

  function loadAzkar(ready) {
    if (azkar) { ready(); return; }
    if (azkarCallbacks) { azkarCallbacks.push(ready); return; }
    azkarCallbacks = [ready];
    json('azkar.json', function (data) {
      azkar = data[Object.keys(data)[0]];
      var callbacks = azkarCallbacks;
      azkarCallbacks = null;
      callbacks.forEach(function (callback) { callback(); });
    }, function () { azkarCallbacks = null; });
  }

  function withAzkar(name, title, ready) {
    if (azkar) { ready(); return; }
    var panel = begin(name, title, 'حصن المسلم');
    focus(button(panel, 'القائمة الرئيسية', function () { home(name); }));
    status.textContent = 'جارٍ تحميل الأذكار…';
    loadAzkar(function () { if (screen.contains(panel)) ready(); });
  }

  function azkarTrack(entry, title) {
    return {
      url: entry.AUDIO.replace(/^http:/, 'https:'),
      title: title,
      artist: 'حصن المسلم'
    };
  }

  function openAzkar(name) {
    var morning = name === 'morning';
    var title = morning ? 'أذكار الصباح' : 'أذكار المساء';
    withAzkar(name, title, function () {
      var entries = azkar.filter(function (entry) {
        return morning ? entry.ID !== 97 : [93, 94, 95].indexOf(entry.ID) === -1;
      });
      var panel = begin(name, title, 'حصن المسلم');
      var progress = group(panel, 'eyebrow');
      var phrase = group(panel, 'dhikr');
      var controls = group(panel, 'controls');
      focus(button(controls, 'القائمة الرئيسية', function () { home(name); }));

      function start(index, repetition) {
        var entry = entries[index];
        var goal = entry.ID === 83 ? 7 : entry.REPEAT;
        progress.textContent = (index + 1) + ' / ' + entries.length +
          ' · التلاوة ' + repetition + ' / ' + goal;
        if (phrase.textContent !== entry.ARABIC_TEXT) {
          phrase.textContent = entry.ARABIC_TEXT;
          phrase.scrollTop = 0;
        }
        var excerpt = entry.ARABIC_TEXT.replace(/^[\s(﴿]+/, '').replace(/\s+/g, ' ');
        var track = azkarTrack(entry, excerpt.length > 84 ? excerpt.slice(0, 81) + '…' : excerpt);
        track.artist = title + ' · حصن المسلم';
        track.failureHelp = 'ارجع إلى القائمة الرئيسية وافتح الأذكار مرة أخرى.';
        track.end = function () {
          if (repetition < goal) start(index, repetition + 1);
          else if (index + 1 < entries.length) start(index + 1, 1);
          else {
            phrase.classList.remove('active');
            status.textContent = 'انتهت قائمة الأذكار';
          }
        };
        phrase.classList.add('active');
        player.start(track);
      }
      start(0, 1);
    });
  }

  document.addEventListener('keydown', function (event) {
    var key = event.keyCode || {ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Escape: 27}[event.key];
    var back = [8, 27, 166, 461, 10009].indexOf(key) !== -1 || event.key === 'BrowserBack' || event.key === 'GoBack';
    if (blackMode) {
      if (back || key === 13 || event.key === 'Enter') {
        event.preventDefault();
        if (!event.repeat) setBlack(false);
      }
      return;
    }
    if (resumeDialog && back) {
      event.preventDefault();
      dismissResume();
      return;
    }
    if (resumeDialog && key === 9) {
      var choices = resumeDialog.querySelectorAll('button');
      event.preventDefault();
      var currentChoice = Array.prototype.indexOf.call(choices, document.activeElement);
      var step = event.shiftKey ? -1 : 1;
      focus(choices[(currentChoice + step + choices.length) % choices.length]);
      return;
    }
    if (page !== 'home' && back) {
      event.preventDefault();
      if (page === 'reader') surahs();
      else home(page);
      return;
    }
    if (!(key >= 37 && key <= 40)) return;
    event.preventDefault();
    var active = document.activeElement;
    var buttons = (resumeDialog || screen).querySelectorAll('button:not([disabled])');
    if (active.tagName !== 'BUTTON') { focus(buttons[0]); return; }
    var origin = active.getBoundingClientRect();
    var best, bestScore = Infinity;
    Array.prototype.forEach.call(buttons, function (item) {
      if (item === active) return;
      var rect = item.getBoundingClientRect();
      var dx = (rect.left + rect.right - origin.left - origin.right) / 2;
      var dy = (rect.top + rect.bottom - origin.top - origin.bottom) / 2;
      var distance = [ -dx, -dy, dx, dy ][key - 37];
      var cross = Math.abs(key % 2 ? dy : dx);
      if (distance < 4 || cross > distance * 2) return;
      var score = distance + cross * 3;
      if (score < bestScore) { best = item; bestScore = score; }
    });
    focus(best);
  });
  blackScreen.onclick = function () { setBlack(false); };
  audio.addEventListener('timeupdate', function () {
    var track = player.current();
    if (track && track.sync) track.sync();
  });
  window.setInterval(function () { if (!audio.paused) saveCurrent(); }, 5000);
  document.addEventListener('visibilitychange', function () { if (document.hidden) saveCurrent(); });
  window.addEventListener('pagehide', saveCurrent);
  home();
  offerResume();
  loadAzkar(function () {});
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* The site works without it. */ });
  }
}());
