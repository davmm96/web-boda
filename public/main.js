(() => {
  const WEDDING = new Date('2027-05-08T12:30:00+02:00');
  const WEDDING_END = new Date('2027-05-09T00:00:00+02:00'); // fin de fiesta
  const VENUE = 'Finca Meu Lar, C/ de les Basses Noves, 37, 03112 Alacant, Alicante';
  // Formularios de Wedding Assistant, uno por idioma
  const RSVP_URLS = {
    es: 'https://submit.rsvp/annaydavid',
    de: 'https://submit.rsvp/annaydavid-de',
    en: 'https://submit.rsvp/annaydavid-en',
  };
  const LANGS = ['es', 'de', 'en'];
  const T = window.TRANSLATIONS;
  let lang = 'es';

  const t = (key) => T[lang][key] ?? T.es[key] ?? key;

  // ---------- Idiomas ----------
  // Idioma: el del enlace (?lang=de / ?lang=en, en los QR de cada invitación) o, si no lleva, castellano.
  // A propósito NO se usa el idioma del móvil ni se recuerda el elegido, para que nadie entre por error en otro idioma
  function pickInitialLang() {
    const fromUrl = new URLSearchParams(location.search).get('lang');
    return LANGS.includes(fromUrl) ? fromUrl : 'es';
  }

  function setLang(next) {
    lang = next;
    document.documentElement.lang = lang;
    document.title = t('meta.title');

    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    document.querySelectorAll('[data-i18n-alt]').forEach((el) => { el.alt = t(el.dataset.i18nAlt); });
    document.querySelectorAll('[data-lang]').forEach((btn) => btn.setAttribute('aria-pressed', btn.dataset.lang === lang));

    const longDate = new Intl.DateTimeFormat(lang, {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid',
    }).format(WEDDING);
    document.querySelectorAll('[data-date-long]').forEach((el) => {
      el.textContent = `${longDate.charAt(0).toUpperCase()}${longDate.slice(1)} · 12:30`;
    });

    updateGoogleCalendarLink();
    titleReady = loadTitle(lang);

    // Todos los botones "Confirmar" llevan al formulario del idioma elegido
    // Se abren en una pestaña nueva (rel=noopener por seguridad), así la web de la boda sigue abierta
    document.querySelectorAll('[data-rsvp-link]').forEach((a) => {
      a.href = RSVP_URLS[lang];
      a.target = '_blank';
      a.rel = 'noopener';
    });
  }

  // ---------- Título de la portada ----------
  // SVG vectorizado por idioma (img/titulo-escrito-*.svg); se mete en la página para poder escribirlo trazo a trazo.
  // Si no carga, se usa la imagen de siempre (.is-fallback en styles.css)
  const titleSvgs = {};
  let titleReady = Promise.resolve();
  async function loadTitle(l) {
    const box = document.querySelector('main .hero__title');
    try {
      titleSvgs[l] ??= fetch(`img/titulo-escrito-${l}.svg`).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); });
      const svg = await titleSvgs[l];
      if (lang !== l) return;
      box.innerHTML = svg;
      box.classList.remove('is-fallback');
    } catch {
      box.classList.add('is-fallback');
    }
  }

  // ---------- Portada que se escribe al entrar ----------
  // Título trazo a trazo → fecha → lugar → acuarela → cuenta atrás. ← AJUSTES (milisegundos, contados desde que empieza el título)
  const HERO_MS = {
    title: 4000,       // lo que tarda en escribirse el título entero
    dateDelay: 4300,   // cuándo empieza a escribirse la fecha
    placeDelay: 5900,  // cuándo empieza a escribirse el lugar
    ink: 2000,         // lo que tarda en escribirse la fecha (y el lugar)
    artDelay: 7800,    // cuándo empieza a aparecer la acuarela
    art: 2600,         // lo que tarda en aparecer la acuarela
    countdownDelay: 10100, // cuándo aparece la cuenta atrás (con su fondo azul), al terminar la acuarela
    countdown: 1000,   // lo que tarda en aparecer la cuenta atrás
    introStart: 0,     // con el sobre: cuándo empieza, desde que la invitación empieza a crecer
  };
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function playHero() {
    if (reduceMotion) { root.classList.remove('hero-pending'); return; }
    const vars = { '--ink-ms': HERO_MS.ink, '--date-delay': HERO_MS.dateDelay, '--place-delay': HERO_MS.placeDelay, '--art-ms': HERO_MS.art, '--art-delay': HERO_MS.artDelay, '--countdown-ms': HERO_MS.countdown, '--countdown-delay': HERO_MS.countdownDelay };
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, `${v}ms`));
    root.classList.add('hero-play');

    // Título: los trazos de la máscara se dibujan uno tras otro (de izquierda a derecha), cada uno a la misma
    // velocidad; al final aparece el título entero por encima, para rellenar lo que los trazos no cubren.
    // La invitación del sobre usa la misma máscara, así que se escribe a la vez
    const svg = document.querySelector('main .hero__title svg');
    if (svg) {
      const paths = [...svg.querySelectorAll('.tw-strokes path')];
      const lengths = paths.map((path) => path.getTotalLength());
      const total = lengths.reduce((a, b) => a + b, 0);
      let t = 0;
      paths.forEach((path, i) => {
        const duration = HERO_MS.title * lengths[i] / total;
        path.animate([
          { offset: 0, strokeDashoffset: 1, strokeOpacity: 0 },
          { offset: .001, strokeDashoffset: .999, strokeOpacity: 1 },
          { offset: 1, strokeDashoffset: 0, strokeOpacity: 1 },
        ], { delay: t, duration, fill: 'both' });
        t += duration;
      });
      document.querySelectorAll('.hero__title .tw-full').forEach((full) => full.animate(
        [{ opacity: 0 }, { opacity: 1 }],
        { delay: HERO_MS.title - 300, duration: 600, fill: 'both' },
      ));
    }
    const end = Math.max(HERO_MS.title + 300, HERO_MS.placeDelay + HERO_MS.ink, HERO_MS.artDelay + HERO_MS.art, HERO_MS.countdownDelay + HERO_MS.countdown);
    setTimeout(() => root.classList.remove('hero-pending'), end + 50);
  }

  // ---------- Añadir al calendario ----------
  // Google se genera aquí (con el título en el idioma elegido); Apple/Outlook usan el .ics de public/
  function updateGoogleCalendarLink() {
    const utc = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, ''); // 20270508T103000Z
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: t('calendar.event'),
      details: `${t('calendar.details')}\n${location.origin}`,
      location: VENUE,
    });
    const link = document.querySelector('[data-calendar-google]');
    link.href = `https://calendar.google.com/calendar/render?${params}&dates=${utc(WEDDING)}/${utc(WEDDING_END)}`;
  }

  document.querySelectorAll('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setLang(btn.dataset.lang);
      // Lo deja en la dirección (?lang=…), así al recargar sigue en el mismo idioma (pero no se guarda para otra visita)
      history.replaceState(null, '', `?lang=${btn.dataset.lang}${location.hash}`);
    });
  });

  // ---------- Cuenta atrás ----------
  const units = {};
  document.querySelectorAll('[data-unit]').forEach((el) => { units[el.dataset.unit] = el; });

  // Se lee el reloj una sola vez por actualización y se programa la siguiente 30 ms DESPUÉS de cada cambio de segundo.
  // (Antes se leía dos veces y apuntaba justo al cambio: si las dos lecturas caían a cada lado del cambio,
  // el segundo se quedaba igual y al siguiente bajaba 2 de golpe)
  function tick() {
    const now = Date.now();
    const diff = WEDDING - now;
    if (diff <= 0) {
      document.querySelector('[data-countdown]').hidden = true;
      document.querySelector('[data-countdown-done]').hidden = false;
      return;
    }
    const s = Math.floor(diff / 1000);
    units.days.textContent = Math.floor(s / 86400);
    units.hours.textContent = String(Math.floor(s / 3600) % 24).padStart(2, '0');
    units.minutes.textContent = String(Math.floor(s / 60) % 60).padStart(2, '0');
    units.seconds.textContent = String(s % 60).padStart(2, '0');
    setTimeout(tick, 1000 - (now % 1000) + 30);
  }

  // ---------- Copiar IBAN ----------
  const copyBtn = document.querySelector('[data-copy-iban]');
  copyBtn.addEventListener('click', async () => {
    const iban = document.querySelector('[data-iban]').textContent.replace(/\s/g, '');
    try {
      await navigator.clipboard.writeText(iban);
      copyBtn.textContent = t('gift.copied');
      setTimeout(() => { copyBtn.textContent = t('gift.copy'); }, 2000);
    } catch { /* el usuario puede copiarlo a mano */ }
  });

  // ---------- Sobre de bienvenida ----------
  // Se muestra siempre al abrir la web (el <head> añade la clase show-intro).
  // Secuencia: sobre cerrado → se abre la solapa con el lacre (4,5 s, en styles.css) → mientras termina de abrirse,
  // la invitación sale y, sin pararse, crece hasta pantalla completa → la invitación es ya la propia web
  const root = document.documentElement;
  const INTRO_MS = {   // ← tiempos en milisegundos
    closed: 1000,      // sobre cerrado antes de abrirse
    toCard: 2400,      // desde que empieza a abrirse la solapa hasta que se mueve la tarjeta (justo pasada la mitad)
    card: 2800,        // la tarjeta sale (0,8 s) y crece (2 s), todo en un solo movimiento
  };
  const RISE_SHARE = .29; // parte de ese movimiento que la tarjeta dedica a salir del sobre antes de crecer

  async function playIntro() {
    const intro = document.querySelector('[data-intro]');
    const card = intro.querySelector('[data-intro-card]');
    const nav = document.querySelector('body > .nav');
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    if (reduceMotion) {
      root.classList.remove('show-intro');
      playHero();
      return;
    }

    // La web real debe estar arriba del todo para coincidir con la tarjeta al final
    history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);

    await titleReady; // el título tiene que estar ya en la página para copiarlo
    // Copia de lo que se ve al abrir la web (portada y cuenta atrás), ya traducida y sin el menú.
    // Deja arriba el hueco del menú para que, al final, todo quede en el mismo sitio que en la web real.
    // Sin ids ni data-*, para que el resto del código no la confunda con la web real
    document.querySelectorAll('main > .hero, main > .countdown').forEach((el) => card.append(el.cloneNode(true)));
    card.querySelectorAll('*').forEach((el) => {
      el.removeAttribute('id');
      [...el.attributes].forEach((a) => { if (a.name.startsWith('data-')) el.removeAttribute(a.name); });
    });
    // Espera a que cargue Monterchi (máx. 2,5 s) para medir con la fuente definitiva y que al final todo coincida
    await Promise.race([document.fonts.ready, wait(2500)]);
    card.style.paddingTop = `${nav.offsetHeight}px`;

    // Tamaño y posición de la tarjeta dentro del sobre (la tarjeta mide lo mismo que la pantalla y se escala)
    const vw = intro.clientWidth;
    const vh = intro.clientHeight;
    const env = intro.querySelector('.envelope').getBoundingClientRect();
    const scale = Math.min(env.width * .9, vw * .92) / vw;
    const x = env.left + (env.width - vw * scale) / 2;
    const y = env.top + env.height * .04;
    const rise = Math.min(vh * scale * .5, y - vh * .04); // cuánto sube al salir, sin pasarse del borde de arriba
    const at = (lift) => `translate(${x}px, ${y - lift}px) scale(${scale})`;
    const radius = `${8 / scale}px`; // esquinas de ~8 px a la vista, aunque esté escalada
    const shadow = getComputedStyle(card).boxShadow;
    // Mientras está dentro, la tarjeta (más alta que el sobre en móvil) se recorta por el borde inferior del sobre
    // para que no asome por debajo. El recorte va en coordenadas de la tarjeta (sin escalar)
    // (por arriba y los lados se deja margen negativo para no cortar la sombra de la tarjeta)
    const shadowRoom = 80 / scale;
    const clipBottom = (lift) => `inset(-${shadowRoom}px -${shadowRoom}px ${Math.max(0, vh - (env.bottom - (y - lift)) / scale)}px -${shadowRoom}px)`;

    // Papel de acuarela por encima del contenido; se desvanece mientras la tarjeta crece y pasa a ser la web
    const paper = document.createElement('div');
    paper.className = 'intro__card-paper';
    card.append(paper);

    card.style.transform = at(0);
    card.style.borderRadius = radius;
    card.style.clipPath = clipBottom(0);
    card.classList.add('is-ready');

    await wait(INTRO_MS.closed);
    intro.classList.add('is-open');
    await wait(INTRO_MS.toCard);

    // Un solo movimiento: sube acelerando y, sin frenar, sigue subiendo mientras crece y se posa a pantalla completa.
    // Cuando empieza a crecer, el sobre se desvanece y el recorte inferior de la tarjeta se va soltando
    setTimeout(() => intro.classList.add('is-dissolving'), INTRO_MS.card * RISE_SHARE);
    setTimeout(playHero, INTRO_MS.card * RISE_SHARE + HERO_MS.introStart); // la portada se escribe mientras crece
    if (!document.body.classList.contains('paper')) paper.animate([{ opacity: .5 }, { opacity: 0 }], {
      delay: INTRO_MS.card * RISE_SHARE,
      duration: INTRO_MS.card * (1 - RISE_SHARE),
      easing: 'ease-in',
      fill: 'forwards',
    });
    await card.animate(
      [
        { offset: 0, transform: at(0), borderRadius: radius, boxShadow: shadow, clipPath: clipBottom(0), easing: 'cubic-bezier(.45, 0, .75, .75)' },
        { offset: RISE_SHARE, transform: at(rise), borderRadius: radius, boxShadow: shadow, clipPath: clipBottom(rise), easing: 'cubic-bezier(.35, .2, .2, 1)' },
        { offset: 1, transform: 'translate(0px, 0px) scale(1)', borderRadius: '0px', boxShadow: '0 0 0 0 transparent', clipPath: `inset(-${shadowRoom}px -${shadowRoom}px 0px -${shadowRoom}px)` },
      ],
      { duration: INTRO_MS.card, fill: 'forwards' },
    ).finished;

    // La tarjeta ya cubre la pantalla y es idéntica a la web (que ya está pintada debajo): se cambia una por otra
    // en dos pasos para no hacerlo todo en el mismo instante (en Android, devolver el scroll puede mover la barra
    // del navegador): primero se quita la intro y, un fotograma después, se devuelve el scroll y aparece el menú
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    nav.style.opacity = '0';
    await intro.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'linear' }).finished; // tapa cualquier diferencia de dibujado
    intro.style.display = 'none';
    await frame();
    root.classList.remove('show-intro');
    intro.style.display = '';
    await nav.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease-out' }).finished;
    nav.style.opacity = '';
  }

  // ---------- Cartas que se dan la vuelta (Dress code y Regalo) ----------
  // No gira al pulsar un botón o enlace de dentro (p. ej. "Copiar IBAN") ni al seleccionar texto para copiarlo
  document.querySelectorAll('[data-flip]').forEach((card) => {
    const toggle = () => {
      const flipped = card.classList.toggle('is-flipped');
      card.setAttribute('aria-pressed', flipped);
    };
    card.addEventListener('click', (e) => {
      if (e.target.closest('button, a') || String(window.getSelection())) return;
      toggle();
    });
    card.addEventListener('keydown', (e) => {
      if (e.target !== card) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
    });
  });

  // ---------- Carrusel de la polaroid ----------
  // Orden aleatorio en cada visita; pasa solo cada CAROUSEL_MS con un fundido.
  // Se puede pasar con las flechas (a los lados de la foto con ratón, en la franja de abajo siempre),
  // tocando la foto o deslizando el dedo; cada vez el temporizador vuelve a empezar
  const CAROUSEL_MS = 20000;
  document.querySelectorAll('[data-carousel]').forEach((carousel) => {
    const track = carousel.querySelector('.carousel__track');
    const photos = [...track.querySelectorAll('img')];
    for (let i = photos.length - 1; i > 0; i--) { // baraja (Fisher-Yates)
      const j = Math.floor(Math.random() * (i + 1));
      [photos[i], photos[j]] = [photos[j], photos[i]];
    }
    const dotsBox = carousel.querySelector('[data-carousel-dots]');
    const dots = photos.map(() => dotsBox.appendChild(document.createElement('i')));
    let current = 0;
    let timer;
    const show = (i) => {
      photos[current].classList.remove('is-active');
      dots[current].classList.remove('is-active');
      current = (i + photos.length) % photos.length;
      photos[current].classList.add('is-active');
      dots[current].classList.add('is-active');
      photos[(current + 1) % photos.length].loading = 'eager'; // precarga la siguiente
    };
    const restart = () => {
      clearInterval(timer);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => show(current + 1), CAROUSEL_MS);
    };
    const go = (step) => { show(current + step); restart(); };
    carousel.querySelectorAll('[data-carousel-prev]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); go(-1); }));
    carousel.querySelectorAll('[data-carousel-next]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); go(1); }));
    // Deslizar el dedo: a la izquierda = siguiente, a la derecha = anterior
    let startX = null;
    let swiped = false;
    track.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; swiped = false; }, { passive: true });
    track.addEventListener('touchend', (e) => {
      if (startX === null) return;
      const dx = e.changedTouches[0].clientX - startX;
      startX = null;
      if (Math.abs(dx) > 40) { swiped = true; go(dx < 0 ? 1 : -1); }
    });
    track.addEventListener('click', () => { if (!swiped) go(1); swiped = false; });
    show(0);
    restart();
  });

  // ---------- Aparición suave al hacer scroll ----------
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

  setLang(pickInitialLang());
  tick();
  if (root.classList.contains('show-intro')) playIntro(); // después de traducir, para copiar los textos ya traducidos
  else titleReady.then(() => setTimeout(playHero, 300));
})();
