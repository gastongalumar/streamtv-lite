(function () {
  'use strict';

  var TOKEN_KEY = 'stv_lite_token';
  var USER_KEY = 'stv_lite_user';

  var state = {
    token: localStorage.getItem(TOKEN_KEY) || '',
    user: localStorage.getItem(USER_KEY) || '',
    tab: 'fav',
    query: '',
    page: 0,
    last: true,
    loading: false,
    hls: null,
    currentChannel: null,
    retries: 0,
    searchTimer: null
  };

  function $(id) { return document.getElementById(id); }

  function show(el) { el.className = el.className.replace(/\bhidden\b/g, '').replace(/^\s+|\s+$/g, ''); }
  function hide(el) {
    if (el.className.indexOf('hidden') === -1) {
      el.className = el.className + ' hidden';
    }
  }

  function setText(el, text) { el.textContent = text; }

  function b64url(value) {
    var bytes = unescape(encodeURIComponent(value));
    var b64 = btoa(bytes);
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function api(method, path, body, cb) {
    var xhr = new XMLHttpRequest();
    xhr.open(method, path, true);
    if (state.token) {
      xhr.setRequestHeader('Authorization', 'Bearer ' + state.token);
    }
    if (body) {
      xhr.setRequestHeader('Content-Type', 'application/json');
    }
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) { return; }
      var data = null;
      try { data = JSON.parse(xhr.responseText); } catch (e) { data = null; }
      if (xhr.status >= 200 && xhr.status < 300) {
        cb(null, data);
      } else if (xhr.status === 401) {
        logout();
        cb('sesion');
      } else {
        cb((data && data.error) ? data.error : ('Error ' + xhr.status));
      }
    };
    try {
      xhr.send(body ? JSON.stringify(body) : null);
    } catch (e) {
      cb('Error de red');
    }
  }

  // ---------------- Vistas ----------------
  function showLogin() {
    hide($('homeView'));
    hide($('playerView'));
    show($('loginView'));
    $('loginError').textContent = '';
    try { $('username').focus(); } catch (e) {}
  }

  function showHome() {
    hide($('loginView'));
    hide($('playerView'));
    show($('homeView'));
    setText($('userLabel'), state.user);
    loadChannels(true);
  }

  function showPlayerView() {
    hide($('loginView'));
    hide($('homeView'));
    show($('playerView'));
  }

  // ---------------- Login ----------------
  function doLogin(e) {
    if (e && e.preventDefault) { e.preventDefault(); }
    var username = $('username').value.replace(/^\s+|\s+$/g, '');
    var password = $('password').value;
    if (!username || !password) {
      setText($('loginError'), 'Ingresá usuario y contraseña.');
      return;
    }
    setText($('loginError'), 'Ingresando...');
    $('loginBtn').disabled = true;
    api('POST', '/api/auth/login', { username: username, password: password }, function (err, data) {
      $('loginBtn').disabled = false;
      if (err) {
        setText($('loginError'), err === 'sesion' ? 'Usuario o contraseña incorrectos.' : err);
        return;
      }
      state.token = data.token;
      state.user = data.username || username;
      localStorage.setItem(TOKEN_KEY, state.token);
      localStorage.setItem(USER_KEY, state.user);
      $('password').value = '';
      setText($('loginError'), '');
      showHome();
    });
  }

  function logout() {
    stopPlayback();
    state.token = '';
    state.user = '';
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    showLogin();
  }

  // ---------------- Lista de canales ----------------
  function setTab(tab) {
    state.tab = tab;
    if (tab === 'fav') {
      $('favTab').className = 'tab active';
      $('allTab').className = 'tab';
    } else {
      $('favTab').className = 'tab';
      $('allTab').className = 'tab active';
    }
    state.query = '';
    $('searchInput').value = '';
    loadChannels(true);
  }

  function loadChannels(reset) {
    if (state.loading) { return; }
    state.loading = true;
    if (reset) {
      state.page = 0;
      state.last = true;
      $('channelGrid').innerHTML = '';
      hide($('moreBtn'));
    }
    setText($('listStatus'), 'Cargando...');
    $('refreshBtn').disabled = true;

    var done = function (err, result) {
      state.loading = false;
      $('refreshBtn').disabled = false;
      if (err) {
        setText($('listStatus'), err === 'sesion' ? 'Sesión vencida. Volvé a ingresar.' : ('No se pudo cargar: ' + err));
        return;
      }
      renderChannels(result);
    };

    var q = state.query;
    if (q) {
      api('GET', '/api/channels?search=' + encodeURIComponent(q) + '&page=' + state.page + '&size=48&sort=name', null, function (err, data) {
        if (err) { done(err); return; }
        state.last = !!data.last;
        done(null, { content: data.content || [], total: data.totalElements });
      });
      return;
    }

    if (state.tab === 'fav') {
      api('GET', '/api/favorites', null, function (err, data) {
        if (err) { done(err); return; }
        done(null, { content: data || [], total: (data || []).length });
      });
      return;
    }

    api('GET', '/api/channels?page=' + state.page + '&size=48&sort=name', null, function (err, data) {
      if (err) { done(err); return; }
      state.last = !!data.last;
      done(null, { content: data.content || [], total: data.totalElements });
    });
  }

  function renderChannels(result) {
    var list = result.content || [];
    var grid = $('channelGrid');
    var i;
    for (i = 0; i < list.length; i++) {
      grid.appendChild(makeCard(list[i]));
    }
    if (state.page === 0) {
      if (list.length === 0) {
        setText($('listStatus'), state.tab === 'fav' && !state.query ? 'No tenés favoritos todavía. Probá en "Todos".' : 'No se encontraron canales.');
      } else {
        var label = state.tab === 'fav' && !state.query ? 'favoritos' : 'canales';
        setText($('listStatus'), list.length + ' ' + label + (result.total ? ' de ' + result.total : ''));
      }
    } else {
      setText($('listStatus'), 'Mostrando ' + grid.childNodes.length + (result.total ? ' de ' + result.total : '') + ' canales');
    }
    if (!state.last && list.length > 0) {
      show($('moreBtn'));
    } else {
      hide($('moreBtn'));
    }
  }

  function makeCard(ch) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'card';

    var logo = document.createElement('span');
    logo.className = 'logo';

    var letter = document.createElement('span');
    letter.className = 'letter';
    letter.textContent = (ch.name || '?').charAt(0).toUpperCase();
    logo.appendChild(letter);

    if (ch.logoUrl) {
      var img = document.createElement('img');
      img.alt = '';
      img.onerror = function () { this.style.display = 'none'; };
      img.src = '/api/stream/logo?u=' + encodeURIComponent(b64url(ch.logoUrl)) + '&access_token=' + encodeURIComponent(state.token);
      logo.appendChild(img);
    }

    var text = document.createElement('span');
    text.className = 'card-text';
    var name = document.createElement('span');
    name.className = 'card-name';
    name.textContent = ch.name || 'Sin nombre';
    var meta = document.createElement('span');
    meta.className = 'card-meta';
    meta.textContent = (ch.categoryName || 'En vivo') + (ch.qualityHint ? ' · ' + ch.qualityHint : '');
    text.appendChild(name);
    text.appendChild(meta);

    btn.appendChild(logo);
    btn.appendChild(text);
    btn.onclick = function () { openPlayer(ch); };
    return btn;
  }

  function onSearchInput() {
    var value = $('searchInput').value;
    if (state.searchTimer) { clearTimeout(state.searchTimer); }
    state.searchTimer = setTimeout(function () {
      state.query = value.replace(/^\s+|\s+$/g, '');
      loadChannels(true);
    }, 450);
  }

  // ---------------- Reproductor ----------------
  function stopPlayback() {
    if (state.hls) {
      try { state.hls.destroy(); } catch (e) {}
      state.hls = null;
    }
    var video = $('video');
    if (video) {
      try { video.pause(); } catch (e) {}
      video.removeAttribute('src');
      try { video.load(); } catch (e) {}
    }
  }

  function openPlayer(ch) {
    state.currentChannel = ch;
    state.retries = 0;
    showPlayerView();
    setText($('playerTitle'), ch.name || '');
    setText($('playerError'), '');
    setText($('playerStatus'), 'Conectando con la señal...');
    hide($('retryBtn'));
    hide($('bigPlay'));
    startPlayback(ch);
  }

  function startPlayback(ch) {
    stopPlayback();
    var video = $('video');
    var src = '/api/stream/' + ch.id + '?access_token=' + encodeURIComponent(state.token);
    var hint = (ch.playbackHint || '').toUpperCase();
    var url = (ch.streamUrl || '').toLowerCase();
    var isFile = hint === 'FILE' || /\.(mp4|webm|ogg|mp3|aac)(\?|$)/.test(url);
    setText($('playerError'), '');
    hide($('retryBtn'));
    hide($('bigPlay'));
    setText($('playerStatus'), 'Conectando con la señal...');

    if (isFile || !window.Hls || !Hls.isSupported()) {
      setText($('playerStatus'), 'Cargando video...');
      video.src = src;
      try { video.play(); } catch (e) {}
      scheduleBigPlay();
      return;
    }

    var hls = new Hls({
      enableWorker: false,
      maxBufferLength: 30,
      backBufferLength: 30,
      manifestLoadingTimeOut: 25000,
      levelLoadingTimeOut: 25000,
      fragLoadingTimeOut: 30000,
      manifestLoadingMaxRetry: 1,
      levelLoadingMaxRetry: 1,
      fragLoadingMaxRetry: 2
    });
    state.hls = hls;

    hls.on(Hls.Events.MANIFEST_PARSED, function () {
      if (state.hls !== hls) { return; }
      setText($('playerStatus'), '');
      try { video.play(); } catch (e) {}
      scheduleBigPlay();
    });

    hls.on(Hls.Events.ERROR, function (evt, data) {
      if (state.hls !== hls) { return; }
      if (!data || !data.fatal) { return; }
      if (data.type === Hls.ErrorTypes.NETWORK_ERROR && state.retries < 2) {
        state.retries++;
        setText($('playerStatus'), 'Se cortó la señal. Reintentando (' + state.retries + '/2)...');
        setTimeout(function () {
          if (state.hls === hls) { hls.startLoad(); }
        }, 1500);
        return;
      }
      if (data.type === Hls.ErrorTypes.MEDIA_ERROR && state.retries < 2) {
        state.retries++;
        setText($('playerStatus'), 'Recuperando video...');
        try { hls.recoverMediaError(); } catch (e) {}
        return;
      }
      failPlayback('No se pudo reproducir la señal. Puede estar caída o no ser compatible con este televisor.');
    });

    hls.loadSource(src);
    hls.attachMedia(video);
  }

  function scheduleBigPlay() {
    setTimeout(function () {
      var video = $('video');
      if (video && video.paused && !$('playerError').textContent) {
        show($('bigPlay'));
      }
    }, 2000);
  }

  function failPlayback(message) {
    setText($('playerStatus'), '');
    setText($('playerError'), message);
    show($('retryBtn'));
    hide($('bigPlay'));
    stopPlayback();
  }

  function retryPlayback() {
    if (state.currentChannel) {
      state.retries = 0;
      startPlayback(state.currentChannel);
    }
  }

  function toggleFullscreen() {
    var doc = document;
    var el = doc.documentElement;
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      if (doc.exitFullscreen) { doc.exitFullscreen(); } else if (doc.webkitExitFullscreen) { doc.webkitExitFullscreen(); }
      return;
    }
    if (el.requestFullscreen) {
      el.requestFullscreen();
    } else if (el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
    }
  }

  // ---------------- Eventos ----------------
  function init() {
    $('loginForm').onsubmit = doLogin;
    $('logoutBtn').onclick = logout;
    $('refreshBtn').onclick = function () { if (state.tab === 'fav' && !state.query) { state.tab = 'fav'; } loadChannels(true); };
    $('favTab').onclick = function () { setTab('fav'); };
    $('allTab').onclick = function () { setTab('all'); };
    $('searchInput').oninput = onSearchInput;
    $('moreBtn').onclick = function () { state.page++; loadChannels(false); };
    $('backBtn').onclick = function () { stopPlayback(); showHome(); };
    $('retryBtn').onclick = retryPlayback;
    $('fsBtn').onclick = toggleFullscreen;
    $('bigPlayBtn').onclick = function () {
      hide($('bigPlay'));
      try { $('video').play(); } catch (e) {}
    };

    var video = $('video');
    video.addEventListener('playing', function () { hide($('bigPlay')); setText($('playerStatus'), ''); });
    video.addEventListener('error', function () {
      if (!state.currentChannel) { return; }
      if (state.hls) {
        return; // hls.js maneja sus propios errores
      }
      failPlayback('No se pudo reproducir este canal en el televisor.');
    });

    if (state.token) {
      showHome();
    } else {
      showLogin();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
