/* ==================================================================
   VM Vitale Martínez | Desarrollo Web — Scrollytelling Premium · main.js
   JavaScript puro, sin dependencias.
   Módulos:
     1. Utilidades
     2. Header, progreso de lectura y menú móvil
     3. Reveal on Scroll (Intersection Observer)
     4. Navegación activa según sección
     5. Línea de tiempo que se llena con el scroll
     6. Partículas interactivas del Hero (canvas)
     7. Formulario de contacto (validación + envío directo a WhatsApp)
   ================================================================== */

(() => {
  'use strict';

  /* ---------- 1. Utilidades ---------- */
  const $  = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Agrupa varias llamadas de scroll en un único frame de animación
  const onFrame = fn => {
    let ticking = false;
    return () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { fn(); ticking = false; });
    };
  };

  /* ---------- 2. Header, progreso de lectura y menú móvil ---------- */
  const header      = $('#header');
  const progressBar = $('#progressBar');
  const navToggle   = $('#navToggle');
  const nav         = $('#nav');

  const updateScrollUI = () => {
    const scrollTop = window.scrollY;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    header.classList.toggle('is-scrolled', scrollTop > 40);
    progressBar.style.transform = `scaleX(${maxScroll > 0 ? scrollTop / maxScroll : 0})`;
  };

  const setMenu = open => {
    nav.classList.toggle('is-open', open);
    navToggle.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    document.body.style.overflow = open ? 'hidden' : ''; // bloquea el scroll de fondo
  };

  navToggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  $$('a', nav).forEach(link => link.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  // Si se agranda la ventana a desktop con el menú abierto, lo cerramos
  window.matchMedia('(min-width: 960px)').addEventListener('change', e => { if (e.matches) setMenu(false); });

  /* ---------- 3. Reveal on Scroll ----------
     Cada elemento .reveal recibe .is-visible al entrar en pantalla.
     El CSS lo desplaza de abajo hacia arriba con un fundido. */
  const revealEls = $$('.reveal');
  const isMobileViewport = window.innerWidth < 768;

  if ('IntersectionObserver' in window && !prefersReducedMotion) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target); // se anima una sola vez
      });
    }, { threshold: isMobileViewport ? 0.08 : 0.15, rootMargin: '0px 0px -8% 0px' });

    revealEls.forEach(el => revealObserver.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('is-visible'));
  }

  /* ---------- 4. Navegación activa según la sección visible ---------- */
  const navLinks = $$('.nav__link');
  const sectionObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      navLinks.forEach(link =>
        link.classList.toggle('is-active', link.getAttribute('href') === `#${entry.target.id}`)
      );
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach(section => sectionObserver.observe(section));

  /* ---------- 5. Línea de tiempo que se llena con el scroll ---------- */
  const timeline     = $('#timeline');
  const timelineFill = $('#timelineFill');

  const updateTimeline = () => {
    const rect = timeline.getBoundingClientRect();
    const trigger = window.innerHeight * 0.6; // punto de lectura: 60% de la pantalla
    const progress = Math.min(Math.max((trigger - rect.top) / rect.height, 0), 1);
    timelineFill.style.transform = `scaleY(${progress})`;
  };

  const handleScroll = onFrame(() => { updateScrollUI(); updateTimeline(); });
  window.addEventListener('scroll', handleScroll, { passive: true });
  window.addEventListener('resize', handleScroll);
  handleScroll();

  /* ---------- 6. Partículas interactivas del Hero ----------
     Red de nodos conectados (metáfora de "arquitectura"). Las partículas
     se acercan al cursor. Se pausa cuando el Hero no está visible. */
  const canvas = $('#particles');
  const ctx = canvas.getContext('2d');
  const hero = $('#inicio');

  const isMobile = window.innerWidth < 768;
  const CONFIG = {
    density: isMobile ? 26000 : 14000,   // px² por partícula (en móvil menos carga GPU)
    maxParticles: isMobile ? 35 : 110,
    linkDistance: isMobile ? 95 : 130,   // distancia máxima para dibujar líneas
    mouseRadius: 180,
    colors: ['56,189,248', '59,130,246', '248,250,252'] // cian hielo, azul cobalto, blanco pizarra (RGB)
  };

  let particles = [];
  let width = 0, height = 0, dpr = 1;
  let animationId = null;
  const mouse = { x: null, y: null };

  const createParticles = () => {
    const count = Math.min(Math.floor((width * height) / CONFIG.density), CONFIG.maxParticles);
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: Math.random() * 1.6 + 0.4,
      color: CONFIG.colors[Math.floor(Math.random() * CONFIG.colors.length)]
    }));
  };

  const resizeCanvas = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = hero.offsetWidth;
    height = hero.offsetHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    createParticles();
  };

  const draw = () => {
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];

      // Atracción suave hacia el cursor
      if (mouse.x !== null) {
        const dx = mouse.x - p.x, dy = mouse.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < CONFIG.mouseRadius) {
          p.x += dx * 0.006;
          p.y += dy * 0.006;
        }
      }

      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > width)  p.vx *= -1;
      if (p.y < 0 || p.y > height) p.vy *= -1;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${p.color},0.75)`;
      ctx.fill();

      // Conexiones entre partículas cercanas
      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j];
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < CONFIG.linkDistance) {
          ctx.strokeStyle = `rgba(${p.color},${(1 - d / CONFIG.linkDistance) * 0.18})`;
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
      }
    }
    animationId = requestAnimationFrame(draw);
  };

  const start = () => { if (!animationId) animationId = requestAnimationFrame(draw); };
  const stop  = () => { cancelAnimationFrame(animationId); animationId = null; };

  hero.addEventListener('pointermove', e => {
    const rect = hero.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  });
  hero.addEventListener('pointerleave', () => { mouse.x = mouse.y = null; });

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resizeCanvas, 200);
  });

  resizeCanvas();
  if (prefersReducedMotion) {
    draw(); stop(); // un solo cuadro estático
  } else {
    // Solo animamos mientras el Hero está en pantalla (ahorra batería/CPU)
    new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop())).observe(hero);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  }

  /* ---------- 7. Formulario de contacto (envío directo a WhatsApp) ---------- */
  const WHATSAPP_NUMBER = '5492634365327';

  const form      = $('#contactForm');
  const statusEl  = $('#formStatus');
  const fields    = $$('input:not([name="website"]), select, textarea', form);
  const EMAIL_RE  = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const showError = (field, message = '') => {
    const wrapper = field.closest('.field');
    wrapper.classList.toggle('is-invalid', Boolean(message));
    $('.field__error', wrapper).textContent = message;
    field.setAttribute('aria-invalid', message ? 'true' : 'false');
  };

  const validate = field => {
    const value = field.value.trim();
    let message = '';
    if (!value) message = 'Este campo es obligatorio.';
    else if (field.type === 'email' && !EMAIL_RE.test(value)) message = 'Ingresa un email válido.';
    else if (field.name === 'mensaje' && value.length < 15) message = 'Cuéntanos un poco más (mínimo 15 caracteres).';
    showError(field, message);
    return !message;
  };

  fields.forEach(field => {
    field.addEventListener('blur', () => validate(field));
    field.addEventListener('input', () => { if (field.closest('.field').classList.contains('is-invalid')) validate(field); });
  });

  const setStatus = (text, type = '') => {
    statusEl.textContent = text;
    statusEl.className = `form__status${type ? ` is-${type}` : ''}`;
  };

  form.addEventListener('submit', e => {
    e.preventDefault();
    setStatus('');

    // Filtro anti-spam honeypot: si un bot llenó el campo oculto, ignoramos silenciosamente
    if (form.elements.website?.value.trim()) {
      form.reset();
      return;
    }

    const isValid = fields.map(validate).every(Boolean);
    if (!isValid) {
      setStatus('Revisa los campos marcados.', 'error');
      fields.find(f => f.getAttribute('aria-invalid') === 'true')?.focus();
      return;
    }

    const nombre = form.elements.nombre.value.trim();
    const email = form.elements.email.value.trim();
    const servicioSelect = form.elements.servicio;
    const servicioTexto = servicioSelect.options[servicioSelect.selectedIndex]?.text.trim() || servicioSelect.value;
    const mensaje = form.elements.mensaje.value.trim();

    const textoWhatsApp = [
      '¡Hola VM Vitale Martínez | Desarrollo Web! Quiero agendar una asesoría gratuita.',
      '',
      `*Nombre:* ${nombre}`,
      `*Email:* ${email}`,
      `*Servicio:* ${servicioTexto}`,
      `*Mensaje:* ${mensaje}`
    ].join('\n');

    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(textoWhatsApp)}`;
    window.open(url, '_blank', 'noopener');

    form.reset();
    fields.forEach(f => showError(f));
    setStatus('¡Listo! Se abrió WhatsApp con tu consulta preparada.', 'success');
  });
})();
