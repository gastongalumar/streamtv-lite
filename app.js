(function () {
  'use strict';

  var TOKEN_KEY = 'stv_lite_token';
  var USER_KEY = 'stv_lite_user';
  var PAGE_SIZE = 30;

  var state = {
    token: localStorage.getItem(TOKEN_KEY) || '',
    user: localStorage.getItem(USER_KEY) || '',
    query: '',
    page: 0,
    last: true,
    loading: false,
    current: null,
    retryTimer: null,
    searchTimer: null,
    autoRetried: false,
    playerOpen: false,
    closingByBack: false
  };

  function $(id) { return document.getElementById(id); }

  function show(id) {
    var el = $(id);
    el.className = el.className.replace(/\bhidden\b/g, '').replace(/^\s+|\s+$/g, '');
  }

  function hide(id) {
    var el = $(id);
    if (el.className.indexOf('hidden') === -1) {
      el.className = (el.className + ' hidden').replace(/^\s+|\s+$/g, '');
    }
  }

  function setText(id, text) { $(id).textContent = text; }

  function api(method, path, body, cb) {
    var xhr = new XMLHttpRequest();
    xhr.open(method, path, true);
    xhr.timeout = 20000;
    if (state.token) { xhr.setRequestHeader('Authorization', 'Bearer ' + state.token); }
    if (body) { xhr.setRequestHeader('Content-Type', 'application/json'); }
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
    xhr.onerror = function () { cb('Error de red'); };
    xhr.ontimeout = function () { cb('Tiempo agotado'); };
    try { xhr.send(body ? JSON.stringify(body) : null); } catch (e) { cb('Error de red'); }
  }

  // ---------------- Vistas ----------------
  function showLogin() {
    hide('homeView');
    hide('playerView');
    show('loginView');
    setText('loginError', '');
    try { $('username').focus(); } catch (e) {}
  }

  function showHome() {
    hide('loginView');
    hide('playerView');
    show('homeView');
    setText('userLabel', state.user);
    loadChannels(true);
  }

  // ---------------- Login ----------------
  function doLogin(e) {
    if (e && e.preventDefault) { e.preventDefault(); }
    var username = $('username').value.replace(/^\s+|\s+$/g, '');
    var password = $('password').value;
    if (!username || !password) { setText('loginError', 'Ingresa usuario y contrasena.'); return; }
    setText('loginError', 'Ingresando...');
    $('loginBtn').disabled = true;
    api('POST', '/api/auth/login', { username: username, password: password }, function (err, data) {
      $('loginBtn').disabled = false;
      if (err) {
        setText('loginError', err === 'sesion' ? 'Usuario o contrasena incorrectos.' : err);
        return;
      }
      state.token = data.token;
      state.user = data.username || username;
      localStorage.setItem(TOKEN_KEY, state.token);
      localStorage.setItem(USER_KEY, state.user);
      $('password').value = '';
      setText('loginError', '');
      showHome();
    });
  }

  function logout() {
    closePlayer(true);
    state.token = '';
    state.user = '';
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    showLogin();
  }

  // ---------------- Lista ----------------
  function loadChannels(reset) {
    if (state.loading) { return; }
    if (reset) {
      state.page = 0;
      state.last = true;
      $('grid').innerHTML = '';
      hide('moreBtn');
    }
    state.loading = true;
    setText('status', 'Cargando...');
    $('favBtn').disabled = true;

    var finish = function (err, list, total, last) {
      state.loading = false;
      $('favBtn').disabled = false;
      if (err) {
        setText('status', err === 'sesion' ? 'Sesion vencida. Volve a ingresar.' : ('No se pudo cargar: ' + err));
        return;
      }
      state.last = last;
      render(list, total);
    };

    if (state.query) {
      api('GET', '/api/channels?search=' + encodeURIComponent(state.query) + '&page=' + state.page + '&size=' + PAGE_SIZE + '&sort=name', null, function (err, data) {
        if (err) { finish(err); return; }
        finish(null, data.content || [], data.totalElements || 0, !!data.last);
      });
      return;
    }

    api('GET', '/api/favorites', null, function (err, data) {
      if (err) { finish(err); return; }
      finish(null, data || [], (data || []).length, true);
    });
  }

  function render(list, total) {
    var grid = $('grid');
    for (var i = 0; i < list.length; i++) {
      grid.appendChild(makeCard(list[i]));
    }
    if (state.page === 0) {
      if (list.length === 0) {
        setText('status', state.query ? 'No se encontraron canales.' : 'No tenes favoritos todavia. Usa el buscador.');
      } else {
        setText('status', state.query ? (list.length + ' de ' + total + ' canales') : (list.length + ' favoritos'));
      }
    } else if (list.length > 0) {
      setText('status', grid.childNodes.length + ' de ' + total + ' canales');
    }
    if (!state.last && list.length > 0) { show('moreBtn'); } else { hide('moreBtn'); }
  }

  function makeCard(ch) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'card';
    var name = document.createElement('span');
    name.className = 'cname';
    name.textContent = ch.name || 'Sin nombre';
    var meta = document.createElement('span');
    meta.className = 'cmeta';
    meta.textContent = (ch.categoryName || 'En vivo') + (ch.qualityHint ? ' · ' + ch.qualityHint : '');
    btn.appendChild(name);
    btn.appendChild(meta);
    btn.onclick = function () { openPlayer(ch); };
    return btn;
  }

  function onSearchInput() {
    var value = $('searchInput').value;
    if (state.searchTimer) { clearTimeout(state.searchTimer); }
    state.searchTimer = setTimeout(function () {
      state.query = value.replace(/^\s+|\s+$/g, '');
      loadChannels(true);
    }, 500);
  }

  // ---------------- Reproductor nativo (pantalla completa) ----------------
  function openPlayer(ch) {
    state.current = ch;
    state.autoRetried = false;
    state.playerOpen = true;
    hide('homeView');
    hide('loginView');
    show('playerView');
    setText('ptitle', ch.name || '');
    setText('pmsg', 'Cargando...');
    hide('retryBtn');
    var video = $('video');
    var raw = (ch.streamUrl || '').toLowerCase();
    if (raw.indexOf('youtube.com') !== -1 || raw.indexOf('youtu.be') !== -1) {
      video.removeAttribute('src');
      setText('pmsg', 'Este canal es de YouTube y no se puede ver en este televisor.');
      return;
    }
    playCurrent();
    try {
      if (document.documentElement.webkitRequestFullscreen) {
        document.documentElement.webkitRequestFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen();
      }
    } catch (e) {}
    try { history.pushState({ stvPlayer: true }, ''); } catch (e) {}
  }

  function playCurrent() {
    var ch = state.current;
    if (!ch) { return; }
    var video = $('video');
    setText('pmsg', 'Cargando...');
    hide('retryBtn');
    // keep=2: el proxy deja solo los ultimos 2 segmentos del vivo para que el reproductor
    // nativo del TV arranque desde el borde en vivo y no pida segmentos ya expirados.
    var src = '/api/stream/' + ch.id + '?access_token=' + encodeURIComponent(state.token) + '&keep=2&_=' + (new Date().getTime());
    try {
      video.pause();
      video.removeAttribute('src');
      video.load();
    } catch (e) {}
    video.src = src;
    try { video.play(); } catch (e) {}
  }

  function closePlayer(silent) {
    if (!state.playerOpen) { return; }
    state.playerOpen = false;
    var video = $('video');
    try { video.pause(); video.removeAttribute('src'); video.load(); } catch (e) {}
    hide('playerView');
    setText('pmsg', '');
    if (!silent) {
      show('homeView');
      if (history.state && history.state.stvPlayer) {
        state.closingByBack = true;
        try { history.back(); } catch (e) { state.closingByBack = false; }
      }
    }
  }

  function videoErrorText() {
    var v = $('video');
    var e = v.error;
    if (!e) { return 'No se pudo reproducir el canal.'; }
    if (e.code === 1) { return 'Reproduccion cancelada.'; }
    if (e.code === 2) { return 'Error de red al cargar el video.'; }
    if (e.code === 3) { return 'Error al decodificar el video.'; }
    if (e.code === 4) { return 'Formato no soportado por este televisor.'; }
    return 'No se pudo reproducir el canal (error ' + e.code + ').';
  }

  function onVideoError() {
    if (!state.current || !state.playerOpen) { return; }
    if (!state.autoRetried) {
      state.autoRetried = true;
      setText('pmsg', 'Reintentando...');
      state.retryTimer = setTimeout(function () { playCurrent(); }, 1500);
      return;
    }
    setText('pmsg', videoErrorText());
    show('retryBtn');
  }

  function toggleFullscreen() {
    var doc = document;
    var el = doc.documentElement;
    var v = $('video');
    try {
      if (doc.webkitFullscreenElement || doc.fullscreenElement) {
        if (doc.webkitExitFullscreen) { doc.webkitExitFullscreen(); } else if (doc.exitFullscreen) { doc.exitFullscreen(); }
        return;
      }
      if (el.webkitRequestFullscreen) { el.webkitRequestFullscreen(); }
      else if (el.requestFullscreen) { el.requestFullscreen(); }
      else if (v.webkitEnterFullscreen) { v.webkitEnterFullscreen(); }
    } catch (e) {}
  }

  // ---------------- Eventos ----------------
  function init() {
    $('loginForm').onsubmit = doLogin;
    $('logoutBtn').onclick = logout;
    $('favBtn').onclick = function () {
      $('searchInput').value = '';
      state.query = '';
      loadChannels(true);
    };
    $('refreshBtn').onclick = function () { loadChannels(true); };
    $('searchInput').oninput = onSearchInput;
    $('moreBtn').onclick = function () { state.page++; loadChannels(false); };
    $('backBtn').onclick = function () { closePlayer(false); };
    $('fsBtn').onclick = toggleFullscreen;
    $('retryBtn').onclick = function () { state.autoRetried = false; playCurrent(); };

    var video = $('video');
    video.addEventListener('playing', function () { setText('pmsg', ''); hide('retryBtn'); });
    video.addEventListener('canplay', function () { setText('pmsg', ''); });
    video.addEventListener('waiting', function () { if (state.playerOpen) { setText('pmsg', 'Cargando...'); } });
    video.addEventListener('error', onVideoError);

    window.onpopstate = function () {
      if (state.playerOpen) {
        state.closingByBack = true;
        closePlayer(true);
        show('homeView');
        state.closingByBack = false;
      }
    };

    if (state.token) { showHome(); } else { showLogin(); }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
