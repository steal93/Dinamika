/* Динамика Краснодар — тема оформления.
   Единый источник состояния для всех страниц: подключается синхронно в <head>. */
(function(){
  'use strict';

  var KEY = 'theme-pref';
  var MODES = ['auto','light','dark'];
  var root = document.documentElement;
  var subs = [];
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function norm(v){ return MODES.indexOf(v) !== -1 ? v : null; }

  function readURL(){
    try { return norm(new URLSearchParams(location.search).get('theme')); } catch(e){ return null; }
  }
  function readStore(){
    try { return norm(localStorage.getItem(KEY)); } catch(e){ return null; }
  }
  function readCookie(){
    try {
      var m = document.cookie.match(/(?:^|;\s*)theme-pref=([^;]+)/);
      return m ? norm(decodeURIComponent(m[1])) : null;
    } catch(e){ return null; }
  }
  function writeStore(v){
    try { localStorage.setItem(KEY, v); } catch(e){}
  }
  function writeCookie(v){
    try { document.cookie = KEY + '=' + encodeURIComponent(v) + ';path=/;max-age=31536000;samesite=lax'; } catch(e){}
  }

  var storeOK = (function(){
    try { var k='__dinamika_probe'; localStorage.setItem(k,'1'); localStorage.removeItem(k); return true; }
    catch(e){ return false; }
  })();
  var cookieOK = (function(){
    try {
      document.cookie = '__dinamika_probe=1;path=/;samesite=lax';
      var ok = document.cookie.indexOf('__dinamika_probe=1') !== -1;
      document.cookie = '__dinamika_probe=;path=/;max-age=0';
      return ok;
    } catch(e){ return false; }
  })();

  /* На file:// и при заблокированном хранилище тема travels в ссылках: ?theme=… */
  var viaURL = location.protocol === 'file:' || !(storeOK || cookieOK);

  var urlMode = readURL();
  var mode = urlMode || readStore() || readCookie() || 'auto';

  function resolve(m){
    if(m === 'auto') return mq && mq.matches ? 'dark' : 'light';
    return m === 'dark' ? 'dark' : 'light';
  }
  function paint(){
    root.setAttribute('data-theme', resolve(mode));
    root.setAttribute('data-mode', mode);
  }
  function persist(){ writeStore(mode); writeCookie(mode); }

  function syncURL(){
    if(!viaURL) return;
    try {
      var u = new URL(location.href);
      if(u.searchParams.get('theme') === mode) return;
      u.searchParams.set('theme', mode);
      history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    } catch(e){}
  }

  function internal(a){
    var raw = a.getAttribute('href');
    if(!raw || raw.charAt(0) === '#' || /^(mailto:|tel:|javascript:|data:)/i.test(raw)) return false;
    var u;
    try { u = new URL(raw, location.href); } catch(e){ return false; }
    if(u.protocol !== location.protocol || u.host !== location.host) return false;
    return /\.html?$/i.test(u.pathname);
  }
  function stampLinks(){
    if(!viaURL) return;
    var list = document.querySelectorAll('a[href]');
    for(var i = 0; i < list.length; i++){
      var a = list[i];
      if(!internal(a)) continue;
      var raw = a.getAttribute('href'), hash = '', h = raw.indexOf('#');
      if(h !== -1){ hash = raw.slice(h); raw = raw.slice(0, h); }
      var q = raw.indexOf('?');
      var path = q === -1 ? raw : raw.slice(0, q);
      var params;
      try { params = new URLSearchParams(q === -1 ? '' : raw.slice(q + 1)); } catch(e){ continue; }
      params.set('theme', mode);
      a.setAttribute('href', path + '?' + params.toString() + hash);
    }
  }

  function emit(){
    var r = resolve(mode);
    for(var i = 0; i < subs.length; i++){ try { subs[i](mode, r); } catch(e){} }
  }

  function apply(next, write){
    next = norm(next) || 'auto';
    mode = next;
    paint();
    if(write !== false) persist();
    syncURL();
    stampLinks();
    emit();
  }

  paint();
  if(urlMode) persist();
  syncURL();

  if(mq){
    var onSystem = function(){ if(mode === 'auto'){ paint(); emit(); } };
    if(mq.addEventListener) mq.addEventListener('change', onSystem);
    else if(mq.addListener) mq.addListener(onSystem);
  }

  window.addEventListener('storage', function(e){
    if(e.key !== KEY) return;
    var v = norm(e.newValue);
    if(v && v !== mode) apply(v, false);
  });

  function ready(fn){
    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }
  ready(stampLinks);
  window.addEventListener('pageshow', stampLinks);

  window.DinamikaTheme = {
    get mode(){ return mode; },
    get resolved(){ return resolve(mode); },
    set: function(v){ apply(v, true); },
    cycle: function(){
      apply(mode === 'auto' ? 'light' : mode === 'light' ? 'dark' : 'auto', true);
    },
    onChange: function(fn){ if(typeof fn === 'function') subs.push(fn); },
    restamp: stampLinks
  };
})();