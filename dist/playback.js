/* One audio element is shared by Quran, azkar and tasbih. */
(function () {
  'use strict';

  window.createPlayback = function (audio, status, save) {
    var track, control, idleLabel, failed, revision = 0;
    var session = navigator.mediaSession;
    var player = {
      bind: function (button) {
        control = button;
        idleLabel = button && button.textContent;
        update();
      },
      current: function () { return track; },
      stop: stop,
      start: start,
      toggle: toggle,
      refreshSession: metadata,
      volume: volume
    };

    function update(label) {
      if (control) control.textContent = label || (track ? (audio.paused ? 'تشغيل / استئناف' : 'إيقاف مؤقت') : idleLabel);
      if (session) session.playbackState = !track ? 'none' : audio.paused ? 'paused' : 'playing';
    }

    function action(name, handler) {
      if (session) {
        try { session.setActionHandler(name, handler || null); } catch (error) { /* Optional on TV. */ }
      }
    }

    function metadata() {
      if (!session) return;
      if (typeof window.MediaMetadata === 'function') {
        session.metadata = track ? new window.MediaMetadata({
          title: track.title, artist: track.artist, album: 'سكينة TV'
        }) : null;
      }
      action('play', track && resume);
      action('pause', track && pause);
      action('nexttrack', track && track.next);
      action('previoustrack', track && track.previous);
    }

    function stop() {
      if (track) save(track);
      revision++;
      track = null;
      failed = false;
      if (audio.hasAttribute('src')) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
      status.textContent = '';
      metadata();
      update();
    }

    function start(next) {
      if (track) save(track);
      revision++;
      track = next;
      failed = false;
      // Keeping the same source for repetitions also avoids re-buffering.
      if (audio.getAttribute('src') === next.url && !audio.error && audio.readyState > 0) {
        audio.currentTime = next.position || 0;
        next.position = 0;
      } else {
        audio.src = next.url;
      }
      metadata();
      resume();
    }

    function report(error) {
      failed = true;
      status.textContent = error && error.name === 'NotAllowedError'
        ? 'المتصفح يحتاج إلى ضغط زر التشغيل للسماح بالصوت.'
        : 'تعذر تشغيل الصوت. تحقق من الاتصال ثم أعد المحاولة.';
      if (track && track.failureHelp) {
        status.textContent = 'تعذر تشغيل الصوت. ' + track.failureHelp;
      }
      update(error && error.name === 'NotAllowedError' ? 'تشغيل الصوت' : 'إعادة محاولة الصوت');
    }

    function resume() {
      if (!track) return;
      if (failed && audio.error) audio.load();
      failed = false;
      var attempt = ++revision;
      status.textContent = 'جارٍ تحميل الصوت…';
      update();
      try {
        var result = audio.play();
        update();
        if (result && result.catch) result.catch(function (error) {
          if (attempt === revision && error.name !== 'AbortError') report(error);
        });
      } catch (error) { report(error); }
    }

    function pause() {
      revision++;
      audio.pause();
      if (track) save(track);
      status.textContent = 'متوقف مؤقتًا';
      update();
    }

    function toggle() {
      if (!track) return;
      if (audio.paused || failed) resume();
      else pause();
    }

    function volume(delta) {
      var before = audio.volume;
      var desired = Math.max(0, Math.min(1, before + delta));
      try { audio.volume = desired; } catch (error) { /* System volume on some devices. */ }
      status.textContent = Math.abs(audio.volume - desired) < 0.01
        ? 'مستوى الصوت ' + Math.round(audio.volume * 100) + '٪'
        : 'استخدم أزرار الصوت في الجهاز.';
    }

    audio.onloadedmetadata = function () {
      if (!track || !track.position) return;
      var position = track.position;
      track.position = 0;
      if (isFinite(audio.duration) && position < audio.duration) {
        try { audio.currentTime = position; } catch (error) { /* Unsupported seeking. */ }
      }
    };
    audio.onplaying = function () {
      if (!track || audio.paused) return;
      failed = false;
      status.textContent = 'جارٍ الاستماع';
      update();
    };
    audio.onpause = function () {
      if (!track || !audio.paused || audio.ended || failed) return;
      save(track);
      status.textContent = 'متوقف مؤقتًا';
      update();
    };
    audio.onended = function () {
      if (!track || !audio.ended) return;
      var ended = track;
      if (ended.end) ended.end();
      if (track === ended) {
        var message = status.textContent;
        stop();
        status.textContent = message;
      }
    };
    audio.onerror = function () { if (track && audio.error) report(); };
    return player;
  };
}());
