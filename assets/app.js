(function(){
  'use strict';

  var prefersReducedMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches:false };

  /* ---------- ТЕМА (источник состояния — assets/theme.js) ---------- */
  var Theme = window.DinamikaTheme || (function(){
    var KEY='theme-pref', MODES=['auto','light','dark'], root=document.documentElement, subs=[];
    var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    var mode='auto';
    try { var s=localStorage.getItem(KEY); if(MODES.indexOf(s)!==-1) mode=s; } catch(e){}
    function res(m){ return m==='auto' ? (mq&&mq.matches?'dark':'light') : (m==='dark'?'dark':'light'); }
    function paint(){ root.setAttribute('data-theme',res(mode)); root.setAttribute('data-mode',mode); }
    function emit(){ for(var i=0;i<subs.length;i++){ try{ subs[i](mode,res(mode)); }catch(e){} } }
    paint();
    return {
      get mode(){ return mode; },
      get resolved(){ return res(mode); },
      set:function(v){ mode=MODES.indexOf(v)!==-1?v:'auto'; try{localStorage.setItem(KEY,mode);}catch(e){} paint(); emit(); },
      cycle:function(){ this.set(mode==='auto'?'light':mode==='light'?'dark':'auto'); },
      onChange:function(fn){ if(typeof fn==='function') subs.push(fn); },
      restamp:function(){}
    };
  })();

  var THEME_TITLES = { auto:'авто', light:'светлая', dark:'тёмная' };
  function syncThemeButton(){
    var toggle = document.getElementById('theme-toggle');
    if(!toggle) return;
    var t = THEME_TITLES[Theme.mode] || 'авто';
    toggle.setAttribute('title', 'Тема: ' + t + ' (нажмите для смены)');
    toggle.setAttribute('aria-label', 'Текущая тема: ' + t + '. Нажмите, чтобы сменить');
  }

  /* ---------- ОБЩИЕ ЭЛЕМЕНТЫ ---------- */
  var nav = document.getElementById('nav');
  var burger = document.getElementById('burger');
  var header = document.getElementById('header');
  var modal = document.getElementById('modal');
  var modalFormWrap = document.getElementById('modal-form-wrap');
  var modalSuccess = document.getElementById('modal-success');
  var modalCourse = document.getElementById('modal-course');
  var modalForm = document.getElementById('modal-form');
  var lastFocused = null;
  var statusTimer = null;
  var restartQuiz = null;

  function getFocusable(container){
    return Array.prototype.slice.call(container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      .filter(function(el){ return !el.hidden && el.offsetParent !== null; });
  }

  /* ---------- МОБИЛЬНОЕ МЕНЮ ---------- */
  function closeMenu(){
    nav.classList.remove('open');
    burger.classList.remove('open');
    burger.setAttribute('aria-expanded','false');
    burger.setAttribute('aria-label','Открыть меню');
    document.body.classList.remove('nav-open');
  }
  function openMenu(){
    nav.classList.add('open');
    burger.classList.add('open');
    burger.setAttribute('aria-expanded','true');
    burger.setAttribute('aria-label','Закрыть меню');
    document.body.classList.add('nav-open');
    var first = nav.querySelector('a, button');
    if(first) first.focus();
  }

  /* ---------- МОДАЛКА (демо-отправка) ---------- */
  function openModal(courseId){
    if(nav.classList.contains('open')) closeMenu();
    if(!modal.classList.contains('open')) lastFocused = document.activeElement;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden','false');
    document.body.classList.add('modal-open');
    modalFormWrap.hidden = false;
    modalSuccess.hidden = true;
    modalForm.reset();
    var selected = false;
    if(courseId){
      for(var i = 0; i < modalCourse.options.length; i++){
        if(modalCourse.options[i].value === courseId){ modalCourse.selectedIndex = i; selected = true; break; }
      }
    }
    if(!selected) modalCourse.selectedIndex = 0;
    var nameInput = document.getElementById('modal-name');
    if(nameInput){ nameInput.setCustomValidity(''); nameInput.focus(); }
  }
  function closeModal(){
    if(!modal.classList.contains('open')) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden','true');
    document.body.classList.remove('modal-open');
    if(lastFocused && document.contains(lastFocused)){
      if(nav.contains(lastFocused) && !nav.classList.contains('open')) burger.focus();
      else lastFocused.focus();
    }
    lastFocused = null;
  }
  function submitModalForm(e){
    e.preventDefault();
    var nameInput = document.getElementById('modal-name');
    var name = nameInput.value.trim();
    if(name.length < 2){ nameInput.setCustomValidity('Введите имя'); nameInput.reportValidity(); return; }
    nameInput.setCustomValidity('');
    var opt = modalCourse.options[modalCourse.selectedIndex];
    var course = opt ? opt.textContent : modalCourse.value;
    modalFormWrap.hidden = true;
    modalSuccess.hidden = false;
    document.getElementById('modal-success-text').textContent =
      name + ', заявка на «' + course + '» принята. Методист свяжется с вами в ближайшее рабочее время.';
    var closeBtn = modalSuccess.querySelector('button');
    if(closeBtn) closeBtn.focus();
  }
  function submitContactForm(e){
    e.preventDefault();
    var form = e.currentTarget;
    var status = document.getElementById('contact-status');
    var nameInput = document.getElementById('contact-name');
    if(nameInput.value.trim().length < 2){ nameInput.setCustomValidity('Введите имя'); nameInput.reportValidity(); return; }
    nameInput.setCustomValidity('');
    form.reset();
    if(statusTimer) clearTimeout(statusTimer);
    status.textContent = 'Спасибо! Заявка отправлена — методист свяжется с вами в ближайшее время.';
    status.classList.add('ok'); status.classList.remove('err');
    statusTimer = setTimeout(function(){ status.textContent = ''; status.classList.remove('ok'); }, 6000);
  }
  function attachNameValidation(id){
    var input = document.getElementById(id);
    if(!input) return;
    input.addEventListener('input', function(){ input.setCustomValidity(''); });
  }

  /* ---------- ТОСТ / КОПИРОВАНИЕ ---------- */
  var toastTimer;
  function showToast(msg){
    var toast = document.getElementById('toast');
    document.getElementById('toast-msg').textContent = msg || 'Скопировано';
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ toast.classList.remove('show'); }, 2400);
  }
  function copyText(text, msg){
    function fallback(){
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly','');
      ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.left = '0'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch(err){ ok = false; }
      document.body.removeChild(ta);
      showToast(ok ? (msg || 'Скопировано') : 'Не удалось скопировать');
    }
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(function(){ showToast(msg); }).catch(fallback);
    } else { fallback(); }
  }

  /* ---------- ФИЛЬТРЫ КУРСОВ ---------- */
  function initFilters(){
    var filters = document.getElementById('filters');
    if(!filters) return;
    function applyFilter(cat){
      var visible = 0;
      document.querySelectorAll('.filter').forEach(function(b){
        var active = b.dataset.filter === cat;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      document.querySelectorAll('.course').forEach(function(card){
        var show = cat === 'all' || card.dataset.category === cat;
        card.hidden = !show;
        if(show) visible++;
      });
      var status = document.getElementById('courses-status');
      if(status) status.textContent = 'Показано курсов: ' + visible;
    }
    document.querySelectorAll('.filter').forEach(function(btn){
      btn.addEventListener('click', function(){ applyFilter(btn.dataset.filter); });
    });
    var allowed = ['all','motor','jetski','combo','rescue'];
    var param = 'all';
    try { param = new URLSearchParams(location.search).get('filter') || 'all'; } catch(e){}
    applyFilter(allowed.indexOf(param) !== -1 ? param : 'all');
  }

  /* ---------- ТРЕНАЖЁР ---------- */
  function initQuiz(){
    if(!document.getElementById('quiz-options')) return;
    var questions = [
      {topic:'МППСС-72 • Ходовые огни', q:'Какие ходовые огни должно нести маломерное моторное судно длиной менее 12 метров на ходу в тёмное время суток?',
       opts:['Белый круговой огонь и бортовые (красный и зелёный) огни','Только один красный круговой огонь на мачте','Два топовых белых огня и жёлтый буксировочный огонь'], correct:0,
       exp:'Согласно правилу 23(d) МППСС-72, судно с механическим двигателем длиной менее 12 м может выставлять белый круговой огонь и бортовые огни (или комбинированный фонарь).'},
      {topic:'МППСС-72 • Расхождение судов', q:'Два маломерных моторных судна идут пересекающимися курсами так, что возникает опасность столкновения. Какое судно обязано уступить дорогу?',
       opts:['Судно, которое видит другое со своего левого борта','Судно, которое видит другое со своего правого борта','Всегда уступает судно меньшей длины'], correct:1,
       exp:'По правилу 15 МППСС-72 при пересечении курсов двух судов с механическими двигателями уступает дорогу то, которое видит другое на своей правой стороне (правило «помехи справа»).'},
      {topic:'МППСС-72 • Встречные курсы', q:'Как должны расходиться два маломерных моторных судна, идущих прямо друг на друга в морском районе?',
       opts:['Каждое судно должно изменить курс вправо, чтобы разойтись левыми бортами','Каждое судно должно изменить курс влево, чтобы разойтись правыми бортами','Судно, идущее с большей скоростью, проходит первым без изменения курса'], correct:0,
       exp:'По правилу 14 МППСС-72 при сближении судов на противоположных курсах каждое должно изменить свой курс вправо, чтобы пройти у другого по левому борту.'},
      {topic:'Эксплуатация гидроцикла', q:'Какое обязательное требование безопасности предъявляется к судоводителю и пассажирам гидроцикла на ходу?',
       opts:['Спасательные жилеты на всех и чека аварийной остановки двигателя, пристёгнутая к руке/жилету','Наличие на борту якоря массой не менее 5 кг','Движение разрешено только в водоизмещающем режиме'], correct:0,
       exp:'На гидроцикле все находящиеся на борту лица обязаны быть в застёгнутых спасательных жилетах, а шнур (чека) аварийного выключения двигателя должен быть закреплён на судоводителе.'},
      {topic:'Район МП • Навигационное ограждение', q:'В морской системе МАМС (регион А) какой цвет буя и огня обозначает ЛЕВУЮ сторону фарватера при входе с моря в порт?',
       opts:['Зелёный цвет буя и зелёный огонь','Красный цвет буя и красный огонь','Чёрно-жёлтый буй с белым огнём'], correct:1,
       exp:'В регионе А системы МАМС (включая Черноморское побережье РФ) при следовании с моря левую сторону канала ограждают красные буи, правую — зелёные.'},
      {topic:'МППСС-72 • Звуковые сигналы', q:'Что означает один короткий звуковой сигнал (около 1 секунды), подаваемый моторным судном при маневрировании на виду друг у друга?',
       opts:['«Я изменяю свой курс влево»','«Я изменяю свой курс вправо»','«Мои движители работают на задний ход»'], correct:1,
       exp:'По правилу 34 МППСС-72 один короткий звук — «Я изменяю свой курс вправо», два коротких — «Я изменяю свой курс влево», три коротких — «Мои движители работают на задний ход».'},
      {topic:'МППСС-72 • Обгон', q:'Какое судно считается обгоняющим согласно МППСС-72 и обязано держаться в стороне от пути обгоняемого судна?',
       opts:['Судно, подходящее к другому с направления более 22,5° позади траверза последнего','Судно с меньшей мощностью двигателя','Судно, подходящее строго со стороны правого траверза'], correct:0,
       exp:'По правилу 13 МППСС-72 обгоняющим считается судно, подходящее к другому с направления более 22,5° позади траверза последнего (в секторе кормового огня). Обгоняющее судно обязано уступить дорогу.'},
      {topic:'Безопасность и ГИМС', q:'На какой срок выдаётся удостоверение на право управления маломерным судном после успешной сдачи экзаменов в ГИМС МЧС России?',
       opts:['На 5 лет','На 10 лет','Бессрочно'], correct:1,
       exp:'Удостоверение на право управления маломерным судном действительно 10 лет со дня выдачи, после чего подлежит замене.'}
    ];
    var qIdx = 0, qScore = 0, qAnswered = false;

    function renderQuiz(){
      var q = questions[qIdx];
      qAnswered = false;
      document.getElementById('quiz-question-area').hidden = false;
      document.getElementById('quiz-result-area').hidden = true;
      var nextBtn = document.getElementById('quiz-next-btn');
      nextBtn.hidden = true;
      document.getElementById('quiz-next-label').textContent = 'Следующий вопрос';
      var exp = document.getElementById('quiz-explanation');
      exp.hidden = true; exp.textContent = '';
      document.getElementById('quiz-topic').textContent = q.topic;
      document.getElementById('quiz-progress-text').textContent = 'Вопрос ' + (qIdx + 1) + ' из ' + questions.length;
      document.getElementById('quiz-score-badge').textContent = qScore + ' / ' + questions.length;
      document.getElementById('quiz-progress-bar').style.width = ((qIdx + 1) / questions.length * 100) + '%';
      var progress = document.getElementById('quiz-progress');
      if(progress){
        progress.setAttribute('aria-valuemax', String(questions.length));
        progress.setAttribute('aria-valuenow', String(qIdx + 1));
        progress.setAttribute('aria-valuetext', 'Вопрос ' + (qIdx + 1) + ' из ' + questions.length);
      }
      document.getElementById('quiz-question-text').textContent = q.q;
      var opts = document.getElementById('quiz-options');
      opts.textContent = '';
      q.opts.forEach(function(text, i){
        var btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'quiz-opt';
        var num = document.createElement('span');
        num.className = 'quiz-opt-num'; num.textContent = String(i + 1);
        var label = document.createElement('span');
        label.textContent = text;
        btn.appendChild(num); btn.appendChild(label);
        btn.addEventListener('click', function(){ selectAnswer(i); });
        opts.appendChild(btn);
      });
      var live = document.getElementById('quiz-live');
      if(live) live.textContent = 'Вопрос ' + (qIdx + 1) + ' из ' + questions.length + '. ' + q.q;
    }
    function selectAnswer(idx){
      if(qAnswered) return;
      qAnswered = true;
      var q = questions[qIdx];
      document.querySelectorAll('#quiz-options .quiz-opt').forEach(function(b, i){
        b.disabled = true;
        if(i === q.correct) b.classList.add('correct');
        else if(i === idx) b.classList.add('wrong');
      });
      if(idx === q.correct) qScore++;
      document.getElementById('quiz-score-badge').textContent = qScore + ' / ' + questions.length;
      var exp = document.getElementById('quiz-explanation');
      exp.textContent = '';
      var strong = document.createElement('strong');
      strong.textContent = 'Пояснение: ';
      exp.appendChild(strong);
      exp.appendChild(document.createTextNode(q.exp));
      exp.hidden = false;
      var next = document.getElementById('quiz-next-btn');
      document.getElementById('quiz-next-label').textContent = qIdx === questions.length - 1 ? 'Показать результат' : 'Следующий вопрос';
      next.hidden = false;
      var live = document.getElementById('quiz-live');
      if(live) live.textContent = (idx === q.correct ? 'Верно. ' : 'Неверно. Правильный ответ: ' + q.opts[q.correct] + '. ') + q.exp;
      next.focus({preventScroll:true});
    }
    function showQuizResult(){
      document.getElementById('quiz-question-area').hidden = true;
      document.getElementById('quiz-result-area').hidden = false;
      document.getElementById('quiz-result-ico').textContent = qScore + '/' + questions.length;
      var title = document.getElementById('quiz-result-title');
      var desc = document.getElementById('quiz-result-desc');
      if(qScore >= 7){
        title.textContent = 'Отличная морская подготовка!';
        desc.textContent = 'Вы ответили верно на ' + qScore + ' из ' + questions.length + ' вопросов по моторным судам и МППСС-72.';
      } else if(qScore >= 5){
        title.textContent = 'Хороший базовый уровень';
        desc.textContent = 'Верных ответов: ' + qScore + ' из ' + questions.length + '. На занятиях разберём все билеты ГИМС детально.';
      } else {
        title.textContent = 'Есть над чем поработать';
        desc.textContent = 'Верных ответов: ' + qScore + ' из ' + questions.length + '. Приходите на теоретический курс — объясним МППСС-72 и навигацию с нуля.';
      }
      var live = document.getElementById('quiz-live');
      if(live) live.textContent = title.textContent + '. ' + desc.textContent;
      title.focus({preventScroll:true});
    }
    function nextQuizQuestion(){
      if(qIdx < questions.length - 1){
        qIdx++; renderQuiz();
        var question = document.getElementById('quiz-question-text');
        if(question) question.focus({preventScroll:true});
      } else { showQuizResult(); }
    }
    restartQuiz = function(){
      qIdx = 0; qScore = 0; renderQuiz();
      var question = document.getElementById('quiz-question-text');
      if(question) question.focus({preventScroll:true});
    };
    document.getElementById('quiz-next-btn').addEventListener('click', nextQuizQuestion);
    renderQuiz();
  }

  /* ---------- ИНИЦИАЛИЗАЦИЯ ---------- */
  function init(){
    syncThemeButton();
    Theme.onChange(syncThemeButton);
    var themeToggle = document.getElementById('theme-toggle');
    if(themeToggle) themeToggle.addEventListener('click', function(){ Theme.cycle(); });

    var desktopMq = window.matchMedia('(min-width: 821px)');
    var closeOnDesktop = function(){ if(desktopMq.matches && nav.classList.contains('open')) closeMenu(); };
    if(desktopMq.addEventListener) desktopMq.addEventListener('change', closeOnDesktop);
    else if(desktopMq.addListener) desktopMq.addListener(closeOnDesktop);

    document.querySelectorAll('svg').forEach(function(svg){
      svg.setAttribute('aria-hidden','true');
      svg.setAttribute('focusable','false');
    });

    initFilters();
    initQuiz();
    Theme.restamp();

    if(modalForm) modalForm.addEventListener('submit', submitModalForm);
    var contactForm = document.getElementById('contact-form');
    if(contactForm) contactForm.addEventListener('submit', submitContactForm);
    attachNameValidation('modal-name');
    attachNameValidation('contact-name');

    burger.addEventListener('click', function(){
      if(nav.classList.contains('open')) closeMenu(); else openMenu();
    });

    window.addEventListener('scroll', function(){
      header.classList.toggle('scrolled', window.scrollY > 8);
    }, {passive:true});

    modal.addEventListener('click', function(e){ if(e.target === modal) closeModal(); });

    document.addEventListener('click', function(e){
      var target = e.target;
      if(!target || !target.closest) return;
      var openBtn = target.closest('[data-open-modal]');
      if(openBtn){ e.preventDefault(); openModal(openBtn.dataset.openModal || ''); return; }
      var closeBtn = target.closest('[data-close-modal]');
      if(closeBtn){ e.preventDefault(); closeModal(); return; }
      var copyBtn = target.closest('[data-copy-text]');
      if(copyBtn){ e.preventDefault(); copyText(copyBtn.dataset.copyText, copyBtn.dataset.copyMsg); return; }
      var restartBtn = target.closest('[data-quiz-restart]');
      if(restartBtn && restartQuiz){ e.preventDefault(); restartQuiz(); return; }
    });

    document.addEventListener('keydown', function(e){
      if(modal.classList.contains('open')){
        if(e.key === 'Escape'){ e.preventDefault(); closeModal(); return; }
        if(e.key === 'Tab'){
          var focusables = getFocusable(modal);
          if(!focusables.length) return;
          var first = focusables[0], last = focusables[focusables.length - 1];
          if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
          else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
        }
        return;
      }
      if(nav.classList.contains('open')){
        if(e.key === 'Escape'){ e.preventDefault(); closeMenu(); burger.focus(); return; }
        if(e.key === 'Tab'){
          var menuFocusables = getFocusable(header);
          if(!menuFocusables.length) return;
          var mFirst = menuFocusables[0], mLast = menuFocusables[menuFocusables.length - 1];
          if(e.shiftKey && document.activeElement === mFirst){ e.preventDefault(); mLast.focus(); }
          else if(!e.shiftKey && document.activeElement === mLast){ e.preventDefault(); mFirst.focus(); }
        }
      }
    });

    var skipLink = document.querySelector('.skip-link');
    if(skipLink){
      skipLink.addEventListener('click', function(e){
        e.preventDefault();
        var main = document.getElementById('main');
        if(main){
          main.focus();
          main.scrollIntoView({behavior: prefersReducedMotion.matches ? 'auto' : 'smooth'});
        }
      });
    }
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();